import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import ThemeMenu from "./ThemeMenu";

describe("ThemeMenu", () => {
  it("shows the selected theme and lets the user choose dark mode", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onChange = vi.fn();

    try {
      await act(async () => root.render(<ThemeMenu mode="system" onChange={onChange} />));
      const button = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Theme: System"]',
      );
      expect(button).not.toBeNull();
      await act(async () => button?.click());

      const options = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'));
      expect(
        options.find((option) => option.textContent === "System")?.getAttribute("aria-checked"),
      ).toBe("true");
      const dark = options.find((option) => option.textContent === "Dark");
      expect(dark).toBeDefined();
      await act(async () => dark?.click());
      expect(onChange).toHaveBeenCalledWith("dark");
    } finally {
      await act(async () => root.unmount());
      container.remove();
      vi.unstubAllGlobals();
    }
  });
});
