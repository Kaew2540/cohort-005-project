import { describe, it, expect } from "vitest";
import { heroActions, catalogueSummary } from "../index";

describe("heroActions", () => {
  it("asks a visitor to browse, then to sign up", () => {
    expect(heroActions(null)).toEqual([
      { label: "Browse courses", to: "/courses", emphasis: "primary" },
      { label: "Create a free account", to: "/signup", emphasis: "secondary" },
    ]);
  });

  it("sends a signed-in user to their dashboard instead of sign up", () => {
    expect(heroActions({ id: 5 })).toEqual([
      { label: "Browse courses", to: "/courses", emphasis: "primary" },
      {
        label: "Go to your dashboard",
        to: "/dashboard",
        emphasis: "secondary",
      },
    ]);
  });
});

describe("catalogueSummary", () => {
  it("counts courses across categories", () => {
    expect(catalogueSummary({ totalCourses: 4, totalCategories: 5 })).toBe(
      "4 courses across 5 categories"
    );
  });

  it("uses the singular for one of each", () => {
    expect(catalogueSummary({ totalCourses: 1, totalCategories: 1 })).toBe(
      "1 course across 1 category"
    );
  });

  it("leaves categories out when there are none", () => {
    expect(catalogueSummary({ totalCourses: 2, totalCategories: 0 })).toBe(
      "2 courses"
    );
  });

  it("says nothing when the catalogue is empty", () => {
    expect(
      catalogueSummary({ totalCourses: 0, totalCategories: 3 })
    ).toBeNull();
  });
});
