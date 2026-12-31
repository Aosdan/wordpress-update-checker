import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyUpdate, compareVersions, parseVersion } from "../src/version.js";

const v = (s: string) => {
  const parsed = parseVersion(s);
  assert.ok(parsed, `expected ${s} to parse`);
  return parsed;
};

test("parses the version shapes WordPress actually ships", () => {
  assert.deepEqual(v("2.2").segments, [2, 2]);
  assert.deepEqual(v("v7.9.6").segments, [7, 9, 6]);
  assert.equal(v("1.0.0-beta.2").prerelease, "beta.2");
  assert.equal(parseVersion(""), null);
  assert.equal(parseVersion("latest"), null);
  assert.equal(parseVersion(123), null);
});

test("missing segments count as zero", () => {
  assert.equal(compareVersions(v("2.2"), v("2.2.0")), 0);
  assert.equal(compareVersions(v("2.2"), v("2.2.1")), -1);
  assert.equal(compareVersions(v("10.0"), v("9.9.9")), 1);
});

test("a release is newer than its prereleases", () => {
  assert.equal(compareVersions(v("1.0.0-beta.2"), v("1.0.0")), -1);
  assert.equal(compareVersions(v("1.0.0-alpha"), v("1.0.0-beta")), -1);
  assert.equal(compareVersions(v("1.0.0-beta.10"), v("1.0.0-beta.2")), 1);
});

test("classifies the size of the jump", () => {
  assert.equal(classifyUpdate(v("3.2.0"), v("4.0.0"), false), "major");
  assert.equal(classifyUpdate(v("21.8"), v("21.9"), false), "minor");
  assert.equal(classifyUpdate(v("2.9.4"), v("2.9.5"), false), "patch");
  assert.equal(classifyUpdate(v("1.4.0"), v("1.4.0"), false), "up-to-date");
  assert.equal(classifyUpdate(v("5.0.0"), v("4.9.0"), false), "ahead");
  assert.equal(classifyUpdate(null, v("1.0"), false), "unknown");
});

test("security is only claimed when the inventory says so", () => {
  assert.equal(classifyUpdate(v("8.4.1"), v("8.4.2"), true), "security");
  assert.equal(classifyUpdate(v("8.4.1"), v("8.4.2"), false), "patch");
});
