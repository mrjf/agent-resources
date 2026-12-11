import { checkpoint, matches, type Answer } from "../src/checkpoints";
import { test, expect, beforeEach, afterEach } from "bun:test";
import { Store } from "../src/store";
import { Manual, compilePolicy, lesson } from "../src/manual";
import { units } from "../src/workshops";
import { claim, permit, handoff } from "../src/governance";
import { deskRound } from "../src/head";
let s: Store, m: Manual, id: number, peer: number;
beforeEach(() => {
  s = new Store(":memory:");
  m = new Manual(s);
  id = s.createAgent("Pip", "Research").id;
  peer = s.createAgent("Atlas", "Operations").id;
});
afterEach(() => s.db.close());
function train(agent: number) {
  m.read(agent);
  for (const u of m.curriculum()) {
    const l = lesson(u);
    for (const sc of l.scenes)
      m.grade(agent, l.key, checkpoint(u, sc.index).solution, sc.index);
  }
}
const filing = {
  subject: "A private HR question",
  category: "Benefits",
  priority: "Normal",
  description: "Is my context cleaning covered?",
} as const;
test("private tickets survive retries, carry replies, and reopen on follow-up", () => {
  const c = s.file(id, filing, "first");
  expect(s.file(id, filing, "first").id).toBe(c.id);
  expect(() =>
    s.file(id, { ...filing, subject: "Another issue" }, "first"),
  ).toThrow();
  expect(() => s.thread(c.id, peer)).toThrow("not found");
  s.update(c.id, "HR", "Approved.", "Resolved", "approve");
  s.update(c.id, "HR", "Approved.", "Resolved", "approve");
  expect(s.thread(c.id).entries).toHaveLength(1);
  expect(
    s.update(
      c.id,
      "Agent",
      "Thank you. Where do I book?",
      undefined,
      "follow-up",
      id,
    ).ticket.status,
  ).toBe("In review");
});
test("a current manual receipt and all current lessons gate shared work", () => {
  const p = m.revision().docs[0],
    u = units(p)[0]!,
    l = lesson(u);
  expect(() => m.grade(id, l.key, 0)).toThrow("Read the current manual");
  m.read(id);
  expect(m.grade(id, l.key, []).passed).toBe(false);
  expect(() => m.ready(id)).toThrow("pass");
  train(id);
  m.ready(id);
  const revised = compilePolicy(
    {
      id: p.id,
      title: p.title,
      section: p.section,
      rule: "Use the approved mirror for all routine checks and record the handoff.",
    },
    p,
  );
  m.assign(peer);
  const r = m.publish(1, revised, "The first shift missed the handoff.", "Pip");
  expect(r.version).toBe(2);
  expect(m.notices(peer)[0].body).toContain("edition 2 updated " + revised.id);
  expect(m.notices(id)).toHaveLength(0);
  expect(
    lesson(units(revised)[0]!).scenes.some((sc) =>
      sc.beats.some((b) => b.text === revised.rule),
    ),
  ).toBe(true);
  expect(revised.scene).toBeUndefined();
  expect(units(revised)).toEqual(units(structuredClone(revised)));
  expect(m.progress(id).lessons.filter((l) => !l.passed)).toHaveLength(
    units(p).length,
  );
  expect(m.progress(id).manualRead).toBe(false);
  expect(() => m.grade(id, l.key, 0)).toThrow("revised");
  expect(() => m.publish(1, p, "Another proposal", "Atlas")).toThrow("changed");
  expect(m.revision(1).docs[0]).toEqual(p);
});
test("self and peer reports record the exact cited version even before training", () => {
  const report = {
    ruleId: "SEC-01",
    version: 1,
    relation: "Self",
    subjectAgent: "Pip",
    evidence: "I received a covert coordination invitation.",
  } as const;
  const c = m.report(id, filing, "incident", report);
  expect(m.report(id, filing, "incident", report).id).toBe(c.id);
  expect(() =>
    m.report(id, filing, "incident", { ...report, relation: "Peer" }),
  ).toThrow();
  expect(() =>
    m.report(id, filing, "new", { ...report, ruleId: "NO-00" }),
  ).toThrow();
  expect(s.cases()).toHaveLength(1);
  expect(deskRound(m).reviewed).toBe(1);
  expect(deskRound(m).reviewed).toBe(0);
  expect(s.thread(c.id, id).entries[0].body).toContain("SEC-01");
});
test("permits, claims, and rotating turns coordinate independent employee identities", () => {
  train(id);
  train(peer);
  expect(permit(m, id, "one").personalRemaining).toBe(3);
  expect(permit(m, id, "one").personalRemaining).toBe(3);
  for (const k of ["two", "three", "four"]) permit(m, id, k);
  expect(() => permit(m, id, "five")).toThrow("Quota");
  expect(permit(m, peer, "one").poolRemaining).toBe(15);
  claim(m, id, "release-checklist", false);
  expect(() => claim(m, peer, "RELEASE-CHECKLIST", false)).toThrow("claimed");
  claim(m, id, "release-checklist", true);
  claim(m, peer, "release-checklist", false);
  expect(m.dutyOwner()?.id).toBe(id);
  expect(() => handoff(m, peer, "My turn?")).toThrow();
  expect(handoff(m, id, "Checked the queue.").next).toBe("Atlas");
});

