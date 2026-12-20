import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { ResponseStyleControl } from "./ResponseStyleControl";
import { DEFAULT_RESPONSE_STYLE, type ResponseStyle } from "@/utils/responseStyle";

function Harness({ initial = DEFAULT_RESPONSE_STYLE }: { initial?: ResponseStyle }) {
  const [style, setStyle] = useState(initial);
  return <ResponseStyleControl value={style} onChange={setStyle} />;
}

describe("ResponseStyleControl (#676)", () => {
  it("shows the active style on the trigger", () => {
    render(<Harness initial={{ length: "concise", format: "bullets" }} />);
    expect(screen.getByRole("button", { name: "Response style: Concise · Bullet points" })).toBeInTheDocument();
  });

  it("offers bounded choices scoped to this conversation and applies them", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Response style: Default" }));

    expect(screen.getByText(/Applies to this conversation only/)).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(6);

    fireEvent.click(screen.getByRole("radio", { name: "Detailed" }));
    fireEvent.click(screen.getByRole("radio", { name: "Paragraphs" }));
    expect(screen.getByRole("button", { name: "Response style: Detailed · Paragraphs" })).toBeInTheDocument();
  });

  it("can be reset to the default", () => {
    render(<Harness initial={{ length: "concise", format: "default" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Response style: Concise" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset to default" }));
    expect(screen.getByRole("button", { name: "Response style: Default" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset to default" })).toBeDisabled();
  });
});
