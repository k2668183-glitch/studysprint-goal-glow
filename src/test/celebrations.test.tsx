import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { StudyApp } from "@/components/StudyApp";

afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear(); });

it("celebrates a full five-minute focus countdown once and prefills the completed minutes", async () => {
  vi.useFakeTimers();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });
  localStorage.clear();
  render(<StudyApp />);
  fireEvent.click(screen.getByRole("tab", { name: "Log & Timer" }));
  fireEvent.click(screen.getByRole("button", { name: "Physics" }));
  fireEvent.click(screen.getByRole("button", { name: "Custom" }));
  fireEvent.change(screen.getByLabelText("Duration (minutes)"), { target: { value: "5" } });
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  await act(async () => { vi.advanceTimersByTime(300000); });
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByLabelText("Minutes studied")).toHaveValue("5");
  fireEvent.click(screen.getByRole("button", { name: "Keep Going" }));
  await act(async () => { vi.advanceTimersByTime(5000); });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});