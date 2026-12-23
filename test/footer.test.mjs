// Checks the built pages: run `npm run build` first, or use `npm test`.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (page) => readFileSync(new URL(`../dist/${page}`, import.meta.url), "utf8");
const section = (html, tag) => html.match(new RegExp(`<${tag}[\\s>].*?</${tag}>`, "s"))?.[0] ?? "";

for (const page of ["index.html", "subscribed/index.html", "404.html"]) {
  test(`${page} has a footer with the privacy note, contact and copyright`, () => {
    const footer = section(read(page), "footer");
    assert.match(footer, /We only use your address to send updates/);
    assert.match(footer, /mailto:hi@finitetimespace\.com/);
    assert.match(footer, /Finite Timespace LLC/);
  });
}

test("the privacy note is outside the form, which hides after a sign-up", () => {
  const html = read("index.html");
  assert.doesNotMatch(section(html, "form"), /We only use your address/);
  assert.equal(html.match(/id="privacy"/g)?.length, 1); // The email input's aria-describedby target.
});
