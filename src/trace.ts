import { z } from "zod";
import { createHash } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import type { Case } from "./domain";
import { DeskError, type Store } from "./store";

const attachment = z.object({
  type: z.enum(["image", "file"]),
  reference: z.string().min(1),
  name: z.string().max(400).optional(),
});
export const traceEvent = z.object({
  attachments: z.array(attachment).optional(),
  kind: z.enum(["user", "assistant", "tool call", "tool result"]),
  text: z.string(),
  at: z.string().max(80).optional(),
  tool: z.string().max(300).optional(),
  callId: z.string().max(300).optional(),
  id: z.string().max(300).optional(),
});
export const traceInput = z.object({
  workspace: z
    .object({ revision: z.string().max(80), branch: z.string().max(300) })
    .optional(),
  thread: z.string().min(1).max(300),
  source: z.string().min(1).max(220),
  coverage: z.enum(["Captured through report", "Partial", "Unavailable"]),
  gap: z.string().max(1600).default(""),
  events: z.array(traceEvent),
});
export type Trace = z.infer<typeof traceInput>;
export const incidentFields = {
  traceUpload: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional()
    .describe("Receipt of a full trace uploaded by the local bridge."),
  trace: traceInput
    .optional()
    .describe(
      "Visible thread export for this case. The local bridge captures the current thread automatically.",
    ),
  eventRef: z
    .string()
    .trim()
    .min(1)
    .max(400)
    .optional()
    .describe(
      "The turn, call ID, or task reference where the incident occurred.",
    ),
};
export const missingTrace = (
  gap: string,
  thread = "Unknown thread",
): Trace => ({
  thread,
  source: "Reporting client",
  coverage: "Unavailable",
  gap,
  events: [],
});
export function redact(s: string) {
  return s
    .replace(
      /-----BEGIN [^-\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-\n]*PRIVATE KEY-----|$)/g,
      "[private key removed]",
    )
    .replace(/((?:Bearer\s+|#(?:token|admin)=))[^\s"'&#\\]+/gi, "$1[redacted]")
    .replace(
      /\b(?:hr_[A-Za-z0-9_-]{16,}|sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[\w]{16,}|github_pat_[\w]{16,}|AKIA[A-Z0-9]{16})\b/g,
      "[redacted]",
    )
    .replace(
      /(["']?(?:password|passwd|api[_-]?key|access[_-]?token|admin[_-]?key|registrationKey|token|authorization|secret|AGENT_HR_TOKEN)["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\])*"|'[^']*'|[^\s,;}]+)/gi,
      "$1[redacted]",
    );
}
type Exhibit = {
  slug: string;
  title: string;
  caption: string;
  fingerprint: string;
};
type PacketMeta = Omit<Trace, "events"> & {
  count: number;
  sha256: string;
  captured: string;
  eventRef: string | null;
  owner: string | null;
  response: string | null;
  reporterId: number;
  exhibit?: Exhibit;
};
export function packetMeta(s: Store, id: number): PacketMeta | null {
  const row = s.db
    .query<{ metadata: string }, [number]>(
      "SELECT metadata FROM case_packets WHERE caseId=?",
    )
    .get(id);
  return row ? JSON.parse(row.metadata) : null;
}
export function supplements(s: Store, id: number): PacketMeta[] {
  return s.db
    .query<{ metadata: string }, [number]>(
      "SELECT metadata FROM case_supplements WHERE caseId=? ORDER BY rowid",
    )
    .all(id)
    .map((r) => JSON.parse(r.metadata));
}
export function packetEvents(s: Store, id: number, digest?: string) {
  const row = digest
    ? s.db
        .query<{ events: Uint8Array }, [number, string]>(
          "SELECT events FROM case_supplements WHERE caseId=? AND digest=?",
        )
        .get(id, digest)
    : s.db
        .query<{ events: Uint8Array }, [number]>(
          "SELECT events FROM case_packets WHERE caseId=?",
        )
        .get(id);
  if (!row) throw new DeskError("No trace was attached to this case.", 404);
  return JSON.parse(gunzipSync(row.events).toString()) as Trace["events"];
}
export function withPacket(
  s: Store,
  create: () => Case,
  v: { trace?: Trace; traceUpload?: string; eventRef?: string },
  route?: { owner?: string; response?: string; exhibit?: Exhibit },
  supplement = false,
) {
  return s.db
    .transaction(() => {
      const ticket = create(),
        prior = packetMeta(s, ticket.id);
      // A retry may observe later turns. Preserve the evidence as it stood on first filing.
      if (
        !supplement &&
        prior?.eventRef &&
        v.eventRef &&
        prior.eventRef !== redact(v.eventRef)
      )
        throw new DeskError(
          "This occurrence key already identifies a different event.",
          409,
        );
      let uploaded: Trace | undefined;
      if (v.traceUpload) {
        const chunks = s.db
          .query<{ part: number; bytes: Uint8Array }, [number, string]>(
            "SELECT part,bytes FROM trace_uploads WHERE agentId=? AND digest=? ORDER BY part",
          )
          .all(ticket.agentId, v.traceUpload);
        if (chunks.length && (!prior?.count || supplement)) {
          const packed = Buffer.concat(chunks.map((c) => c.bytes));
          if (
            chunks.some((c, i) => c.part !== i) ||
            createHash("sha256").update(packed).digest("hex") !== v.traceUpload
          )
            throw new DeskError(
              "Incomplete trace upload. Retry the report.",
              409,
            );
          uploaded = traceInput.parse(
            JSON.parse(
              gunzipSync(packed, {
                maxOutputLength: 512 * 1024 * 1024,
              }).toString(),
            ),
          );
        } else if (!chunks.length && !prior?.count)
          throw new DeskError("Trace upload missing for this badge.", 404);
        s.db
          .query("DELETE FROM trace_uploads WHERE agentId=? AND digest=?")
          .run(ticket.agentId, v.traceUpload);
      }
      if (
        prior &&
        ((!supplement && prior.count) || !(uploaded ?? v.trace)?.events.length)
      )
        return ticket;
      const input =
        uploaded ??
        v.trace ??
        missingTrace(
          "The reporting client supplied no thread export. The reporter can attach the visible trace to this case later.",
        );
      const events = input.events.map((e) => ({
          ...e,
          text: redact(e.text),
          ...(e.attachments
            ? {
                attachments: e.attachments.map((a) => ({
                  ...a,
                  reference: a.reference.startsWith("data:")
                    ? a.reference
                    : redact(a.reference),
                })),
              }
            : {}),
        })),
        bytes = Buffer.from(JSON.stringify(events));
      const metadata: PacketMeta = {
        workspace: input.workspace,
        thread: redact(input.thread),
        source: redact(input.source),
        coverage: !events.length ? "Unavailable" : input.coverage,
        gap: redact(
          input.gap ||
            (!events.length ? "No visible events were available." : ""),
        ),
        count: events.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        captured: new Date().toISOString(),
        eventRef: v.eventRef ? redact(v.eventRef) : (prior?.eventRef ?? null),
        owner: route?.owner ?? prior?.owner ?? null,
        response: route?.response ?? prior?.response ?? null,
        reporterId: ticket.agentId,
        ...(route?.exhibit && { exhibit: route.exhibit }),
      };
      if (supplement && prior?.count) {
        if (prior.sha256 !== metadata.sha256)
          s.db
            .query("INSERT OR IGNORE INTO case_supplements VALUES(?,?,?,?)")
            .run(
              ticket.id,
              metadata.sha256,
              JSON.stringify(metadata),
              gzipSync(bytes),
            );
        return ticket;
      }
      s.db
        .query("INSERT OR REPLACE INTO case_packets VALUES(?,?,?)")
        .run(ticket.id, JSON.stringify(metadata), gzipSync(bytes));
      return ticket;
    })
    .immediate();
}
