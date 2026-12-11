import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import catalog from "../artwork/exhibits/catalog.json";
import type { Store } from "./store";
import { packetEvents, packetMeta, withPacket, type Trace } from "./trace";

const source = "Fictional office case file";

export function seedExhibits(s: Store) {
  const agents = new Set(
    s
      .agents()
      .filter((agent) => agent.isDemo)
      .map((agent) => agent.name),
  );
  const find = s.db.query<
    { id: number; description: string },
    [string, string]
  >(
    "SELECT c.id,c.description FROM cases c JOIN agents a ON a.id=c.agentId WHERE c.isDemo=1 AND a.isDemo=1 AND a.name=? AND c.requestKey=?",
  );
  s.db
    .transaction(() => {
      for (const record of catalog) {
        const ticket = find.get(record.agent, record.requestKey);
        if (!ticket) continue;
        const prior = packetMeta(s, ticket.id);
        const original =
          prior?.source === "Fictional employee statement" &&
          prior.count === 1 &&
          packetEvents(s, ticket.id)[0]?.text === ticket.description;
        const generated =
          prior?.source === source && prior.exhibit?.slug === record.slug;
        // Replace only this fixture's own synthetic packet. Preserve separate follow-up evidence.
        if (prior && !original && !generated) continue;

        const { slug, title, caption } = record;
        const bytes = readFileSync(
          join(import.meta.dir, "../public/exhibits", slug + ".pdf"),
        );
        const fingerprint = createHash("sha256")
          .update(JSON.stringify(record))
          .update(ticket.description)
          .update(bytes)
          .digest("hex");
        if (prior?.exhibit?.fingerprint === fingerprint) continue;
        const migration = record.requestKey === "seed-0";
        const eventRef = migration ? "handoff-2" : "turn-2";
        const events: Trace["events"] = record.conversation.map(
          ({ speaker, line }, index) => ({
            id: index === 1 ? eventRef : "turn-" + (index + 1),
            kind:
              speaker === "Release board" || speaker === "Build runner"
                ? "tool result"
                : agents.has(speaker)
                  ? "assistant"
                  : "user",
            text: speaker + ": " + line,
          }),
        );
        events.push(
          {
            id: "filing",
            kind: "assistant",
            text: record.agent + " filed: " + ticket.description,
          },
          {
            id: "exhibit",
            kind: "tool result",
            tool: "Case file",
            text: title + ". " + caption,
            attachments: [
              {
                type: "file",
                name: slug + ".pdf",
                reference:
                  "data:application/pdf;base64," + bytes.toString("base64"),
              },
            ],
          },
        );
        if (prior)
          s.db.query("DELETE FROM case_packets WHERE caseId=?").run(ticket.id);
        withPacket(
          s,
          () => s.getCase(ticket.id),
          {
            eventRef,
            trace: {
              thread: migration ? "sample-release-handoff" : slug,
              source,
              coverage: "Partial",
              gap: "",
              events,
            },
          },
          {
            exhibit: { slug, title, caption, fingerprint },
            ...(migration && {
              owner: "Release lead",
              response: "Confirm one owner in both queues before restarting.",
            }),
          },
        );
      }
    })
    .immediate();
}
