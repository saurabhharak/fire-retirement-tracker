import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Sidebar } from "../Sidebar";

vi.mock("../../contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { email: "saurabhharak1997@gmail.com" },
    logout: vi.fn(),
  }),
}));

describe("Sidebar (MOB-07)", () => {
  beforeEach(() => {
    Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: 375 });
  });

  it("closes on Escape when open", () => {
    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <Sidebar isOpen={true} onClose={onClose} />
      </MemoryRouter>
    );
    expect(screen.getByRole("dialog", { name: "Navigation" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when a nav link is clicked", () => {
    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <Sidebar isOpen={true} onClose={onClose} />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("link", { name: "Dashboard" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("sets inert on closed mobile drawer", () => {
    const { container } = render(
      <MemoryRouter>
        <Sidebar isOpen={false} onClose={vi.fn()} />
      </MemoryRouter>
    );
    const aside = container.querySelector("aside") as HTMLElement;
    expect(aside.inert).toBe(true);
  });
});
