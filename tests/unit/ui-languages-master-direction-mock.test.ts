import { describe, expect, it, vi } from "vitest";

vi.mock("../../src/runtime/ui-languages-complete.json", () => ({
  default: [
    null,
    1,
    "skip",
    { code: 12 },
    { code: "  " },
    { code: "zz-rtl", direction: "rtl" },
    { code: "zz-ltr" },
  ],
}));

import { getTextDirectionFromBundledCatalog } from "../../src/runtime/ui-languages-master-direction.js";

describe("bundled direction catalog with malformed rows", () => {
  it("skips non-objects and empty codes, and maps rtl vs ltr", () => {
    expect(getTextDirectionFromBundledCatalog("zz-rtl")).toBe("rtl");
    expect(getTextDirectionFromBundledCatalog("zz-ltr")).toBe("ltr");
    expect(getTextDirectionFromBundledCatalog("en")).toBeUndefined();
  });
});
