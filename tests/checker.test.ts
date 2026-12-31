import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInventory, shouldFail } from "../src/checker.js";
import { formatText } from "../src/report.js";

test("sorts security updates first and summarises counts", () => {
  const report = checkInventory({
    site: "demo.example.com",
    items: [
      { name: "Minor Plugin", current: "1.1.0", latest: "1.2.0" },
      { name: "Payments", current: "8.4.1", latest: "8.4.2", security: true },
      { name: "Current Theme", type: "theme", current: "1.0.0", latest: "1.0.0" },
    ],
  });
  assert.equal(report.items[0].name, "Payments");
  assert.equal(report.summary.security, 1);
  assert.equal(report.summary["up-to-date"], 1);
  assert.match(formatText(report), /\[SECURITY\] Payments/);
});

test("accepts WP-CLI plugin list output", () => {
  const report = checkInventory([
    { name: "shop-payments", status: "active", update: "available", version: "8.4.1", update_version: "8.4.2" },
    { name: "cache-helper", status: "inactive", update: "none", version: "3.2.0", update_version: "" },
  ]);
  assert.equal(report.summary.patch, 1);
  assert.equal(report.summary["up-to-date"], 1);
});

test("a broken row is reported, not fatal", () => {
  const report = checkInventory({
    items: [
      { name: "Good", current: "1.0.0", latest: "1.0.1" },
      { current: "1.0.0" },
      { name: "Weird Version", current: "dev-main", latest: "1.0.0" },
    ],
  });
  assert.equal(report.items.length, 2);
  assert.equal(report.problems.length, 1);
  assert.equal(report.summary.unknown, 1);
});

test("inactive plugins with updates get a note", () => {
  const report = checkInventory([
    { name: "Old Forms", current: "2.9.4", latest: "2.9.5", active: false },
  ]);
  assert.match(report.items[0].note ?? "", /inactive/);
});

test("shouldFail honours the requested level", () => {
  const minorOnly = checkInventory([{ name: "P", current: "1.1", latest: "1.2" }]);
  assert.equal(shouldFail(minorOnly, "security"), false);
  assert.equal(shouldFail(minorOnly, "major"), false);
  assert.equal(shouldFail(minorOnly, "any"), true);

  const security = checkInventory([
    { name: "P", current: "1.1", latest: "1.1.1", security: true },
  ]);
  assert.equal(shouldFail(security, "security"), true);
});
