import { describe, expect, it } from "vitest";

import { ANONYMOUS, shownAuthor } from "@/lib/api-schemas/rede";

describe("who a post or comment is shown as", () => {
  it("is the writer when it was not anonymous", () => {
    expect(shownAuthor(false, "7b0f6c1e-0000-4000-8000-000000000001", "Maria")).toEqual({ id: "7b0f6c1e-0000-4000-8000-000000000001", name: "Maria" });
  });
  it("never names the writer of something anonymous", () => {
    expect(shownAuthor(true, "7b0f6c1e-0000-4000-8000-000000000001", "Maria")).toEqual(ANONYMOUS);
  });
});
