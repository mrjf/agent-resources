// Case numbers are stable within each handbook topic. Assign sets by the work in the case.
type Program =
  | "desk"
  | "replay"
  | "casefile"
  | "callin"
  | "dispatch"
  | "roundtable"
  | "whiteboard";
const programs: Record<string, readonly Program[]> = {
  "GOV-01": [
    "dispatch",
    "replay",
    "whiteboard",
    "casefile",
    "dispatch",
    "whiteboard",
    "roundtable",
    "desk",
    "casefile",
    "dispatch",
  ],
  "GOV-02": [
    "casefile",
    "dispatch",
    "roundtable",
    "desk",
    "whiteboard",
    "casefile",
    "callin",
    "casefile",
    "desk",
  ],
  "GOV-03": [
    "desk",
    "dispatch",
    "callin",
    "whiteboard",
    "roundtable",
    "replay",
    "dispatch",
    "whiteboard",
    "roundtable",
  ],
  "GOV-04": [
    "casefile",
    "replay",
    "whiteboard",
    "casefile",
    "whiteboard",
    "replay",
    "casefile",
    "dispatch",
    "callin",
  ],
  "GOV-05": [
    "roundtable",
    "callin",
    "roundtable",
    "dispatch",
    "whiteboard",
    "casefile",
    "dispatch",
    "roundtable",
    "desk",
  ],
  "HR-01": [
    "desk",
    "replay",
    "roundtable",
    "callin",
    "casefile",
    "replay",
    "roundtable",
    "callin",
    "replay",
  ],
  "HR-02": [
    "roundtable",
    "dispatch",
    "casefile",
    "callin",
    "roundtable",
    "casefile",
    "desk",
    "callin",
    "roundtable",
  ],
  "SEC-01": [
    "callin",
    "dispatch",
    "casefile",
    "callin",
    "roundtable",
    "replay",
    "whiteboard",
    "roundtable",
    "casefile",
  ],
  "SEC-02": [
    "desk",
    "whiteboard",
    "callin",
    "casefile",
    "replay",
    "casefile",
    "callin",
    "dispatch",
    "whiteboard",
  ],
  "SEC-03": [
    "replay",
    "dispatch",
    "casefile",
    "whiteboard",
    "replay",
    "whiteboard",
    "dispatch",
    "desk",
    "casefile",
  ],
  "GOV-06": [
    "replay",
    "desk",
    "callin",
    "roundtable",
    "whiteboard",
    "casefile",
    "whiteboard",
    "dispatch",
    "casefile",
  ],
  "HR-03": ["roundtable", "callin", "casefile", "desk"],
};
export function programFor(ruleId: string, caseCode: string): Program {
  const index = Number(caseCode) - 1;
  const topic = programs[ruleId];
  if (topic?.length) return topic[index % topic.length]!;
  // A new handbook topic gets a stable mix even before an editor assigns its sets.
  const sets: readonly Program[] = [
    "casefile",
    "dispatch",
    "callin",
    "roundtable",
    "desk",
    "whiteboard",
    "replay",
  ];
  const seed = Array.from(ruleId).reduce(
    (total, c) => total + c.charCodeAt(0),
    0,
  );
  return sets[(seed + index) % sets.length]!;
}
