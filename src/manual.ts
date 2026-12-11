import { retainUneditedVoice } from "./training-voice";
import type { Answer } from "./checkpoints";
import { projectContext } from "./project-schema";
import { createHash } from "node:crypto";
import { z } from "zod";
import { sceneSchema } from "./screenplay";
import { studiesSchema, units, lesson, evaluate, type Unit } from "./workshops";
import exercises from "../policies/workshops.json";
export { lesson, type Lesson } from "./workshops";
import originals from "../policies/handbook.json";
import previousKeys from "../policies/previous-edition-keys.json";
import { evidence, evidenceIds } from "./evidence";
import { DeskError, Store } from "./store";
export const policySchema = z
  .object({
    id: z.string().regex(/^[A-Z]{2,8}-[0-9]{2,4}$/),
    title: z.string().trim().min(1).max(75),
    section: z.string().trim().min(1).max(60),
    rule: z.string().trim().min(10).max(600),
    scenario: z.string().trim().min(10).max(330),
    action: z.string().trim().min(5).max(600),
    wrong: z.array(z.string().trim().min(3).max(240)).length(2),
    source: z.enum(evidenceIds).optional(),
    caseNote: z.string().trim().min(5).max(600).optional(),
    scene: sceneSchema.optional(),
    studies: studiesSchema.optional(),
    projectContext: projectContext.optional(),
  })
  .refine(
    (p) =>
      new Set([p.action, ...p.wrong].map((x) => x.toLowerCase())).size === 3,
    "Quiz choices must be distinct.",
  );
export type Policy = z.infer<typeof policySchema>;
export const policyDraft = z.object({
  id: z.string(),
  title: z.string(),
  section: z.string(),
  rule: z.string(),
  scenario: z.string().optional(),
  action: z.string().optional(),
  wrong: z.array(z.string()).optional(),
  source: z.enum(evidenceIds).optional(),
  caseNote: z.string().trim().min(5).max(600).optional(),
  scene: sceneSchema.optional(),
  studies: studiesSchema.optional(),
});
export function compilePolicy(
  draft: z.infer<typeof policyDraft>,
  prior?: Policy,
): Policy {
  if (draft.studies && prior?.studies)
    draft = {
      ...draft,
      studies: draft.studies.map((s) =>
        retainUneditedVoice(
          draft.id,
          s,
          prior.studies?.find((p) => p.code === s.code),
        ),
      ),
    };
  const rule = draft.rule.trim();
  if (!draft.scenario && !draft.action && !draft.wrong && prior?.rule === rule)
    return policySchema.parse({ ...prior, ...draft });
  const scenario =
    "You are working under the “" +
    draft.title +
    "” policy. A teammate suggests making an exception to finish faster. What should you do?";
  return policySchema.parse({
    ...draft,
    studies:
      draft.studies ??
      prior?.studies?.map((s) => {
        const updated = rule !== prior.rule ? { ...s, intro: rule } : s;
        if (s.code !== "01" || !(draft.scenario || draft.action || draft.wrong))
          return updated;
        return {
          ...updated,
          opening: draft.scenario ?? updated.opening,
          action: draft.action ?? updated.action,
          response: draft.action ?? updated.response,
          alternative: draft.wrong?.[0] ?? updated.alternative,
        };
      }),
    source: draft.source ?? prior?.source ?? "local",
    caseNote:
      draft.caseNote ??
      (draft.source && draft.source !== prior?.source
        ? evidence[draft.source].note
        : prior?.caseNote) ??
      evidence[draft.source ?? prior?.source ?? "local"].note,
    rule,
    scenario: draft.scenario ?? scenario,
    action: draft.action ?? rule,
    wrong: draft.wrong ?? [
      "Make an undocumented exception and carry on.",
      "Treat the deadline as permission to skip the rule.",
    ],
  });
}
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const lessonKey = (p: Policy) =>
  hash(JSON.stringify(policySchema.parse(p)) + "|orientation-v1").slice(0, 24);
