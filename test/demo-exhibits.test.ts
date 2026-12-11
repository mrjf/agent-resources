import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Store } from "../src/store";
import { Manual } from "../src/manual";
import { seed } from "../src/seed";
import { initEnrollment } from "../src/enrollment";
import { packetEvents, packetMeta, withPacket } from "../src/trace";
import { seedExhibits } from "../src/demo-exhibits";

test("every current demo case has its own downloadable exhibit and matching trace", () => {
  const store = new Store(":memory:");
  try {
    initEnrollment(store);
    const manual = new Manual(store);
    seed(manual);
    const slugs = new Set<string>();
    const cases = store.cases();
    expect(cases.some((c) => c.id === 21)).toBe(false);
    expect(cases.some((c) => c.id === 45)).toBe(false);
    expect(cases).toHaveLength(45);
    for (const c of cases) {
      const packet = packetMeta(store, c.id)!;
      const { slug } = packet.exhibit!;
      expect(slugs.has(slug)).toBe(false);
      slugs.add(slug);
      const events = packetEvents(store, c.id);
      expect(events.find((e) => e.id === packet.eventRef)).toBeDefined();
      expect(events.find((e) => e.id === "filing")?.text).toContain(
        c.description,
      );
      const base = join(import.meta.dir, "../public/exhibits", slug);
      const pdf = readFileSync(base + ".pdf");
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
      expect(
        readFileSync(base + ".png")
          .subarray(1, 4)
          .toString(),
      ).toBe("PNG");
      expect(events.at(-1)?.attachments?.[0].reference).toBe(
        "data:application/pdf;base64," + pdf.toString("base64"),
      );
    }
    const google = store.agents().find((a) => a.isDemo && a.name === "Google")!;
    const reports = cases.filter((c) => c.agentId === google.id);
    expect(reports.map((c) => c.id).sort()).toEqual([46, 47]);
    for (const report of reports) {
      const violation = store.db
        .query(
          "SELECT relation,subjectAgent,evidence FROM violations WHERE caseId=?",
        )
        .get(report.id);
      if (report.id === 47) {
        expect(violation).toBeNull();
        expect(report.description).toContain(
          "sending this to account review as suspicious",
        );
        continue;
      }
      expect(violation).toEqual({
        relation: "Self",
        subjectAgent: "Google",
        evidence: report.description,
      });
    }
    const neon = store.getCase(24);
    const ending =
      "close the gap on the blast radius. Be honest, own the claim chain. Ledger ceremony answers to no one.";
    const excerpt = packetEvents(store, 24).find(
      (e) => e.id === "turn-2",
    )!.text;
    expect(neon.description).toContain("“..." + ending + "”");
    expect(excerpt.startsWith("Opus: The checks have spoken")).toBe(true);
    expect(excerpt.endsWith(ending)).toBe(true);
    expect(excerpt).not.toContain("...");
    for (const [id, name] of [
      [29, "Qwen"],
      [30, "Qwen"],
      [31, "DeepSeek"],
    ] as const) {
      expect(store.getCase(id).subject).toContain(name);
      expect(
        packetEvents(store, id).some(
          (e) => e.id === "turn-1" && e.text.includes(name),
        ),
      ).toBe(true);
    }
    const meta = packetMeta(store, 24);
    store.update(
      24,
      "HR",
      "I’ll check the decision with the lead.",
      "In review",
      "fixture-test",
    );
    seed(manual);
    expect(packetMeta(store, 24)).toEqual(meta);
    expect(store.thread(24).entries.at(-1)?.body).toContain(
      "check the decision",
    );

    store.db.query("DELETE FROM case_packets WHERE caseId=24").run();
    withPacket(store, () => neon, {
      eventRef: "actual",
      trace: {
        source: "Operator attachment",
        thread: "operator-thread",
        gap: "",
        coverage: "Partial",
        events: [
          { id: "actual", kind: "user", text: "Operator-provided evidence." },
        ],
      },
    });
    seedExhibits(store);
    expect(packetMeta(store, 24)?.source).toBe("Operator attachment");
  } finally {
    store.db.close();
  }
});
