import { expect, test } from "bun:test";

import { maskedPhone, removeAccount, upsertAccount } from "./accountList";

test("the account used last comes first, and the same number is not added twice", () => {
  let list = upsertAccount([], { phone: "923000001", name: "Ana" }, 1);
  list = upsertAccount(list, { phone: "923000002", name: "Bruno" }, 2);
  list = upsertAccount(list, { phone: "923000001", name: "Ana Silva" }, 3);
  expect(list.map((a) => a.name)).toEqual(["Ana Silva", "Bruno"]);
  expect(list[0].lastUsed).toBe(3);
});

test("the list stays short", () => {
  let list = upsertAccount([], { phone: "900000000", name: "x" }, 0);
  for (let i = 1; i < 20; i++) list = upsertAccount(list, { phone: `90000000${i}`.slice(0, 9), name: `n${i}` }, i);
  expect(list.length).toBeLessThanOrEqual(8);
});

test("an account can be taken off the list", () => {
  const list = upsertAccount(upsertAccount([], { phone: "923000001", name: "Ana" }, 1), { phone: "923000002", name: "Bruno" }, 2);
  expect(removeAccount(list, "923000001").map((a) => a.name)).toEqual(["Bruno"]);
});

test("the number is half hidden", () => {
  expect(maskedPhone("923456789")).toBe("923 *** 789");
});
