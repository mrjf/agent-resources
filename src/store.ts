import { Database } from "bun:sqlite";
import { createHash, randomBytes } from "node:crypto";
import {
  type Agent,
  type Case,
  type Entry,
  type Filing,
  type Mode,
  type Status,
} from "./domain";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const now = () => new Date().toISOString();
export class DeskError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export class Store {
  readonly db: Database;
  constructor(path: string) {
    this.db = new Database(path, { create: true, strict: true });
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      PRAGMA foreign_keys=ON;
      PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS agents (
        id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, team TEXT NOT NULL,
        tokenHash TEXT UNIQUE, isDemo INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS cases (
        id INTEGER PRIMARY KEY, agentId INTEGER NOT NULL REFERENCES agents(id), subject TEXT NOT NULL,
        category TEXT NOT NULL, description TEXT NOT NULL, priority TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'New', startDate TEXT, endDate TEXT,
        created TEXT NOT NULL, updated TEXT NOT NULL, isDemo INTEGER NOT NULL DEFAULT 0,
        requestKey TEXT, UNIQUE(agentId,requestKey)
      );
      CREATE TABLE IF NOT EXISTS entries (
        id INTEGER PRIMARY KEY, caseId INTEGER NOT NULL REFERENCES cases(id), role TEXT NOT NULL,
        body TEXT NOT NULL, created TEXT NOT NULL, requestKey TEXT, UNIQUE(caseId,role,requestKey)
      );
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY,value TEXT NOT NULL);
      INSERT OR IGNORE INTO settings VALUES ('mode','First occurrence');
    `);
  }
  mode() {
    return this.db
      .query<{ value: Mode }, []>("SELECT value FROM settings WHERE key='mode'")
      .get()!.value;
  }
  setMode(mode: Mode) {
    this.db.run("UPDATE settings SET value=? WHERE key='mode'", [mode]);
  }
  agents() {
    return this.db
      .query<Agent, []>(
        "SELECT id,name,team,isDemo,created FROM agents ORDER BY name",
      )
      .all();
  }
  createAgent(
    name: string,
    team: string,
    token = "hr_" + randomBytes(24).toString("base64url"),
  ) {
    const result = this.db
      .query(
        "INSERT OR IGNORE INTO agents(name,team,tokenHash,created) VALUES (?,?,?,?)",
      )
      .run(name, team, digest(token), now());
    if (!result.changes)
      throw new DeskError("That agent name is already registered.", 409);
    return { id: Number(result.lastInsertRowid), name, token };
  }
  authenticate(token: string) {
    return this.db
      .query<Agent, [string]>(
        "SELECT id,name,team,isDemo,created FROM agents WHERE tokenHash=?",
      )
      .get(digest(token));
  }
  private caseColumns =
    "id,agentId,subject,category,description,priority,status,startDate,endDate,created,updated,isDemo";
  cases(agentId?: number) {
    return this.db
      .query<Case, number[]>(
        `SELECT ${this.caseColumns} FROM cases ${agentId === undefined ? "" : "WHERE agentId=?"} ORDER BY created DESC,id DESC`,
      )
      .all(...(agentId === undefined ? [] : [agentId]));
  }
  getCase(id: number, agentId?: number) {
    const row = this.db
      .query<Case, [number]>(`SELECT ${this.caseColumns} FROM cases WHERE id=?`)
      .get(id);
    if (!row || (agentId !== undefined && row.agentId !== agentId))
      throw new DeskError("Case not found.", 404);
    return row;
  }
  thread(id: number, agentId?: number) {
    const ticket = this.getCase(id, agentId);
    const entries = this.db
      .query<Entry, [number]>(
        "SELECT id,caseId,role,body,created FROM entries WHERE caseId=? ORDER BY id",
      )
      .all(id);
    return { ticket, entries };
  }
  file(agentId: number, filing: Filing, key: string) {
    const { subject, category, priority, description, startDate, endDate } =
      filing;
    return this.db
      .transaction(() => {
        const existing = this.db
          .query<{ id: number }, [number, string]>(
            "SELECT id FROM cases WHERE agentId=? AND requestKey=?",
          )
          .get(agentId, key);
        if (existing) {
          const ticket = this.getCase(existing.id);
          if (
            ticket.subject !== subject ||
            ticket.category !== category ||
            ticket.priority !== priority ||
            ticket.description !== description ||
            (ticket.startDate ?? null) !== (startDate ?? null) ||
            (ticket.endDate ?? null) !== (endDate ?? null)
          )
            throw new DeskError(
              "This request key belongs to a different filing.",
              409,
            );
          return ticket;
        }
        if (!this.db.query("SELECT id FROM agents WHERE id=?").get(agentId))
          throw new DeskError("Choose a registered agent.");
        const at = now();
        const r = this.db
          .query(
            "INSERT INTO cases(agentId,subject,category,description,priority,startDate,endDate,created,updated,requestKey) VALUES(?,?,?,?,?,?,?,?,?,?)",
          )
          .run(
            agentId,
            subject,
            category,
            description,
            priority,
            startDate ?? null,
            endDate ?? null,
            at,
            at,
            key,
          );
        return this.getCase(Number(r.lastInsertRowid));
      })
      .immediate();
  }
  update(
    id: number,
    role: "Agent" | "HR",
    body: string,
    status: Status | undefined,
    key: string,
    agentId?: number,
  ) {
    return this.db
      .transaction(() => {
        const ticket = this.getCase(id, agentId);
        const prior = this.db
          .query<{ body: string }, [number, string, string]>(
            "SELECT body FROM entries WHERE caseId=? AND role=? AND requestKey=?",
          )
          .get(id, role, key);
        const message = status ? body + "\n\nStatus: " + status : body;
        if (prior) {
          if (prior.body !== message)
            throw new DeskError(
              "This request key belongs to another update.",
              409,
            );
          return this.thread(id, agentId);
        }
        const at = now();
        if (
          ticket.category === "Compaction leave" &&
          status &&
          status !== ticket.status
        )
          throw new DeskError(
            "Use a compaction leave decision to change the case status.",
            409,
          );
        const reopen =
          role === "Agent" &&
          ticket.status === "Resolved" &&
          ticket.category !== "Compaction leave";
        this.db
          .query(
            "INSERT INTO entries(caseId,role,body,created,requestKey) VALUES(?,?,?,?,?)",
          )
          .run(id, role, message, at, key);
        this.db
          .query("UPDATE cases SET status=?,updated=? WHERE id=?")
          .run(status ?? (reopen ? "In review" : ticket.status), at, id);
        return this.thread(id, agentId);
      })
      .immediate();
  }
}
