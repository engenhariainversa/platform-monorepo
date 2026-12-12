import { describe, expect, it } from "vitest";
import { isAtPageBottom, pickActiveSection } from "./section-spy";

const ORDER = ["logo", "protecao", "cores", "downloads"] as const;

describe("pickActiveSection", () => {
  it("picks the section crossing the band", () => {
    expect(pickActiveSection(ORDER, new Set(["cores"]), "logo")).toBe("cores");
  });

  it("prefers the first in page order when two cross the band", () => {
    expect(pickActiveSection(ORDER, new Set(["downloads", "protecao"]), null)).toBe("protecao");
  });

  it("keeps the previous section while the band is between sections", () => {
    expect(pickActiveSection(ORDER, new Set(), "protecao")).toBe("protecao");
  });

  it("starts with nothing selected above the first section", () => {
    expect(pickActiveSection(ORDER, new Set(), null)).toBeNull();
  });

  it("ignores ids that are not in the index", () => {
    expect(pickActiveSection(ORDER, new Set(["hero"]), "logo")).toBe("logo");
  });

  it("selects the last section at the bottom of the page", () => {
    expect(pickActiveSection(ORDER, new Set(["cores"]), "cores", true)).toBe("downloads");
  });
});

describe("isAtPageBottom", () => {
  it("is true when the viewport reaches the end, within the tolerance", () => {
    expect(isAtPageBottom(1200, 800, 2000)).toBe(true);
    expect(isAtPageBottom(1197, 800, 2000)).toBe(true);
  });

  it("is false before the end", () => {
    expect(isAtPageBottom(1000, 800, 2000)).toBe(false);
  });
});
