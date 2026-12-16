import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import ThemeMenu from "./ThemeMenu";

describe("ThemeMenu", () => {
  it("shows the selected theme and lets the user choose dark mode", () => {
    const onChange = vi.fn();
    render(<ThemeMenu mode="system" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Theme: System" }));
    expect(screen.getByRole("menuitemradio", { name: "System" }).getAttribute("aria-checked")).toBe(
      "true",
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Dark" }));
    expect(onChange).toHaveBeenCalledWith("dark");
  });
});
