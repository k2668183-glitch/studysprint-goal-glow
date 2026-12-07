import { createFileRoute } from "@tanstack/react-router";
import { StudyApp } from "@/components/StudyApp";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "StudySprint — Smart Study Planner" },
      { name: "description", content: "Log study sessions, track weekly goals and get smart revision alerts." },
    ],
  }),
  component: StudyApp,
});