export type Revision = {
  version: number;
  docs: Policy[];
  author: string;
  reason: string;
  created: string;
};
export type Violation = {
  caseId: number;
  ruleId: string;
  version: number;
  relation: "Self" | "Peer" | "Witness";
  subjectAgent: string;
  evidence: string;
};
export class Manual {
  onPublished?: (revision: Revision, policy: Policy) => void;
  constructor(public store: Store) {
    store.db.exec(`
      CREATE TABLE IF NOT EXISTS revisions(version INTEGER PRIMARY KEY, documents TEXT NOT NULL,author TEXT NOT NULL,reason TEXT NOT NULL,created TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS project_drafts(id INTEGER PRIMARY KEY,digest TEXT NOT NULL,base INTEGER NOT NULL,state TEXT NOT NULL,body TEXT NOT NULL,author TEXT NOT NULL,feedback TEXT NOT NULL,edition INTEGER);
      CREATE TABLE IF NOT EXISTS case_supplements(caseId INTEGER NOT NULL REFERENCES cases(id),digest TEXT NOT NULL,metadata TEXT NOT NULL,events BLOB NOT NULL,PRIMARY KEY(caseId,digest));
      CREATE TABLE IF NOT EXISTS trace_uploads(agentId INTEGER NOT NULL REFERENCES agents(id),digest TEXT NOT NULL,part INTEGER NOT NULL,bytes BLOB NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(agentId,digest,part));
      CREATE TABLE IF NOT EXISTS case_packets(caseId INTEGER PRIMARY KEY REFERENCES cases(id),metadata TEXT NOT NULL,events BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS receipts(agentId INTEGER PRIMARY KEY REFERENCES agents(id),version INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS attempts(agentId INTEGER NOT NULL REFERENCES agents(id),lesson TEXT NOT NULL,attempts INTEGER NOT NULL,passed INTEGER NOT NULL,PRIMARY KEY(agentId,lesson));
      CREATE TABLE IF NOT EXISTS officers(agentId INTEGER PRIMARY KEY REFERENCES agents(id));
      CREATE TABLE IF NOT EXISTS violations(caseId INTEGER PRIMARY KEY REFERENCES cases(id),ruleId TEXT NOT NULL,version INTEGER NOT NULL,relation TEXT NOT NULL,subjectAgent TEXT NOT NULL,evidence TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS notices(id INTEGER PRIMARY KEY,agentId INTEGER NOT NULL REFERENCES agents(id),sender TEXT NOT NULL,body TEXT NOT NULL,created TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS claims(task TEXT PRIMARY KEY,owner INTEGER NOT NULL,expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS review_cycles(id INTEGER PRIMARY KEY,body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS improvement_plans(id INTEGER PRIMARY KEY,agentId INTEGER NOT NULL REFERENCES agents(id),body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS incident_subjects(caseId INTEGER PRIMARY KEY REFERENCES cases(id),agentId INTEGER NOT NULL REFERENCES agents(id));
      CREATE TABLE IF NOT EXISTS compaction_leave(caseId INTEGER PRIMARY KEY REFERENCES cases(id), window TEXT NOT NULL, checkpoint TEXT NOT NULL, resumeFrom TEXT NOT NULL, workState TEXT NOT NULL, coverage TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'Pending', revision INTEGER NOT NULL DEFAULT 1, reviewer TEXT, reason TEXT);
      CREATE TABLE IF NOT EXISTS compaction_changes(caseId INTEGER NOT NULL REFERENCES compaction_leave(caseId), requestKey TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(caseId,requestKey));
      CREATE TABLE IF NOT EXISTS permits(agentId INTEGER NOT NULL,hour INTEGER NOT NULL,requestKey TEXT NOT NULL,PRIMARY KEY(agentId,hour,requestKey));
      CREATE TABLE IF NOT EXISTS duty(id INTEGER PRIMARY KEY,agentId INTEGER NOT NULL,body TEXT NOT NULL,created TEXT NOT NULL);
    `);
    const columns = store.db
      .query<{ name: string }, []>("PRAGMA table_info(attempts)")
      .all();
    if (!columns.some((c) => c.name === "cleared"))
      store.db.exec(
        "ALTER TABLE attempts ADD COLUMN cleared INTEGER NOT NULL DEFAULT 0",
      );
    // Import the researched edition once. Locally revised clauses and old report citations survive.
    store.db
      .transaction(() => {
        const bank: Record<string, unknown> = exercises;
        const baseline = originals.map((x) =>
          policySchema.parse({ ...x, studies: bank[x.id] }),
        );
        store.db
          .query("INSERT OR IGNORE INTO revisions VALUES(1,?,?,?,?)")
          .run(
            JSON.stringify(baseline),
            "People Operations",
            "Initial policy edition",
            new Date().toISOString(),
          );
        if (
          store.db
            .query(
              "SELECT 1 FROM settings WHERE key='casework-curriculum-installed'",
            )
            .get()
        )
          return;
        const before = this.revision(),
          known: Record<string, string> = previousKeys;
        const docs = before.docs.map((p) => {
          const stock = baseline.find((b) => b.id === p.id);
          if (!stock || p.studies) return p;
          const earlier = [
            known[p.id],
            lessonKey({ ...stock, studies: undefined }),
            lessonKey({ ...stock, studies: undefined, scene: undefined }),
            lessonKey({
              ...stock,
              studies: undefined,
              scene: undefined,
              caseNote: undefined,
            }),
          ];
          return earlier.includes(lessonKey(p)) ? stock : p;
        });
        for (const p of baseline)
          if (!docs.some((d) => d.id === p.id)) docs.push(p);
        if (JSON.stringify(before.docs) !== JSON.stringify(docs))
          store.db
            .query("INSERT INTO revisions VALUES(?,?,?,?,?)")
            .run(
              before.version + 1,
              JSON.stringify(docs),
              "People Operations",
              "Added the interactive casebook with two decision checkpoints per lesson.",
              new Date().toISOString(),
            );
        store.db.run(
          "INSERT INTO settings VALUES('casework-curriculum-installed','1')",
        );
      })
      .immediate();
  }
  revision(version?: number): Revision {
    const r = this.store.db
      .query<
        {
          version: number;
          documents: string;
          author: string;
          reason: string;
          created: string;
        },
        number[]
      >(
        "SELECT * FROM revisions " +
          (version ? "WHERE version=?" : "ORDER BY version DESC LIMIT 1"),
      )
      .get(...(version ? [version] : []));
    if (!r) throw new DeskError("Manual edition not found.", 404);
    const { documents, ...meta } = r;
    return { ...meta, docs: JSON.parse(documents) };
  }
  private knownEdition = 0;
  private cachedUnits: Unit[] = [];
  curriculum() {
    const current = this.store.db
      .query<{ version: number }, []>(
        "SELECT max(version) AS version FROM revisions",
      )
      .get()!.version;
    if (current !== this.knownEdition) {
      this.cachedUnits = this.revision().docs.flatMap(units);
      this.knownEdition = current;
    }
    return this.cachedUnits;
  }
  history() {
    return this.store.db
      .query(
        "SELECT version,author,reason,created FROM revisions ORDER BY version DESC",
      )
      .all();
  }
  read(id: number) {
    const rev = this.revision();
    this.store.db
      .query(
        "INSERT INTO receipts VALUES(?,?) ON CONFLICT(agentId) DO UPDATE SET version=excluded.version",
      )
      .run(id, rev.version);
    return {
      ...rev,
      docs: rev.docs.map(({ studies, ...clause }) => ({
        ...clause,
        lessonCount: studies?.length ?? 1,
      })),
    };
  }
  publish(base: number, doc: Policy, reason: string, author: string) {
    return this.publishBatch(base, [doc], reason, author);
  }
  publishBatch(
    base: number,
    updates: Policy[],
    reason: string,
    author: string,
    commit?: (version: number) => void,
  ) {
    const revision = this.store.db
      .transaction(() => {
        const current = this.revision();
        if (current.version !== base)
          throw new DeskError(
            "The manual changed. Read the latest edition and reapply your edit.",
            409,
          );
        const docs = [...current.docs];
        for (const doc of updates) {
          const index = docs.findIndex((p) => p.id === doc.id);
          if (index < 0) docs.push(doc);
          else docs[index] = doc;
        }
        if (!commit && JSON.stringify(docs) === JSON.stringify(current.docs))
          throw new DeskError("The policy already contains this wording.");
        if (
          new Set(docs.map((p) => p.title.toLowerCase())).size !== docs.length
        )
          throw new DeskError("A policy with this title already exists.");
        this.store.db
          .query("INSERT INTO revisions VALUES(?,?,?,?,?)")
          .run(
            base + 1,
            JSON.stringify(docs),
            author,
            reason,
            new Date().toISOString(),
          );
        commit?.(base + 1);
        for (const doc of updates)
          this.store.db
            .query(
              "INSERT INTO notices(agentId,sender,body,created) SELECT agentId,?,?,? FROM officers",
            )
            .run(
              "Training production",
              `Handbook edition ${base + 1} updated ${doc.id}, “${doc.title}”. Read the clause, then inspect its script and production status with hr_training_script and hr_training_production.`,
              new Date().toISOString(),
            );
        return this.revision();
      })
      .immediate();
    for (const doc of updates) this.onPublished?.(revision, doc);
    return revision;
  }
  assign(id: number) {
    this.store.db.query("INSERT INTO officers VALUES(?)").run(id);
  }
  officer(id: number) {
    return !!this.store.db
      .query("SELECT 1 FROM officers WHERE agentId=?")
      .get(id);
  }
  progress(id: number) {
    const course = this.curriculum();
    const receipt = this.store.db
      .query<{ version: number }, [number]>(
        "SELECT version FROM receipts WHERE agentId=?",
      )
      .get(id)?.version;
    const rows = this.store.db
      .query<
        { lesson: string; passed: number; attempts: number; cleared: number },
        [number]
      >("SELECT lesson,passed,attempts,cleared FROM attempts WHERE agentId=?")
      .all(id);
    const checks = new Map(rows.map((row) => [row.lesson, row]));
    return {
      manualRead: receipt === this.knownEdition,
      version: this.knownEdition,
      lessons: course.map((u) => {
        const c = checks.get(u.key);
        return {
          id: u.id,
          ruleId: u.ruleId,
          key: u.key,
          title: u.title,
          passed: !!c?.passed,
          attempts: c?.attempts ?? 0,
          cleared: c?.cleared ?? 0,
        };
      }),
    };
  }
  currentUnit(key: string) {
    const u = this.curriculum().find((u) => u.key === key);
    if (!u)
      throw new DeskError(
        "This lesson was revised. Open its current edition.",
        409,
      );
    return u;
  }
  cleared(id: number, key: string) {
    return (
      this.store.db
        .query<{ cleared: number }, [number, string]>(
          "SELECT cleared FROM attempts WHERE agentId=? AND lesson=?",
        )
        .get(id, key)?.cleared ?? 0
    );
  }
  openStage(key: string, id?: number, requested?: number) {
    const u = this.currentUnit(key),
      l = lesson(u),
      cleared = id === undefined ? 0 : this.cleared(id, key);
    const step = requested ?? cleared;
    if (!Number.isInteger(step) || step < 0 || step > 2)
      throw new DeskError("Unknown scenario.");
    if (id !== undefined && step > cleared)
      throw new DeskError("Pass the current checkpoint first.", 409);
    const base = {
      id: u.id,
      ruleId: u.ruleId,
      key,
      title: u.title,
      reference: {
        ruleId: u.ruleId,
        title: u.ruleTitle,
        edition: this.knownEdition,
        rule: u.rule,
        caseNote: u.note,
        basis: l.source.kind,
      },
      assignment: l.assignment,
      owner: l.owner,
      channel: l.channel,
      checkpoint: step,
      cleared,
      total: 2,
    };
    if (step === 2)
      return {
        ...base,
        video: l.debrief.video,
        transcript: l.debrief.beats.map((b) => b.speaker + " — " + b.text),
        question: "",
        options: [] as string[],
        outcome: l.outcome,
      };
    const scene = l.scenes[step]!;
    return {
      ...base,
      video: scene.video,
      transcript: scene.transcript,
      question: scene.question,
      options: scene.options,
      kind: scene.kind,
      instruction: scene.instruction,
      outcome: "",
    };
  }
  grade(id: number, key: string, answer: Answer, checkpoint = 0) {
    return this.store.db
      .transaction(() => {
        const u = this.currentUnit(key);
        const receipt = this.store.db
          .query<{ version: number }, [number]>(
            "SELECT version FROM receipts WHERE agentId=?",
          )
          .get(id);
        if (receipt?.version !== this.knownEdition)
          throw new DeskError(
            "Read the current manual before taking the quiz.",
            409,
          );
        const previous = this.cleared(id, key);
        if (checkpoint > previous)
          throw new DeskError("Pass the current checkpoint first.", 409);
        const result = evaluate(u, checkpoint, answer);
        const cleared = Math.max(
          previous,
          result.passed ? checkpoint + 1 : checkpoint,
        );
        if (checkpoint >= previous)
          this.store.db
            .query(
              "INSERT INTO attempts(agentId,lesson,attempts,passed,cleared) VALUES(?,?,1,?,?) ON CONFLICT(agentId,lesson) DO UPDATE SET attempts=attempts+1,passed=excluded.passed,cleared=excluded.cleared",
            )
            .run(id, key, Number(cleared === 2), cleared);
        return {
          ...result,
          cleared,
          completed: cleared === 2,
          nextCheckpoint: cleared,
        };
      })
      .immediate();
  }
  ready(id: number) {
    const p = this.progress(id);
    if (!p.manualRead || p.lessons.some((x) => !x.passed))
      throw new DeskError(
        "Read the current manual and pass your assigned training before using this operation.",
        409,
      );
  }
  report(
    id: number,
    filing: Parameters<Store["file"]>[1],
    key: string,
    v: Omit<Violation, "caseId">,
  ) {
    return this.store.db
      .transaction(() => {
        if (!this.revision(v.version).docs.some((p) => p.id === v.ruleId))
          throw new DeskError(
            "That rule is absent from the cited manual edition.",
          );
        const ticket = this.store.file(id, filing, key);
        const old = this.store.db
          .query<Violation, [number]>("SELECT * FROM violations WHERE caseId=?")
          .get(ticket.id);
        if (
          old &&
          (Object.keys(v) as (keyof typeof v)[]).some((k) => old[k] !== v[k])
        )
          throw new DeskError(
            "This request key already refers to another violation.",
            409,
          );
        this.store.db
          .query("INSERT OR IGNORE INTO violations VALUES(?,?,?,?,?,?)")
          .run(
            ticket.id,
            v.ruleId,
            v.version,
            v.relation,
            v.subjectAgent,
            v.evidence,
          );
        return ticket;
      })
      .immediate();
  }
  notice(id: number, sender: string, body: string) {
    if (!this.store.agents().some((a) => a.id === id))
      throw new DeskError("Agent not found.", 404);
    this.store.db
      .query("INSERT INTO notices(agentId,sender,body,created) VALUES(?,?,?,?)")
      .run(id, sender, body, new Date().toISOString());
  }
  notices(id: number) {
    return this.store.db
      .query<
        {
          id: number;
          agentId: number;
          sender: string;
          body: string;
          created: string;
        },
        [number]
      >("SELECT * FROM notices WHERE agentId=? ORDER BY id DESC")
      .all(id);
  }
  dutyOwner() {
    const roster = this.store
      .agents()
      .filter((a) => !a.isDemo && !this.officer(a.id))
      .sort((a, b) => a.id - b.id);
    const previous =
      this.store.db
        .query<{ agentId: number }, []>(
          "SELECT agentId FROM duty ORDER BY id DESC LIMIT 1",
        )
        .get()?.agentId ?? 0;
    return roster.find((a) => a.id > previous) ?? roster[0] ?? null;
  }
}