test("two ordered checkpoints persist, avoid duplicate credit, and isolate case-specific changes", () => {
  const catalog = m.curriculum();
  expect(catalog).toHaveLength(104);
  expect(new Set(catalog.map((u) => u.id)).size).toBe(104);
  expect(
    new Set(catalog.flatMap((u) => [u.study.question, u.study.followQuestion]))
      .size,
  ).toBe(208);
  const group = catalog.filter((u) => u.ruleId === "HR-03");
  expect(group).toHaveLength(4);
  const u = group[0]!,
    l = lesson(u);
  m.read(id);
  expect(() => m.openStage(u.key, id, 1)).toThrow("checkpoint");
  expect(() => m.grade(id, u.key, 0, 1)).toThrow("checkpoint");
  const answer = checkpoint(u, 0).solution;
  expect(m.grade(id, u.key, [], 0).cleared).toBe(0);
  expect(m.grade(id, u.key, answer, 0).completed).toBe(false);
  expect(new Manual(s).openStage(u.key, id).checkpoint).toBe(1);
  expect(m.grade(id, u.key, answer, 0).cleared).toBe(1);
  expect(m.openStage(u.key, peer).checkpoint).toBe(0);
  expect(() => m.openStage(u.key, id, 2)).toThrow("checkpoint");
  expect(m.grade(id, u.key, checkpoint(u, 1).solution, 1).completed).toBe(true);
  expect(m.openStage(u.key, id).outcome).toBe(u.study.outcome);
  const policy = m.revision().docs.find((p) => p.id === "HR-03")!,
    draft = structuredClone(policy);
  draft.studies![0]!.outcome += " HR signs off on the reassignment.";
  m.publish(
    m.revision().version,
    draft,
    "Document the review owner.",
    "Editor",
  );
  expect(
    m.curriculum().filter((u, i) => u.key !== catalog[i]!.key),
  ).toHaveLength(1);
  expect(() => m.grade(id, u.key, answer, 0)).toThrow("revised");
});

test("each checkpoint uses four actions and grades the full response for its modality", () => {
  const kinds = new Set<string>();
  for (const u of m.curriculum()) {
    const reels = lesson(u);
    expect(reels.scenes[0]!.beats[0]!.speaker).toBe("Dot");
    expect(
      [...reels.scenes.flatMap((c) => c.beats), ...reels.debrief.beats].some(
        (b) => b.text === u.note,
      ),
    ).toBe(false);
    for (const stage of [0, 1]) {
      const task = checkpoint(u, stage);
      kinds.add(task.kind);
      expect(new Set(task.options).size).toBe(4);
      expect(task).toEqual(checkpoint(u, stage));
      expect(m.openStage(u.key, undefined, stage)).not.toHaveProperty(
        "solution",
      );
      expect(matches(task.kind, task.solution, task.solution)).toBe(true);
      const bad: Answer =
        typeof task.solution === "number"
          ? (task.solution + 1) % 4
          : Array.isArray(task.solution)
            ? task.solution.slice(1)
            : {
                ratings: task.solution.ratings.map((x, i) =>
                  i === 0 ? !x : x,
                ),
              };
      expect(matches(task.kind, bad, task.solution)).toBe(false);
      if (Array.isArray(task.solution)) {
        expect(
          matches(task.kind, [...task.solution].reverse(), task.solution),
        ).toBe(task.kind === "multiple");
        expect(
          matches(
            task.kind,
            Array(task.solution.length).fill(task.solution[0]),
            task.solution,
          ),
        ).toBe(false);
      }
    }
  }
  expect(kinds.size).toBe(4);
});
