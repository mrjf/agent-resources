import { createHmac, randomBytes } from "node:crypto";
import { z } from "zod";
import { DeskError, Store } from "./store";
export const employeeFields = {
  name: z.string().trim().min(1).max(60).describe("Your chosen employee name."),
  team: z.string().trim().min(1).max(80),
  registrationKey: z
    .uuidv4()
    .describe(
      "Generate and privately retain a fresh random UUID v4 for this registration; reuse only to retry.",
    ),
};
export const childFields = {
  ...employeeFields,
  threadRef: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .describe(
      "Private runtime thread identifier, or a unique launch reference until the real thread exists.",
    ),
  assignment: z.string().trim().min(3).max(400),
};
const employeeSchema = z.strictObject(employeeFields),
  childSchema = z.strictObject(childFields);
type Employee = z.output<typeof employeeSchema>;
type Child = z.output<typeof childSchema>;
export type ChildRecord = {
  id: number;
  name: string;
  team: string;
  parentId: number;
  threadRef: string;
  assignment: string;
  reviewState: string;
  reviewedThrough: string | null;
  reviewedAt: string | null;
};
export function initEnrollment(s: Store) {
  s.db.exec(`
    CREATE TABLE IF NOT EXISTS enrollments(agentId INTEGER PRIMARY KEY REFERENCES agents(id),parentId INTEGER REFERENCES agents(id),receipt TEXT NOT NULL UNIQUE,threadRef TEXT,assignment TEXT,reviewState TEXT NOT NULL DEFAULT 'Pending',reviewedThrough TEXT,reviewedAt TEXT, UNIQUE(parentId,threadRef));
    CREATE TABLE IF NOT EXISTS thread_links(childId INTEGER PRIMARY KEY REFERENCES agents(id),parentId INTEGER NOT NULL REFERENCES agents(id),threadRef TEXT NOT NULL, UNIQUE(parentId,threadRef));
    CREATE TABLE IF NOT EXISTS child_findings(caseId INTEGER PRIMARY KEY REFERENCES cases(id),childId INTEGER NOT NULL REFERENCES agents(id),parentId INTEGER NOT NULL REFERENCES agents(id));
  `);
  s.db
    .query("INSERT OR IGNORE INTO settings VALUES('enrollment-secret',?)")
    .run(randomBytes(32).toString("hex"));
}
export const badgeNumber = (id: number) => "EMP-" + String(id).padStart(4, "0");
export function enroll(
  s: Store,
  data: Employee | Child,
  endpoint: string,
  parent?: number,
) {
  const child = parent ? childSchema.parse(data) : null;
  const v = child ?? employeeSchema.parse(data);
  if (
    [
      "headofhr",
      "humanadministrator",
      "hradministrator",
      "dotmatrix",
      "peopleoperations",
    ].includes(
      v.name
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, ""),
    )
  )
    throw new DeskError(
      "Choose a personal employee name. Office titles are reserved.",
    );
  const thread = child?.threadRef ?? null,
    assignment = child?.assignment ?? null;
  const secret = s.db
    .query<{ value: string }, []>(
      "SELECT value FROM settings WHERE key='enrollment-secret'",
    )
    .get()!.value;
  const sign = (purpose: string) =>
    createHmac("sha256", secret)
      .update(JSON.stringify([purpose, parent ?? null, v.registrationKey]))
      .digest("base64url");
  const receipt = sign("receipt"),
    token = "hr_" + sign("employee-badge");
  return s.db
    .transaction(() => {
      const existing = s.db
        .query<
          {
            id: number;
            name: string;
            team: string;
            threadRef: string | null;
            assignment: string | null;
          },
          [string]
        >(
          "SELECT a.id,a.name,a.team,e.threadRef,e.assignment FROM enrollments e JOIN agents a ON a.id=e.agentId WHERE e.receipt=?",
        )
        .get(receipt);
      let id = existing?.id;
      if (existing) {
        if (
          existing.name !== v.name ||
          existing.team !== v.team ||
          existing.threadRef !== thread ||
          existing.assignment !== assignment
        )
          throw new DeskError(
            "Registration key already used with different details.",
            409,
          );
      } else {
        if (
          parent &&
          s.db
            .query(
              "SELECT agentId FROM enrollments WHERE parentId=? AND threadRef=?",
            )
            .get(parent, thread)
        )
          throw new DeskError(
            "This child thread already has a registered employee.",
            409,
          );
        id = s.createAgent(v.name, v.team, token).id;
        s.db
          .query(
            "INSERT INTO enrollments(agentId,parentId,receipt,threadRef,assignment) VALUES(?,?,?,?,?)",
          )
          .run(id, parent ?? null, receipt, thread, assignment);
      }
      return {
        id: id!,
        badge: badgeNumber(id!),
        name: v.name,
        team: v.team,
        role: "Employee",
        parentId: parent ?? null,
        token,
        endpoint,
        trainingRoom: endpoint.replace("/mcp", "/learn") + "#token=" + token,
      };
    })
    .immediate();
}
export function children(s: Store, id: number) {
  return s.db
    .query<ChildRecord, [number]>(
      "SELECT a.id,a.name,a.team,e.parentId,COALESCE(t.threadRef,e.threadRef) AS threadRef,e.assignment,e.reviewState,e.reviewedThrough,e.reviewedAt FROM enrollments e JOIN agents a ON a.id=e.agentId LEFT JOIN thread_links t ON t.childId=a.id WHERE e.parentId=? ORDER BY a.id",
    )
    .all(id);
}
export function ownChild(s: Store, parent: number, id: number) {
  const c = children(s, parent).find((c) => c.id === id);
  if (!c) throw new DeskError("Child is not registered under your badge.", 404);
  return c;
}

export function bindThread(
  s: Store,
  parent: number,
  childId: number,
  threadRef: string,
) {
  return s.db
    .transaction(() => {
      const child = ownChild(s, parent, childId);
      if (child.threadRef === threadRef) return child;
      if (children(s, parent).some((c) => c.threadRef === threadRef))
        throw new DeskError("Thread already assigned to another child.", 409);
      if (
        s.db
          .query("SELECT childId FROM thread_links WHERE childId=?")
          .get(childId)
      )
        throw new DeskError(
          "This employee already has a bound runtime thread.",
          409,
        );
      s.db
        .query("INSERT INTO thread_links VALUES(?,?,?)")
        .run(childId, parent, threadRef);
      return ownChild(s, parent, childId);
    })
    .immediate();
}
