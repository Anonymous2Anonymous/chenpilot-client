import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SourceReferences } from "./SourceReferences";
import { normalizeSourceReferences } from "@/utils/sourceReferences";

describe("SourceReferences (#674)", () => {
  it("renders nothing without sources", () => {
    const { container } = render(<SourceReferences sources={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("links available sources safely in a new tab", () => {
    render(<SourceReferences sources={normalizeSourceReferences([{ title: "Stellar docs", url: "https://developers.stellar.org/" }])} />);
    const link = screen.getByRole("link", { name: /Stellar docs/ });
    expect(link).toHaveAttribute("href", "https://developers.stellar.org/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow ugc");
    expect(screen.getByText("developers.stellar.org")).toBeInTheDocument();
  });

  it("shows unavailable sources as text with a reason, not as links", () => {
    render(
      <SourceReferences
        sources={normalizeSourceReferences([
          { title: "Evil", url: "javascript:alert(1)" },
          { title: "Gone", url: "https://a.example", available: false },
        ])}
      />,
    );
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getAllByText(/Source unavailable/)).toHaveLength(2);
    expect(screen.getByText(/not a safe web address/)).toBeInTheDocument();
    expect(screen.getByText("The source is no longer available.")).toBeInTheDocument();
  });
});
