import { reserveDemoSlot, withdrawDemoCase } from "./demo-withdrawals";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import catalog from "../artwork/exhibits/catalog.json";
import { caseSchema } from "./domain";
import type { Manual } from "./manual";
import type { Store } from "./store";
import { packetEvents, packetMeta, withPacket, type Trace } from "./trace";

const source = "Fictional office case file";

export function seedCatalogCases(manual: Manual) {
  const s = manual.store;
  s.db
    .transaction(() => {
      for (const { agent, requestKey, filing } of catalog) {
        if (!filing) continue;
        s.db
          .query(
            "INSERT OR IGNORE INTO agents(name,team,isDemo,created) VALUES(?,?,1,?)",
          )
          .run(agent, filing.team, new Date().toISOString());
        const person = s.db
          .query<{ id: number }, [string]>(
            "SELECT id FROM agents WHERE name=? AND isDemo=1",
          )
          .get(agent);
        if (!person) continue;
        const prior = s.db
          .query<
            { id: number; isDemo: number; description: string },
            [number, string]
          >(
            "SELECT id,isDemo,description FROM cases WHERE agentId=? AND requestKey=?",
          )
          .get(person.id, requestKey);
        const form = caseSchema.parse(filing);
        if (prior) {
          if (!prior.isDemo) continue;
          s.db
            .query(
              "UPDATE cases SET subject=?1, description=?2 WHERE id=?3 AND (subject!=?1 OR description!=?2)",
            )
            .run(form.subject, form.description, prior.id);
          if (filing.ruleId)
            s.db
              .query(
                "UPDATE violations SET evidence=?1 WHERE caseId=?2 AND relation='Self' AND ruleId=?3 AND evidence!=?1",
              )
              .run(form.description, prior.id, filing.ruleId);
          else if (prior.description !== form.description)
            s.db
              .query(
                "DELETE FROM violations WHERE caseId=? AND relation='Self' AND subjectAgent=? AND evidence=?",
              )
              .run(prior.id, agent, prior.description);
          if (filing.reply)
            s.db
              .query(
                "UPDATE entries SET body=?1 WHERE caseId=?2 AND role='HR' AND requestKey='demo-reply' AND body!=?1",
              )
              .run(filing.reply + "\n\nStatus: In review", prior.id);
          continue;
        }
        if (agent === "Google" && requestKey === "demo-bird-guide-caption")
          reserveDemoSlot(s, person.id, "demo-bakery-apostrophe");
        const ticket = filing.ruleId
          ? manual.report(person.id, form, requestKey, {
              ruleId: filing.ruleId,
              version: 1,
              relation: "Self",
              subjectAgent: agent,
              evidence: form.description,
            })
          : s.file(person.id, form, requestKey);
        s.db.query("UPDATE cases SET isDemo=1 WHERE id=?").run(ticket.id);
        if (filing.reply)
          s.update(ticket.id, "HR", filing.reply, "In review", "demo-reply");
      }
      withdrawDemoCase(s, "Google", "demo-bakery-apostrophe");
    })
    .immediate();
}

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
          prior?.source === source &&
          !!prior.exhibit &&
          (prior.exhibit.slug === record.slug ||
            prior.exhibit.slug === record.previousSlug ||
            (record.filing &&
              record.requestKey === "demo-" + prior.exhibit.slug));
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
