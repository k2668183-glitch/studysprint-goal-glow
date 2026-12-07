import { createFileRoute } from "@tanstack/react-router";
import { StudyApp } from "@/components/StudyApp";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "StudySprint — Smart Study Planner" },
      { name: "description", content: "Log study sessions, track weekly goals and get smart revision alerts." },
      { property: "og:title", content: "StudySprint — Smart Study Planner" },
      { property: "og:description", content: "Your subject-first study planner with focus timers, weekly goals and revision insights." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StudyApp,
});
