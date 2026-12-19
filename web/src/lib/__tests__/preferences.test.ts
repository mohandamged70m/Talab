import { describe, expect, it } from "vitest";
import {
  isThemePreference,
  PREPAINT_PREFERENCES_SCRIPT,
  THEME_STORAGE_KEY,
  THEME_VALUES,
} from "../preferences";
import { cn } from "../utils";

describe("theme preference guard", () => {
  it("accepts only the three supported theme values", () => {
    expect(THEME_VALUES).toEqual(["light", "dark", "system"]);
    for (const value of THEME_VALUES) expect(isThemePreference(value)).toBe(true);
    for (const value of ["", "auto", "blue", null, undefined, 1]) {
      expect(isThemePreference(value)).toBe(false);
    }
  });

  it("pre-paint script keys match the provider storage key", () => {
    expect(PREPAINT_PREFERENCES_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(PREPAINT_PREFERENCES_SCRIPT).toContain("talab-sidebar");
    expect(PREPAINT_PREFERENCES_SCRIPT).toContain("dataset.theme");
    expect(PREPAINT_PREFERENCES_SCRIPT).toContain("dataset.sidebar");
  });
});

describe("cn class merge", () => {
  it("keeps conditional classes and lets later utilities win", () => {
    expect(cn("px-2", false && "hidden", "font-bold")).toBe("px-2 font-bold");
    expect(cn("p-5", "p-0")).toBe("p-0");
  });
});
