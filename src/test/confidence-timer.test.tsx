import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StudyApp } from "@/components/StudyApp";
import { toISO, type Session } from "@/lib/study";

const key = "studysprint.sessions.v1";
const rows = (): Session[] => JSON.parse(localStorage.getItem(key) ?? "[]");
const tab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));
beforeEach(() => { localStorage.clear(); Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: vi.fn() }); });
afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear(); });
const manual = (minutes: string) => {
  render(<StudyApp />); tab("Log & Timer");
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Physics" } });
  fireEvent.change(screen.getByLabelText("Minutes studied"), { target: { value: minutes } });
  fireEvent.click(screen.getByRole("radio", { name: "5" }));
  fireEvent.click(screen.getByRole("button", { name: "Add session" }));
};

it("No lowers a five-minute draft to 4 without saving until review", () => {
  manual("5");
  expect(rows()).toEqual([]);
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "No, lower to 4" }));
  expect(screen.getByRole("radio", { name: "4" })).toHaveAttribute("aria-checked", "true");
  expect(rows()).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Add session" }));
  expect(rows()).toEqual([expect.objectContaining({ minutes: 5, confidence: 4 })]);
});

it("Yes saves five minutes at 5/5 even with 120 previous subject minutes and survives reload", () => {
  localStorage.setItem(key, JSON.stringify([{ id: "previous", date: toISO(new Date()), subject: "Physics", minutes: 120, confidence: 3, notes: "Earlier" }]));
  manual("5");
  expect(rows()).toHaveLength(1);
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Yes, keep 5/5" }));
  expect(rows()).toHaveLength(2);
  expect(rows().find((s) => s.id !== "previous")).toMatchObject({ minutes: 5, confidence: 5 });
  cleanup(); render(<StudyApp />);
  expect(rows().find((s) => s.id !== "previous")).toMatchObject({ minutes: 5, confidence: 5 });
});

it("30 minutes at confidence 5 saves directly", () => {
  manual("30");
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(rows()).toEqual([expect.objectContaining({ minutes: 30, confidence: 5 })]);
});

it("invalid short entries cannot bypass validation through confirmation", () => {
  manual("0");
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(rows()).toEqual([]);
});

it("edits retain selectable 5 and support both confirmation choices", () => {
  localStorage.setItem(key, JSON.stringify([{ id: "edit", date: toISO(new Date()), subject: "Physics", minutes: 5, confidence: 5, notes: "Optics" }]));
  render(<StudyApp />); tab("History");
  fireEvent.click(screen.getByRole("button", { name: "Edit Physics session" }));
  expect(screen.getByRole("radio", { name: "5" })).toBeEnabled();
  expect(screen.getByRole("radio", { name: "5" })).toHaveAttribute("aria-checked", "true");
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  fireEvent.click(screen.getByRole("button", { name: "No, lower to 4" }));
  expect(rows()[0]?.confidence).toBe(5);
  expect(screen.getByRole("radio", { name: "4" })).toHaveAttribute("aria-checked", "true");
  fireEvent.click(screen.getByRole("radio", { name: "5" }));
  fireEvent.change(screen.getByLabelText("Minutes studied"), { target: { value: "29" } });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  fireEvent.click(screen.getByRole("button", { name: "Yes, keep 5/5" }));
  expect(rows()).toEqual([expect.objectContaining({ id: "edit", minutes: 29, confidence: 5 })]);
});

const startTimer = () => {
  vi.useFakeTimers(); render(<StudyApp />); tab("Log & Timer");
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Hindi" } });
  fireEvent.click(screen.getByRole("button", { name: "Custom" }));
  fireEvent.change(screen.getByLabelText("Duration (minutes)"), { target: { value: "5" } });
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
};

it("completed five-minute logs enforce disabled read-only values, then allow all saved fields to be edited", async () => {
  startTimer();
  await act(async () => { vi.advanceTimersByTime(300000); });
  fireEvent.click(screen.getByRole("button", { name: "Keep Going" }));
  expect(screen.queryByRole("button", { name: "Resume" })).not.toBeInTheDocument();
  for (const label of ["Subject", "Minutes studied"]) {
    expect(screen.getByLabelText(label)).toBeDisabled();
    expect(screen.getByLabelText(label)).toHaveAttribute("readonly");
  }
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Physics" } });
  fireEvent.change(screen.getByLabelText("Minutes studied"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("radio", { name: "5" }));
  fireEvent.click(screen.getByRole("button", { name: "Add session" }));
  fireEvent.click(screen.getByRole("button", { name: "Yes, keep 5/5" }));
  expect(rows()).toEqual([expect.objectContaining({ subject: "Hindi", minutes: 5, confidence: 5 })]);
  fireEvent.click(screen.getByRole("button", { name: "Edit Hindi session" }));
  expect(screen.getByLabelText("Subject")).toBeEnabled();
  expect(screen.getByLabelText("Minutes studied")).toBeEnabled();
  expect(screen.getByLabelText("Minutes studied")).not.toHaveAttribute("readonly");
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-12-10" } });
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "English" } });
  fireEvent.change(screen.getByLabelText("Minutes studied"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("radio", { name: "4" }));
  fireEvent.change(screen.getByLabelText("Topic / Notes (optional)"), { target: { value: "Essay" } });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(rows()).toEqual([expect.objectContaining({ date: "2026-12-10", subject: "English", minutes: 30, confidence: 4, notes: "Essay" })]);
});

it("partial timer logs lock exactly two completed minutes and discard restores manual entry", async () => {
  startTimer();
  await act(async () => { vi.advanceTimersByTime(120000); });
  fireEvent.click(screen.getByRole("button", { name: "Log completed time (2 min)" }));
  expect(screen.getByLabelText("Minutes studied")).toBeDisabled();
  expect(screen.getByLabelText("Minutes studied")).toHaveValue("2");
  fireEvent.click(screen.getByRole("radio", { name: "3" }));
  fireEvent.click(screen.getByRole("button", { name: "Add session" }));
  expect(rows()).toEqual([expect.objectContaining({ subject: "Hindi", minutes: 2 })]);
  tab("Log & Timer");
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  await act(async () => { vi.advanceTimersByTime(60000); });
  fireEvent.click(screen.getByRole("button", { name: "Log completed time (1 min)" }));
  const discard = screen.getAllByRole("button", { name: "Discard timer & log manually" }).at(0);
  if (!discard) throw new Error("Missing timer discard button");
  fireEvent.click(discard);
  expect(screen.getByLabelText("Subject")).toBeEnabled();
  expect(screen.getByLabelText("Minutes studied")).toBeEnabled();
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Physics" } });
  fireEvent.change(screen.getByLabelText("Minutes studied"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("radio", { name: "3" }));
  fireEvent.click(screen.getByRole("button", { name: "Add session" }));
  expect(rows()).toHaveLength(2);
  expect(rows().find((s) => s.subject === "Physics")?.minutes).toBe(30);
});