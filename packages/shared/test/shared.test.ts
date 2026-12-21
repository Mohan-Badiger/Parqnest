import assert from "node:assert/strict";
import { test } from "node:test";
import { parkingQuote, validDigits } from "../src/index.js";

test("verification code and gate PIN have separate formats", () => {
  assert.ok(validDigits("sms", "010222"));
  assert.ok(validDigits("entry", "0009"));
  assert.ok(!validDigits("sms", "1234"));
  assert.ok(!validDigits("entry", "123456"));
  assert.ok(!validDigits("entry", "12x4"));
});
test("integer paise and bounded half-hour units", () => {
  assert.equal(parkingQuote(30, 4500).total, 2650);
  assert.equal(parkingQuote(180, 4000).total, 12400);
  assert.throws(() => parkingQuote(40, 4000));
  assert.throws(() => parkingQuote(0, 4000));
});
