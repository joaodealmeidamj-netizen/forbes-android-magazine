import { expect, test } from "bun:test";

import { makeId, parseId, sameId } from "./omniaId";

test("an ID is OMN and then only numbers", () => {
  for (let i = 0; i < 50; i++) expect(makeId()).toMatch(/^OMN\d{7}$/);
});

test("what was typed is tidied into the ID", () => {
  expect(parseId("omn 482 9105")).toBe("OMN4829105");
  expect(parseId(" OMN-4829105 ")).toBe("OMN4829105");
  expect(parseId("OMN123456")).toBe("OMN123456");
});

test("something that is not an ID is refused", () => {
  expect(parseId("")).toBeNull();
  expect(parseId("ABC1234567")).toBeNull();
  expect(parseId("OMN12")).toBeNull();
  expect(parseId("OMN12345678901")).toBeNull();
});

test("the first accounts' older ID still works", () => {
  expect(parseId("omn 7k2p9q")).toBe("OMN-7K2P9Q");
  expect(sameId("OMN-7K2P9Q", "omn7k2p9q")).toBe(true);
  expect(sameId("OMN4829105", "OMN4829106")).toBe(false);
});
