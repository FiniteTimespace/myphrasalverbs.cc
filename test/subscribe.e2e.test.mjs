// Runs the sign-up function in the Cloudflare runtime with a temporary local database.
// Needs dist/, so run `npm run build` first, or use `npm test`.
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const cwd = fileURLToPath(new URL("..", import.meta.url));
const wrangler = join(cwd, "node_modules/wrangler/bin/wrangler.js");
const env = { ...process.env, WRANGLER_SEND_METRICS: "false" };
const state = mkdtempSync(join(tmpdir(), "subscribe-e2e-"));

let server;
let origin;

const database = async (...args) => {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      wrangler,
      ...["d1", "execute", "myphrasalverbs", "--local", "--json", "--persist-to", state],
      ...args,
    ],
    { cwd, env },
  );
  return JSON.parse(stdout).at(-1).results;
};

const savedEmails = async () =>
  (await database("--command", "SELECT email FROM subscribers ORDER BY email")).map(
    (row) => row.email,
  );

const subscribe = (fields, headers = { Accept: "application/json" }) => {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  return fetch(`${origin}/api/subscribe`, { method: "POST", headers, body, redirect: "manual" });
};

const startServer = () =>
  new Promise((resolve, reject) => {
    let output = "";
    // Detached, so that stopping it also stops the runtime it starts.
    server = spawn(
      process.execPath,
      [
        wrangler,
        // Port 0 picks a free port, so this can run next to another Wrangler server.
        ...["pages", "dev", "--ip", "127.0.0.1", "--port", "0", "--inspector-port", "0"],
        ...["--persist-to", state],
      ],
      { cwd, env, detached: true, stdio: ["ignore", "pipe", "pipe"] },
    );
    const read = (chunk) => {
      output += chunk;
      const url = output.match(/Ready on (http:\/\/[\w.:]+)/)?.[1];
      if (url) resolve(url);
    };
    server.stdout.on("data", read);
    server.stderr.on("data", read);
    server.on("error", reject);
    server.on("exit", (code) => reject(new Error(`wrangler stopped (${code}):\n${output}`)));
    setTimeout(() => reject(new Error(`wrangler did not start:\n${output}`)), 30_000).unref();
  });

before(async () => {
  await database("--file", "schema.sql");
  origin = await startServer();
});

beforeEach(() => database("--command", "DELETE FROM subscribers"));

after(async () => {
  if (server?.pid && server.exitCode === null) {
    const stopped = new Promise((resolve) => server.once("exit", resolve));
    process.kill(-server.pid, "SIGTERM");
    await stopped;
  }
  rmSync(state, { recursive: true, force: true });
});

test("saves a valid address in lowercase without spaces", async () => {
  const response = await subscribe({ email: " Ada@Example.COM " });
  assert.equal(response.status, 200);
  assert.match((await response.json()).message, /subscribed/);
  assert.deepEqual(await savedEmails(), ["ada@example.com"]);
});

test("accepts the same address again but saves it once", async () => {
  assert.equal((await subscribe({ email: "ada@example.com" })).status, 200);
  assert.equal((await subscribe({ email: "ADA@example.com" })).status, 200);
  assert.deepEqual(await savedEmails(), ["ada@example.com"]);
});

test("rejects missing, malformed and too long addresses", async () => {
  const tooLong = `${"a".repeat(243)}@example.com`; // 255 characters, the limit is 254.
  for (const fields of [{}, { email: "" }, { email: "ada@example" }, { email: tooLong }]) {
    const response = await subscribe(fields);
    assert.equal(response.status, 400, JSON.stringify(fields));
    assert.match((await response.json()).message, /email address/);
  }
  assert.deepEqual(await savedEmails(), []);
});

test("tells a bot it worked but saves nothing", async () => {
  const response = await subscribe({ email: "bot@example.com", website: "https://example.com" });
  assert.equal(response.status, 200);
  assert.deepEqual(await savedEmails(), []);
});

test("without JavaScript, saves the address and redirects to the thank-you page", async () => {
  const response = await subscribe({ email: "ada@example.com" }, { Accept: "text/html" });
  assert.equal(response.status, 303);
  assert.equal(new URL(response.headers.get("Location")).pathname, "/subscribed/");
  assert.deepEqual(await savedEmails(), ["ada@example.com"]);
});

test("reports an error when the database fails", async () => {
  await database("--command", "ALTER TABLE subscribers RENAME TO unavailable");
  try {
    const response = await subscribe({ email: "ada@example.com" });
    assert.equal(response.status, 500);
    assert.match((await response.json()).message, /wasn’t saved/);
  } finally {
    await database("--command", "ALTER TABLE unavailable RENAME TO subscribers");
  }
});
