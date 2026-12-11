import { spokenStudy } from "./training-voice";
import { z } from "zod";
import bank from "../policies/checkpoints.json";
import originals from "../policies/workshops.json";
import type { Study } from "./workshops";
const text = z.string().trim().min(3).max(600);
const kind = z.enum(["single", "multiple", "classify", "sequence"]);
export const practiceSchema = z
  .object({
    also: text,
    mistake: text,
    shortcut: text,
    sequence: z.array(text).length(4).optional(),
    firstFormat: kind.optional(),
    followFormat: kind.optional(),
  })
  .refine(
    (p) => new Set([p.also, p.mistake, p.shortcut]).size === 3,
    "Give the practice actions distinct wording.",
  )
  .refine(
    (p) => !p.sequence || new Set(p.sequence).size === 4,
    "Each sequencing step must be distinct.",
  )
  .refine(
    (p) =>
      !(p.firstFormat === "sequence" || p.followFormat === "sequence") ||
      !!p.sequence,
    "An ordered exercise needs four steps.",
  );
export type Practice = z.infer<typeof practiceSchema>;
export const fallbackPractice: Practice = {
  also: "Link the applicable manual clause to the authorized decision record.",
  mistake: "Treat the deadline as authority for a one-time exception.",
  shortcut: "Close the assignment before confirming its required action.",
};
export function practiceFor(ruleId: string, s: Study): Practice {
  if (s.practice) return s.practice;
  const original = (originals as Record<string, Study[]>)[ruleId]?.find(
    (o) => o.code === s.code,
  );
  const voiced = original && spokenStudy(ruleId, original);
  if (
    original &&
    voiced &&
    original.action === s.action &&
    original.followAction === s.followAction &&
    (original.question === s.question || voiced.question === s.question) &&
    (original.followQuestion === s.followQuestion ||
      voiced.followQuestion === s.followQuestion) &&
    original.title === s.title
  ) {
    const stock = (bank as Record<string, Record<string, Practice>>)[ruleId]?.[
      s.code
    ];
    if (stock) return stock;
  }
  return fallbackPractice;
}
