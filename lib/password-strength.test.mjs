import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPassword } from "./password-strength.mjs";

const level = (p) => checkPassword(p).level;

test("password strength rule", () => {
  assert.equal(level(""), "empty");
  for (const p of ["password123", "qwerty", "12345678", "Summer2024!", "aaaaaaaa", "dog dog dog", "abcd efgh"])
    assert.equal(level(p), "common", p);
  for (const p of ["hello", "blue lamp", "x7#kQ"]) assert.equal(level(p), "weak", p);
  for (const p of ["cat river moon", "correct horse battery staple", "mytrainleavesat9pm"])
    assert.equal(level(p), "strong", p);
  assert.equal(checkPassword("hello").hint, "Weak. Add 2 more words.");
  assert.equal(checkPassword("qwerty").thrown, "Thrown out: too common. Try 3 or 4 words.");
});
