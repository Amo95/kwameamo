import { test } from "node:test";
import assert from "node:assert/strict";
import { cookieIsOwner, keyMatches, ownerKeyUsable, ownerToken } from "./owner.ts";

const KEY = "k".repeat(40);

test("ownerKeyUsable: only keys of 32 characters or more", () => {
  assert.equal(ownerKeyUsable(undefined), false);
  assert.equal(ownerKeyUsable(""), false);
  assert.equal(ownerKeyUsable("x".repeat(31)), false);
  assert.equal(ownerKeyUsable("x".repeat(32)), true);
});

test("keyMatches: the exact key only, never with an unusable key", () => {
  assert.equal(keyMatches(KEY, KEY), true);
  assert.equal(keyMatches(KEY + " ", KEY), false);
  assert.equal(keyMatches("", ""), false);
  assert.equal(keyMatches("short", "short"), false);
  assert.equal(keyMatches(undefined, KEY), false);
  assert.equal(keyMatches(42, KEY), false);
});

test("cookieIsOwner: accepts only the token for the current key", () => {
  assert.equal(cookieIsOwner(ownerToken(KEY), KEY), true);
  assert.equal(cookieIsOwner(ownerToken(KEY), "z".repeat(40)), false);
  assert.equal(cookieIsOwner(undefined, KEY), false);
  assert.equal(cookieIsOwner("", KEY), false);
  assert.equal(cookieIsOwner(ownerToken(KEY).slice(1), KEY), false);
  assert.equal(cookieIsOwner(ownerToken(""), undefined), false);
  assert.equal(cookieIsOwner(ownerToken("short"), "short"), false);
});

test("ownerToken: is not the key itself", () => {
  assert.notEqual(ownerToken(KEY), KEY);
  assert.match(ownerToken(KEY), /^[0-9a-f]{64}$/);
});
