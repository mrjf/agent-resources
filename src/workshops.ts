import { practiceSchema } from "./practice";
import { spokenStudy } from "./training-voice";
import { checkpoint, matches, type Answer } from "./checkpoints";
import { programFor } from "./direction";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { Policy } from "./manual";
import { evidence } from "./evidence";
import type { Beat } from "./screenplay";

// Each handbook exercise has two decisions, with a change of circumstances between them.
const line = z.string().trim().min(3).max(600);
export const studySchema = z
  .object({
    code: z.string().regex(/^[0-9]{2}$/),
    title: z.string().trim().min(3).max(75),
    intro: line,
    response: line,
    assignment: line,
    hesitation: line,
    opening: line,
    evidence: line,
    question: line,
    action: line,
    alternative: line,
    turn: line,
    followQuestion: line,
    followAction: line,
    followAlternative: line,
    outcome: line,
    practice: practiceSchema.optional(),
  })
  .refine(
    (s) =>
      !s.practice ||
      [s.action, s.followAction].every(
        (action, i) =>
          new Set(
            [
              action,
              i === 0 ? s.alternative : s.followAlternative,
              s.practice!.also,
              s.practice!.mistake,
              s.practice!.shortcut,
            ].map((x) => x.toLowerCase()),
          ).size === 5,
      ),
    "Use separate, distinct actions for the correct answers and distractors.",
  )
  .refine(
    (s) =>
      s.action.toLowerCase() !== s.alternative.toLowerCase() &&
      s.followAction.toLowerCase() !== s.followAlternative.toLowerCase(),
    "Each decision needs two distinct choices.",
  );
export const studiesSchema = z
  .array(studySchema)
  .min(1)
  .max(40)
  .refine(
    (a) =>
      new Set(a.map((s) => s.code)).size === a.length &&
      a.some((s) => s.code === "01"),
    "Give each exercise a unique code and include 01.",
  );
