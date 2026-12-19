import { describe, expect, it } from "vitest";
import { comparisonText, toggleComparisonSelection } from "./responseComparison";

describe("responseComparison (#675)", () => {
  it("selects up to two responses and replaces the oldest pick", () => {
    let selected = toggleComparisonSelection([], "a");
    selected = toggleComparisonSelection(selected, "b");
    expect(selected).toEqual(["a", "b"]);
    expect(toggleComparisonSelection(selected, "c")).toEqual(["b", "c"]);
  });

  it("deselects a response that is already selected", () => {
    expect(toggleComparisonSelection(["a", "b"], "a")).toEqual(["b"]);
  });

  it("renders structured content as readable text", () => {
    expect(comparisonText("hi")).toBe("hi");
    expect(comparisonText({ a: 1 })).toBe('{\n  "a": 1\n}');
    expect(comparisonText(undefined)).toBe("");
  });
});
