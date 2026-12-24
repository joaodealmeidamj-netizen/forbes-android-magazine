import { describe, expect, it } from "vitest";

import { isHidden, pseudonym } from "@/lib/rede.server";

describe("social privacy helpers", () => {
  it("makes a valid, steady code for one post that says nothing about the person", () => {
    const code = pseudonym("post", "11111111-1111-4111-8111-111111111111");
    expect(code).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(pseudonym("post", "11111111-1111-4111-8111-111111111111")).toBe(code);
  });

  it("gives different codes to different posts and to a comment with the same id", () => {
    const id = "22222222-2222-4222-8222-222222222222";
    expect(pseudonym("post", id)).not.toBe(pseudonym("post", "33333333-3333-4333-8333-333333333333"));
    expect(pseudonym("post", id)).not.toBe(pseudonym("comment", id));
  });

  it("hides what blocked people wrote, but never what the caller wrote", () => {
    const blocked = new Set(["a", "me"]);
    expect(isHidden("a", "me", blocked)).toBe(true);
    expect(isHidden("me", "me", blocked)).toBe(false);
    expect(isHidden("b", "me", blocked)).toBe(false);
    expect(isHidden(undefined, "me", blocked)).toBe(false);
  });
});
