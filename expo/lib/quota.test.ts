import { expect, test } from "bun:test";

import { fits, freeBytes, FREE_BYTES, fullness, spaceText, usedBytes } from "./quota";

const MB = 1024 * 1024;

test("each account has 500 MB free", () => {
  expect(FREE_BYTES).toBe(500 * MB);
  expect(spaceText(FREE_BYTES)).toBe("500 MB");
});

test("a file fits up to exactly 500 MB and not one byte more", () => {
  expect(fits(0, 500 * MB)).toBe(true);
  expect(fits(499 * MB, MB)).toBe(true);
  expect(fits(499 * MB, MB + 1)).toBe(false);
  expect(fits(500 * MB, 1)).toBe(false);
});

test("used and free space add up", () => {
  const used = usedBytes([{ size: 100 * MB }, { size: 50 * MB }]);
  expect(used).toBe(150 * MB);
  expect(freeBytes(used)).toBe(350 * MB);
  expect(freeBytes(600 * MB)).toBe(0);
  expect(fullness(250 * MB)).toBe(0.5);
  expect(fullness(900 * MB)).toBe(1);
});

test("space is written in KB and MB", () => {
  expect(spaceText(0)).toBe("0 MB");
  expect(spaceText(340 * 1024)).toBe("340 KB");
  expect(spaceText(12.3 * MB)).toBe("12,3 MB");
});