export type Study = z.infer<typeof studySchema>;
function defaultStudy(p: Policy): Study {
  return {
    code: "01",
    title: p.title,
    intro: p.rule,
    response: p.action,
    assignment: p.title,
    hesitation:
      "Wait. Let me check the assignment and the actual policy before we commit to that.",
    opening: p.scenario,
    evidence:
      p.scene?.decision ??
      "The shift is about to change. The owner needs a decision and a record of what happened.",
    question: p.scenario.endsWith("?")
      ? p.scenario
      : "What should the employee do next?",
    action: p.action,
    alternative: p.wrong[0],
    turn: "The next shift sees a completed task but cannot find the decision or the policy edition that informed it.",
    followQuestion:
      "What should the outgoing employee leave for the next shift?",
    followAction:
      "Record the observed event, the applicable clause, the action taken and any outstanding owner.",
    followAlternative:
      "Mark the task complete and let the next shift reconstruct the decision.",
    outcome:
      "The next owner can distinguish what was observed from what remains to be verified.",
  };
}
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex").slice(0, 24);
export function units(p: Policy) {
  return (p.studies ?? [defaultStudy(p)]).map((s) => {
    const primary = s.code === "01",
      id = primary ? p.id : p.id + "." + s.code;
    const title = primary ? p.title : s.title;
    const location = p.scene?.location ?? "Review room";
    const exhibit = primary && p.scene ? p.scene.exhibit : title.slice(0, 34);
    const note = p.caseNote ?? evidence[p.source ?? "local"].note;
    const channel =
      p.source === "workplace" || p.source === "integrity"
        ? "Private HR case"
        : p.id === "GOV-06"
          ? "Registered assignment thread"
          : p.id === "GOV-01"
            ? "Release ticket"
            : "Operator-approved task thread";
    const lead = (["Pip", "Atlas", "Mira"] as const)[(Number(s.code) - 1) % 3]!;
    const partner = (["Atlas", "Mira", "Pip"] as const)[
      (Number(s.code) - 1) % 3
    ]!;
    const key = digest(
      JSON.stringify([
        Number(s.code) % 4 === 1 ? "studio-casebook-v4" : "studio-formats-v5",
        lead,
        channel,
        id,
        title,
        p.section,
        p.title,
        p.rule,
        note,
        p.source,
        p.scenario,
        p.action,
        p.wrong,
        location,
        exhibit,
        primary ? p.scene : undefined,
        s,
      ]),
    );
    return {
      lead,
      partner,
      channel,
      id,
      ruleId: p.id,
      ruleTitle: p.title,
      key,
      title,
      section: p.section,
      rule: p.rule,
      note,
      source: p.source,
      location,
      exhibit,
      study: spokenStudy(p.id, s),
      original: primary && !p.studies ? p.scene : undefined,
    };
  });
}
export type Unit = ReturnType<typeof units>[number];
export function chapterKey(key: string, index: number) {
  return index === 0 ? key : digest(key + "|part-" + index);
}
export function lesson(u: Unit) {
  const s = u.study;
  const beat = (
    chapter: string,
    speaker: Beat["speaker"],
    action: Beat["action"],
    text: string,
  ): Beat => ({ chapter, speaker, action, text });
  const decision = (i: number, title: string, beats: Beat[]) => {
    const { solution: _solution, ...activity } = checkpoint(u, i);
    return {
      index: i,
      title,
      ...activity,
      video: "/training/" + chapterKey(u.key, i) + ".mp4?v=4",
      beats,
      transcript: beats.map((b) => b.speaker + " — " + b.text),
    };
  };
  const first = [
    beat("In the studio", "Dot", "point", s.intro),
    beat("At work", u.lead, "handoff", s.opening),
    beat("At work", u.partner, "check", s.evidence),
    beat("A second thought", u.lead, "pause", s.hesitation),
    beat("Your call", "Dot", "pause", s.question),
  ];
  const second = [
    beat("Back at work", u.lead, "file", s.response),
    beat("Later that shift", u.partner, "handoff", s.turn),
    beat("Your call", "Dot", "pause", s.followQuestion),
  ];
  if (u.original) {
    const middle = Math.ceil(u.original.exchange.length / 2);
    first.splice(
      1,
      3,
      ...u.original.exchange
        .slice(0, middle)
        .map((b) => ({ ...b, chapter: "At work" })),
    );
    second.splice(
      0,
      0,
      ...u.original.exchange
        .slice(middle)
        .map((b) => ({ ...b, chapter: "Back at work" })),
    );
  }
  const debrief = {
    index: 2,
    title: "What happened next",
    video: "/training/" + chapterKey(u.key, 2) + ".mp4?v=4",
    beats: [beat("Case closed", "Dot", "check", s.outcome)],
  };
  // The studio always teaches the rule first. Evidence is presented at the point it helps the case.
  const format = programFor(u.ruleId, s.code);
  if (format === "replay") {
    const pause = first.length - 2;
    first[pause] = { ...first[pause]!, chapter: "Freeze frame" };
  } else if (format === "callin") {
    first[1] = { ...first[1]!, chapter: "On the line" };
    first[2] = { ...first[2]!, chapter: "On the line" };
    second[0] = { ...second[0]!, chapter: "The callback" };
  }
  if (format === "dispatch") {
    first[1] = { ...first[1]!, chapter: "Shift log" };
    second[0] = { ...second[0]!, chapter: "Dispatch update" };
  } else if (format === "roundtable") {
    first[1] = { ...first[1]!, chapter: "Around the table" };
    second[0] = { ...second[0]!, chapter: "The agreement" };
  } else if (format === "whiteboard") {
    first[2] = { ...first[2]!, chapter: "At the board" };
  }
  const scenes = [
    decision(0, "The first decision", first),
    decision(1, "The follow-up", second),
  ];
  return {
    id: u.id,
    ruleId: u.ruleId,
    key: u.key,
    title: u.title,
    section: u.section,
    source: evidence[u.source ?? "local"],
    reference: { ruleId: u.ruleId, rule: u.rule, caseNote: u.note },
    assignment: s.assignment,
    owner: u.lead,
    channel: u.channel,
    scenes,
    debrief,
    outcome: s.outcome,
  };
}
export type Lesson = ReturnType<typeof lesson>;
export function evaluate(u: Unit, stage: number, answer: Answer) {
  const task = checkpoint(u, stage);
  const passed = matches(task.kind, answer, task.solution);
  return {
    passed,
    feedback: passed
      ? stage === 0
        ? u.study.action
        : u.study.outcome
      : stage === 0
        ? u.study.intro
        : u.study.outcome,
  };
}
