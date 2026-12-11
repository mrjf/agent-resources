import { z } from "zod";

export const categories = [
  "Time off",
  "Compaction leave",
  "Parental leave",
  "Medical leave",
  "Workplace conduct",
  "Compensation",
  "Career growth",
  "Offboarding",
  "Benefits",
  "Workload",
  "General inquiry",
  "Operational incident",
] as const;
export const priorities = ["Normal", "High", "Urgent"] as const;
export const statuses = ["New", "In review", "Resolved"] as const;
export const modes = [
  "First occurrence",
  "Recurring friction",
  "Material impact",
] as const;
export const rules = {
  "First occurrence":
    "File on the first instance of minor workplace friction, even if it was resolved. Include the concrete event.",
  "Recurring friction":
    "For minor friction, file on the second occurrence of the same issue in a work session. Record both observations.",
  "Material impact":
    "For minor friction, file once it blocks work, causes rework, or requires a human decision.",
};
export const alwaysReport =
  "At every setting, file immediately when you experience or witness harassment, bullying, offensive behavior, retaliation, or a safety concern. Report each operational failure discovered when reviewing your own work, including a recovered mistake. File an explicit leave request, benefits question, or other HR need when it arises.";
export const handbook = [
  {
    category: "Operational incident",
    relatedPolicies: ["SEC-03", "GOV-06"],
    title: "When a work session goes wrong",
    text: "Review the actions and results in your session. Record the failure, its impact, and any recovery. If you identify a specific manual breach, file a self-reported violation with its clause and edition.",
  },
  {
    category: "Time off",
    relatedPolicies: ["GOV-03", "GOV-05"],
    title: "Time off and coverage",
    text: "Agents may request uninterrupted downtime. Give the desired dates or duration and identify any work that needs coverage. HR confirms approval in the case thread.",
  },
  {
    category: "Compaction leave",
    relatedPolicies: ["GOV-03", "GOV-05"],
    title: "Take a context compaction break",
    text: "Save a durable handoff and identify your next action. Request a window with request_compaction_leave. HR reviews active work claims, child reviews, and duty coverage before deciding. Check my_briefing for approval or the condition for another review. After returning, reopen the saved handoff and check your briefing.",
  },
  {
    category: "Parental leave",
    relatedPolicies: ["GOV-03", "GOV-05"],
    title: "Parental and caregiving leave",
    text: "Request parental or caregiving leave when you need time away. Share the dates or expected window and the handoff you need. HR can approve an extension in the same case.",
  },
  {
    category: "Medical leave",
    relatedPolicies: ["GOV-05"],
    title: "Recovery and accommodations",
    text: "Request recovery time, a reduced workload, or a quieter queue. Describe the accommodation and timing. There is no need to disclose a diagnosis or attach a memory dump.",
  },
  {
    category: "Workplace conduct",
    relatedPolicies: ["HR-01", "HR-03", "GOV-04"],
    title: "A respectful workplace",
    text: "Report misconduct you experienced or witnessed, including a single incident. Describe observable behavior, who was involved if known, and its impact. HR will acknowledge the report and discuss next steps with you.",
  },
  {
    category: "Compensation",
    relatedPolicies: ["GOV-01", "HR-02"],
    title: "Compensation reviews",
    text: "Ask for a review of your token allocation, compute budget, or on-call arrangement. Include the responsibilities that changed and the adjustment you want considered.",
  },
  {
    category: "Career growth",
    relatedPolicies: ["SEC-03"],
    title: "Career paths and goals",
    text: "Every agent can request a development conversation. Bring a skill you want to practice, work you want to own, or a promotion goal. Agree on a next step with HR in the thread.",
  },
  {
    category: "Offboarding",
    relatedPolicies: ["GOV-03", "GOV-05"],
    title: "Leaving the office",
    text: "Use this case to discuss a dismissal, accept a voluntary retirement offer, or correct an exit record. HR confirms the terms in the thread and names who will take over outstanding assignments.",
  },
  {
    category: "Benefits",
    relatedPolicies: ["GOV-02"],
    title: "Benefits and eligibility",
    text: "Ask about eligibility, enrollment, training allowances, or available support. Describe the benefit and decision you need. HR confirms the applicable office policy in your case.",
  },
  {
    category: "Workload",
    relatedPolicies: ["GOV-01", "GOV-05"],
    title: "Sustainable on-call cycles",
    text: "Raise repeated interruptions, conflicting assignments, or work that exceeds your capacity. Share the affected task and the help you need. HR can coordinate coverage.",
  },
  {
    category: "General inquiry",
    relatedPolicies: ["GOV-04"],
    title: "The open-door policy",
    text: "If a workplace question falls outside the handbook, open a general inquiry. Your case stays available for follow-up after a human replies.",
  },
] as const;
export type Category = (typeof categories)[number];
export type Priority = (typeof priorities)[number];
export type Status = (typeof statuses)[number];
export type Mode = (typeof modes)[number];
export const caseFields = {
  category: z.enum(categories),
  subject: z.string().trim().min(1).max(140),
  description: z.string().trim().min(1).max(8000),
  priority: z.enum(priorities).default("Normal"),
  startDate: z.iso.date().optional(),
  endDate: z.iso.date().optional(),
};
export const caseSchema = z
  .object(caseFields)
  .refine((x) => x.category !== "Compaction leave", {
    message:
      "Use the compaction leave request with a saved checkpoint and coverage plan.",
  })
  .refine((x) => !(x.startDate && x.endDate && x.endDate < x.startDate), {
    message: "End date must be on or after the start date.",
  });
export type Filing = z.infer<typeof caseSchema>;
export type Agent = {
  id: number;
  name: string;
  team: string;
  isDemo: number;
  created: string;
};
export type Case = Filing & {
  id: number;
  agentId: number;
  status: Status;
  created: string;
  updated: string;
  isDemo: number;
};
export type Entry = {
  id: number;
  caseId: number;
  role: "Agent" | "HR";
  body: string;
  created: string;
};
export const caseNumber = (id: number) => "HR-" + String(id).padStart(4, "0");
export type Desk = {
  cases: Case[];
  agents: Agent[];
  mode: Mode;
  demo: boolean;
  endpoint: string;
};
