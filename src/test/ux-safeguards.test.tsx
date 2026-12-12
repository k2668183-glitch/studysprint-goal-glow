import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StudyApp } from "@/components/StudyApp";

beforeEach(() => { localStorage.clear(); Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: vi.fn() }); });
afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear(); });
const tab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));

it("clears invalid minutes immediately and saves corrected thirty-minute entries into History", () => {
  render(<StudyApp />); tab("Log & Timer");
  fireEvent.click(screen.getByRole("button", { name: "Physics" }));
  const minutes = screen.getByLabelText("Minutes studied");
  fireEvent.change(minutes, { target: { value: "10886466" } });
  expect(screen.getByText("Please enter a valid whole number of minutes between 1 and 720.")).toBeInTheDocument();
  fireEvent.change(minutes, { target: { value: "30" } });
  expect(screen.queryByText("Please enter a valid whole number of minutes between 1 and 720.")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("radio", { name: "3" }));
  fireEvent.click(screen.getByRole("button", { name: "Add session" }));
  expect(screen.getByRole("tab", { name: "History" })).toHaveAttribute("aria-selected", "true");
  expect(JSON.parse(localStorage.getItem("studysprint.sessions.v1") ?? "[]")).toEqual([expect.objectContaining({ subject: "Physics", minutes: 30 })]);
});

it("does not delete a session without confirmation, while Clear filters acts immediately", () => {
  localStorage.setItem("studysprint.sessions.v1", JSON.stringify([{ id: "one", date: "2026-12-11", subject: "Physics", minutes: 30, confidence: 3, notes: "Optics" }]));
  render(<StudyApp />); tab("History");
  fireEvent.click(screen.getByRole("button", { name: "Delete Physics session" }));
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
  expect(JSON.parse(localStorage.getItem("studysprint.sessions.v1") ?? "[]")).toHaveLength(1);
  fireEvent.change(screen.getByLabelText("Search subject or notes"), { target: { value: "missing" } });
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Delete Physics session" }));
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
  expect(JSON.parse(localStorage.getItem("studysprint.sessions.v1") ?? "[]")).toEqual([]);
});

it("removes weekly goals only after confirmation and preserves the removed state across reload", () => {
  const { unmount } = render(<StudyApp />);
  fireEvent.click(screen.getByRole("button", { name: "Remove Goal" }));
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
  expect(localStorage.getItem("studysprint.goal.v1")).toBe("10");
  fireEvent.click(screen.getByRole("button", { name: "Remove Goal" }));
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
  expect(localStorage.getItem("studysprint.goal.v1")).toBe("null");
  unmount(); render(<StudyApp />);
  expect(screen.getByText("Set your weekly study target")).toBeInTheDocument();
});

it("completed timers cannot resume or inflate their five-minute Hindi handoff", async () => {
  vi.useFakeTimers(); render(<StudyApp />); tab("Log & Timer");
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Hindi" } });
  fireEvent.click(screen.getByRole("button", { name: "Custom" }));
  fireEvent.change(screen.getByLabelText("Duration (minutes)"), { target: { value: "5" } });
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  await act(async () => { vi.advanceTimersByTime(300000); });
  fireEvent.click(screen.getByRole("button", { name: "Keep Going" }));
  expect(screen.queryByRole("button", { name: "Resume" })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Minutes studied"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("radio", { name: "3" }));
  fireEvent.click(screen.getByRole("button", { name: "Add session" }));
  expect(JSON.parse(localStorage.getItem("studysprint.sessions.v1") ?? "[]")).toEqual([expect.objectContaining({ subject: "Hindi", minutes: 5 })]);
});
