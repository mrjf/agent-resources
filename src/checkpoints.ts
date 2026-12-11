import { createHash } from "node:crypto";
import { z } from "zod";
import { practiceFor, fallbackPractice } from "./practice";
import type { Unit } from "./workshops";

const index = z.number().int().min(0).max(3);
export const answerSchema = z.union([
  index,
  z
    .array(index)
    .min(1)
    .max(4)
    .refine(
      (a) => new Set(a).size === a.length,
      "Choose each option only once.",
    ),
  z.object({ ratings: z.array(z.boolean()).length(4) }),
]);
export type Answer = z.infer<typeof answerSchema>;
export type ActivityKind = "single" | "multiple" | "classify" | "sequence";
const prompts = {
  single: "Choose the best response.",
  multiple: "Select every action that follows the policy.",
  classify: "Decide whether each proposed action follows the policy.",
  sequence: "Select all four steps in the order you would carry them out.",
};
function fingerprint(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function checkpoint(u: Unit, stage: number) {
  if (stage !== 0 && stage !== 1) throw Error("Unknown checkpoint.");
  const s = u.study,
    next = stage === 1;
  const action = next ? s.followAction : s.action,
    alternative = next ? s.followAlternative : s.alternative;
  const r = practiceFor(u.ruleId, s);
  const variation = parseInt(fingerprint(u.id).slice(0, 4), 16) % 3;
  const kind: ActivityKind =
    (next ? r.followFormat : r.firstFormat) ??
    (next && r.sequence
      ? "sequence"
      : (["single", "multiple", "classify"] as const)[
          (variation + stage) % 3
        ]!);
  let options: string[], right: string[];
  if (kind === "sequence") {
    options = [...r.sequence!];
    right = [...options];
  } else {
    right = kind === "single" ? [action] : [action, r.also];
    const candidates = [
      ...right,
      alternative,
      r.mistake,
      r.shortcut,
      fallbackPractice.mistake,
      fallbackPractice.shortcut,
      "Treat an earlier exception as standing permission for this assignment.",
    ];
    options = [...new Set(candidates)].slice(0, 4);
    // A handbook editor can deliberately use identical language to a stock supplemental response.
    right = [...new Set(right)];
  }
  options.sort((a, b) =>
    fingerprint(u.key + stage + a).localeCompare(
      fingerprint(u.key + stage + b),
    ),
  );
  const solution: Answer =
    kind === "classify"
      ? { ratings: options.map((o) => right.includes(o)) }
      : kind === "single"
        ? options.indexOf(right[0]!)
        : right.map((o) => options.indexOf(o));
  return {
    kind,
    instruction: prompts[kind],
    question: next ? s.followQuestion : s.question,
    options,
    solution,
  };
}
export { matches } from "./check-response";
