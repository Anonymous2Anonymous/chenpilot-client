import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_RESPONSE_STYLE,
  RESPONSE_STYLE_KEY,
  clearResponseStyle,
  describeResponseStyle,
  getResponseStyle,
  sanitizeResponseStyle,
  setResponseStyle,
  toResponseStyleRequest,
} from "./responseStyle";

describe("responseStyle (#676)", () => {
  beforeEach(() => localStorage.clear());

  it("defaults when nothing is stored", () => {
    expect(getResponseStyle("c1")).toEqual(DEFAULT_RESPONSE_STYLE);
    expect(getResponseStyle(null)).toEqual(DEFAULT_RESPONSE_STYLE);
  });

  it("stores a style per conversation", () => {
    setResponseStyle("c1", { length: "concise", format: "bullets" });
    expect(getResponseStyle("c1")).toEqual({ length: "concise", format: "bullets" });
    expect(getResponseStyle("c2")).toEqual(DEFAULT_RESPONSE_STYLE);
  });

  it("is reversible: resetting removes the stored preference", () => {
    setResponseStyle("c1", { length: "detailed", format: "default" });
    clearResponseStyle("c1");
    expect(getResponseStyle("c1")).toEqual(DEFAULT_RESPONSE_STYLE);
    expect(localStorage.getItem(RESPONSE_STYLE_KEY)).toBeNull();
  });

  it("only accepts the bounded options", () => {
    expect(sanitizeResponseStyle({ length: "ramble", format: "<script>" })).toEqual(DEFAULT_RESPONSE_STYLE);
    expect(sanitizeResponseStyle(null)).toEqual(DEFAULT_RESPONSE_STYLE);
    localStorage.setItem(RESPONSE_STYLE_KEY, JSON.stringify({ c1: { length: "huge" } }));
    expect(getResponseStyle("c1")).toEqual(DEFAULT_RESPONSE_STYLE);
    localStorage.setItem(RESPONSE_STYLE_KEY, "{bad");
    expect(getResponseStyle("c1")).toEqual(DEFAULT_RESPONSE_STYLE);
  });

  it("sends only non-default options to the agent", () => {
    expect(toResponseStyleRequest(DEFAULT_RESPONSE_STYLE)).toBeUndefined();
    expect(toResponseStyleRequest({ length: "concise", format: "default" })).toEqual({ length: "concise" });
    expect(toResponseStyleRequest({ length: "default", format: "prose" })).toEqual({ format: "prose" });
  });

  it("describes the active style", () => {
    expect(describeResponseStyle(DEFAULT_RESPONSE_STYLE)).toBe("Default");
    expect(describeResponseStyle({ length: "concise", format: "bullets" })).toBe("Concise · Bullet points");
  });
});
