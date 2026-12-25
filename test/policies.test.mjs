import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { roleFor, writeAllowed, validSnapshot } from "../worker/access.mjs";
const env = {
  ADMIN_EMAIL: "admin@example.invalid",
  READER_EMAILS: "reader@example.invalid, other@example.invalid",
};
const mock = (email) => ({ access: { getIdentity: async () => ({ email }) } });
test("Empty configuration and unauthenticated clients never get a role", async () => {
  assert.equal(await roleFor({}, env), null);
  assert.equal(await roleFor(mock(""), env), null);
  assert.equal(await roleFor(mock("admin@example.invalid"), {}), null);
  assert.equal(await roleFor(mock("random@example.invalid"), env), null);
  assert.equal(
    await roleFor(
      { access: { getIdentity: () => Promise.reject(Error()) } },
      env,
    ),
    null,
  );
});
test("Roles are assigned only to named identities", async () => {
  assert.equal(await roleFor(mock("Admin@example.invalid"), env), "admin");
  assert.equal(await roleFor(mock("OTHER@example.invalid"), env), "reader");
});
test("Writes require an administrator and a same-origin JSON submission", () => {
  const url = "https://example.invalid/api/catalogue";
  const headers = {
    "content-type": "application/json",
    origin: "https://example.invalid",
    "x-sparebucket-write": "1",
  };
  const req = (o = {}) =>
    new Request(url, { headers: { ...headers, ...o }, method: "PUT" });
  assert.ok(writeAllowed(req(), "admin"));
  assert.ok(!writeAllowed(req(), "reader"));
  assert.ok(
    !writeAllowed(req({ origin: "https://other.example.invalid" }), "admin"),
  );
  assert.ok(!writeAllowed(req({ "x-sparebucket-write": "" }), "admin"));
});
test("Only known data blocks are accepted", () => {
  const p = {
    core: "H4sIAAAA",
    raw: "H4sIAAAA",
    adds: "",
    photo: "",
    seed: [],
    drive: "https://drive.google.com/drive/folders/example",
  };
  assert.ok(validSnapshot(p));
  assert.ok(!validSnapshot({ ...p, script: "bad" }));
  assert.ok(!validSnapshot({ ...p, drive: "https://example.invalid" }));
  assert.ok(!validSnapshot({ ...p, core: "<html>" }));
});
test("Build ships code only. Production configuration does not simulate Access.", () => {
  const config = JSON.parse(readFileSync("wrangler.json", "utf8"));
  assert.equal(config.preview_urls, false);
  for (const key of ["assets", "routes", "route", "access", "vars"])
    assert.equal(config[key], undefined);
  const doc = readFileSync("dist/index.html", "utf8");
  for (const id of ["core", "raw", "adds"])
    assert.ok(doc.includes('id="' + id + '"></script>'));
  assert.ok(!/\/drive\/folders\/[a-zA-Z0-9_-]{10}/.test(doc));
});
