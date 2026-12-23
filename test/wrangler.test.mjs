import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const config = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");

// The database id in the `[[<table>]]` block, up to the next table.
const databaseId = (table) =>
  config
    .split(`\n[[${table}]]\n`)[1]
    ?.split("\n[")[0]
    .match(/^database_id = "(.+)"$/m)?.[1];

test("previews do not write to the production subscriber list", () => {
  const production = databaseId("d1_databases");
  const preview = databaseId("env.preview.d1_databases");
  assert.ok(production, "production database is missing");
  assert.ok(preview, "preview database is missing");
  assert.notEqual(preview, production);
});
