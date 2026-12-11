import scripts from "../policies/training-voice.json";
import sourceStudies from "../policies/workshops.json";
import type { Study } from "./workshops";
type SpokenField =
  | "intro"
  | "opening"
  | "evidence"
  | "turn"
  | "outcome"
  | "hesitation"
  | "response"
  | "question"
  | "followQuestion";
export function spokenStudy(ruleId: string, study: Study): Study {
  const original = (sourceStudies as Record<string, Study[]>)[ruleId]?.find(
    (s) => s.code === study.code,
  );
  const script = (
    scripts as Record<
      string,
      Record<string, Partial<Record<SpokenField, string>>>
    >
  )[ruleId]?.[study.code];
  if (!original || !script) return study;
  const result = { ...study };
  for (const field of Object.keys(script) as SpokenField[]) {
    if (study[field] === original[field]) result[field] = script[field]!;
  }
  return result;
}

// A round trip through the voice editor keeps untouched source fields and their lesson credit.
export function retainUneditedVoice(
  ruleId: string,
  next: Study,
  prior?: Study,
) {
  if (!prior) return next;
  const displayed = spokenStudy(ruleId, prior);
  const copy = { ...next };
  for (const field of [
    "intro",
    "opening",
    "evidence",
    "turn",
    "outcome",
    "hesitation",
    "response",
    "question",
    "followQuestion",
  ] as const) {
    if (next[field] === displayed[field]) copy[field] = prior[field];
  }
  return copy;
}
