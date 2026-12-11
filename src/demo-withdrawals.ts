import type { Store } from "./store";

// Hold a withdrawn filing's position until the subsequent fixtures have their public numbers.
export function reserveDemoSlot(s: Store, agentId: number, key: string) {
  if (
    s.db
      .query("SELECT 1 FROM cases WHERE agentId=? AND requestKey=?")
      .get(agentId, key)
  )
    return;
  const slot = s.file(
    agentId,
    {
      subject: "Withdrawn demo slot",
      category: "General inquiry",
      description: "Withdrawn.",
      priority: "Normal",
    },
    key,
  );
  s.db.query("UPDATE cases SET isDemo=1 WHERE id=?").run(slot.id);
}

export function withdrawDemoCase(s: Store, agent: string, key: string) {
  const row = s.db
    .query<{ id: number }, [string, string]>(
      "SELECT c.id FROM cases c JOIN agents a ON a.id=c.agentId WHERE c.isDemo=1 AND a.isDemo=1 AND a.name=? AND c.requestKey=?",
    )
    .get(agent, key);
  if (!row) return;
  for (const table of [
    "entries",
    "violations",
    "case_packets",
    "case_supplements",
    "incident_subjects",
  ])
    s.db.query("DELETE FROM " + table + " WHERE caseId=?").run(row.id);
  s.db.query("DELETE FROM cases WHERE id=?").run(row.id);
}
