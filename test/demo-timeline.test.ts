import { expect, test } from "bun:test";
import { initEnrollment } from "../src/enrollment";
import { Manual } from "../src/manual";
import { seed } from "../src/seed";
import { Store } from "../src/store";

test("sample filings interleave departures with ongoing work and keep real follow-ups at their actual times", () => {
  const store = new Store(":memory:");
  try {
    initEnrollment(store);
    const manual = new Manual(store);
    seed(manual);
    const cases = store.cases();
    const day = 86_400_000;
    expect(new Set(cases.slice(0, 6).map((c) => c.category)).size).toBe(6);
    expect(
      Date.parse(cases[0].created) - Date.parse(cases.at(-1)!.created),
    ).toBeGreaterThan(42 * day);
    const departures = cases.filter((c) => c.category === "Offboarding");
    expect(departures.length).toBe(4);
    for (let i = 1; i < departures.length; i++) {
      expect(
        Date.parse(departures[i - 1].created) -
          Date.parse(departures[i].created),
      ).toBeGreaterThan(7 * day);
    }
    expect(
      store.getCase(26).created < store.getCase(27).created &&
        store.getCase(27).created < store.getCase(28).created,
    ).toBe(true);
    for (const c of cases) {
      const entries = store.thread(c.id).entries;
      expect(c.updated).toBe(entries.at(-1)?.created ?? c.created);
      for (const entry of entries) expect(entry.created > c.created).toBe(true);
    }

    // Simulate an existing demo office with the old same-day filings and an operator's reply.
    const ticket = departures[0];
    const { entries } = store.update(
      ticket.id,
      "HR",
      "I have the signed copy.",
      "In review",
      "operator-check",
    );
    const actualReply = entries.at(-1)!;
    store.db
      .query("UPDATE cases SET created=? WHERE id=?")
      .run(actualReply.created, ticket.id);
    const live = store.file(
      ticket.agentId,
      {
        subject: "Separate request",
        description: "Checking a shift",
        category: "Workload",
        priority: "Normal",
      },
      "operator-request",
    );
    seed(manual);
    expect(store.getCase(ticket.id).created).toBe(ticket.created);
    expect(store.getCase(ticket.id).updated).toBe(actualReply.created);
    expect(store.thread(ticket.id).entries.at(-1)).toEqual(actualReply);
    expect(store.getCase(live.id)).toEqual(live);
  } finally {
    store.db.close();
  }
});
