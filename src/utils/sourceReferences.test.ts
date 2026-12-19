import { describe, expect, it } from "vitest";
import { MAX_SOURCE_REFERENCES, normalizeSourceReferences, safeSourceUrl, sourceHostname } from "./sourceReferences";

describe("sourceReferences (#674)", () => {
  it("keeps safe http(s) sources as available links", () => {
    const [source] = normalizeSourceReferences([
      { id: "s1", title: "Stellar docs", url: "https://developers.stellar.org/docs", snippet: "  Fees   are low " },
    ]);
    expect(source).toEqual({
      id: "s1",
      title: "Stellar docs",
      url: "https://developers.stellar.org/docs",
      snippet: "Fees are low",
      status: "available",
    });
  });

  it("marks unsafe links unavailable instead of linking them", () => {
    const sources = normalizeSourceReferences([
      { title: "Bad", url: "javascript:alert(1)" },
      { title: "Data", url: "data:text/html,<script>" },
      { title: "Mail", url: "mailto:a@b.c" },
      { title: "Relative", url: "/internal/admin" },
      { title: "Protocol relative", url: "//evil.example" },
    ]);
    expect(sources).toHaveLength(5);
    for (const source of sources) {
      expect(source.status).toBe("unavailable");
      expect(source.url).toBeNull();
      expect(source.unavailableReason).toMatch(/not a safe web address/);
    }
  });

  it("respects the backend unavailable flag and reason", () => {
    const [source] = normalizeSourceReferences([
      { title: "Old report", url: "https://example.com/r", available: false, unavailableReason: "Removed by publisher" },
    ]);
    expect(source.status).toBe("unavailable");
    expect(source.url).toBeNull();
    expect(source.unavailableReason).toBe("Removed by publisher");
  });

  it("explains a source without a link", () => {
    const [source] = normalizeSourceReferences([{ title: "Internal ledger" }]);
    expect(source.status).toBe("unavailable");
    expect(source.unavailableReason).toBe("No link was provided for this source.");
  });

  it("accepts bare URL strings and falls back to the hostname as title", () => {
    const [source] = normalizeSourceReferences(["https://www.example.com/page"]);
    expect(source.title).toBe("example.com");
    expect(source.status).toBe("available");
  });

  it("drops junk, de-duplicates and caps the list", () => {
    expect(normalizeSourceReferences("nope")).toEqual([]);
    expect(normalizeSourceReferences([null, 42, {}])).toEqual([]);
    const dupes = normalizeSourceReferences([
      { title: "A", url: "https://a.example/" },
      { title: "A again", url: "https://a.example/" },
    ]);
    expect(dupes).toHaveLength(1);
    const many = Array.from({ length: 30 }, (_, i) => ({ title: `S${i}`, url: `https://s${i}.example` }));
    expect(normalizeSourceReferences(many)).toHaveLength(MAX_SOURCE_REFERENCES);
  });

  it("caps long titles", () => {
    const [source] = normalizeSourceReferences([{ title: "x".repeat(500), url: "https://a.example" }]);
    expect(source.title.length).toBe(120);
  });

  it("exposes URL helpers", () => {
    expect(safeSourceUrl("https://a.example/x")).toBe("https://a.example/x");
    expect(safeSourceUrl("ftp://a.example")).toBeNull();
    expect(sourceHostname("https://www.a.example/x")).toBe("a.example");
  });
});
