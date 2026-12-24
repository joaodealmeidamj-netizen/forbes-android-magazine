import { expect, test } from "bun:test";

import { ageOn, birthText, checkBirth, realDate } from "./birth";

const today = new Date(2026, 11, 24); // 24 December 2026

test("a date must exist", () => {
  expect(realDate(30, 2, 2000, today)).toBe(false);
  expect(realDate(29, 2, 2024, today)).toBe(true);
  expect(realDate(29, 2, 2023, today)).toBe(false);
  expect(realDate(1, 1, 2030, today)).toBe(false);
});

test("age counts only full years", () => {
  expect(ageOn(24, 12, 2000, today)).toBe(26);
  expect(ageOn(25, 12, 2000, today)).toBe(25);
  expect(ageOn(1, 1, 2013, today)).toBe(13);
});

test("under 13 is not allowed, on the day of the birthday it is", () => {
  expect(checkBirth("25", "12", "2013", today).error).not.toBe("");
  expect(checkBirth("24", "12", "2013", today)).toEqual({ age: 13, error: "" });
});

test("empty and impossible dates give a reason", () => {
  expect(checkBirth("", "5", "1990", today).age).toBeNull();
  expect(checkBirth("31", "4", "1990", today).error).toContain("não existe");
  expect(checkBirth("1", "1", "1890", today).error).not.toBe("");
});

test("the server's form of the date", () => {
  expect(birthText(9, 4, 2001)).toBe("2001-04-09");
});
