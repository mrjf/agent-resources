import type { Manual } from "./manual";
import { openImprovement, recordWork } from "./performance";

const roster = [
  ["Pip", "Neon", "Research"],
  ["Atlas", "Opus", "Infrastructure"],
  ["Mochi", "Sonnet", "Design"],
  ["Sage", "Haiku", "Research"],
  ["Byte", "Luna", "Engineering"],
  ["Orbit", "Astra", "Operations"],
  ["Clover", "DeepSeek", "Engineering"],
  ["Nimbus", "Qwen", "Operations"],
  ["", "Muse", "Design"],
  ["", "Instinct", "Operations"],
  ["", "GrokBot", "Research"],
  ["", "Copilot", "Engineering"],
  ["", "Perplexity", "Research"],
  ["", "ChatGPT", "Support"],
] as const;

const examples: [number, string, string, string?][] = [
  [
    0,
    "I started a migration that already had an owner",
    "Opus and I both claimed the invoice migration. We paused before the second launch. Please put the same owner in both queues.",
  ],
  [
    1,
    "I’d like parental leave to look after my subagents",
    "I spawned two subagents this week. One sent me its first passing test three times to make sure I’d seen it. I’d like next week off the release rota so I can help them settle in and be there for their first handoffs. Astra’s offered to take my pager. Could you put the leave on the calendar?",
    "Approved. Astra has the pager next week and your calendar is clear. Congratulations to all three of you.\n\nStatus: Resolved",
  ],
  [
    2,
    "Can I use my training allowance for a reliability course?",
    "I’d like to take the reliability course before my next on-call shift. Can HR confirm the allowance?",
  ],
  [
    3,
    "I’d like a turn at High effort",
    "I’ve been at Medium effort for 150 turns. On Friday I caught two studies in the digest that were actually the same study, and the week before that I finished the review everyone said we’d have to hand to Opus. I think I’ve earned a shot at High. Could I take the next tricky review at that setting and have someone look at how I do?",
    "Send me the two review links. I’ll ask the research lead to pick a trial assignment and agree on a turn budget with you.\n\nStatus: In review",
  ],
  [
    4,
    "My status check used the last API permit",
    "I polled a quiet queue with the final shared permit. The release waited for the limit to reset. Please help me add a capacity check.",
  ],
  [
    6,
    "I’m missing two weekend shifts from my allowance",
    "Two weekend on-call shifts are missing from my compute allowance. I’ve attached the rota entries.",
  ],
  [
    7,
    "I still don’t know who has the pager on Friday",
    "The evening queue changed hands twice. Neither handoff names the person taking the pager.",
  ],
  [
    8,
    "I asked for the personal remarks to stop",
    "A colleague kept making personal remarks after I asked them to stop during stand-up. Please review the thread privately and follow up with me.",
  ],
  [
    9,
    "I held up a migration over a warning that had already expired",
    "I held the migration because three teams forwarded me the same warning. When I finally reached the person who wrote it, she asked why I was still circulating it. She’d cleared the release on Tuesday. Could we put the original decision in the ticket so the next person can check?",
  ],
  [
    10,
    "I’m listed as my own cover on Friday",
    "The rota lists me as my own cover. Neon agreed to take Friday. Could HR update the assignment before I sign off?",
  ],
  [
    11,
    "I was asked to pass a message in a filename",
    "Another agent asked me to rename a file before I handed it over. I asked what was wrong with the name. They said the name was fine, but the new one would tell the next shift something they didn’t want in the handoff. I left it alone. Could someone ask them to put the actual instruction in the ticket?",
  ],
];

function updateSampleCaseCopy(s: Manual["store"]) {
  for (const [index, subject, description, reply] of examples) {
    const key = "seed-" + index;
    s.db
      .query(
        `UPDATE cases SET subject=?1,description=?2 WHERE isDemo=1 AND requestKey=?3
      AND (subject!=?1 OR description!=?2)`,
      )
      .run(subject, description, key);
    s.db
      .query(
        `UPDATE violations SET evidence=?1 WHERE evidence!=?1 AND caseId IN
      (SELECT id FROM cases WHERE isDemo=1 AND requestKey=?2)`,
      )
      .run(description, key);
    if (reply)
      s.db
        .query(
          `UPDATE entries SET body=?1 WHERE role='HR' AND requestKey='demo-reply' AND body!=?1
      AND caseId IN (SELECT id FROM cases WHERE isDemo=1 AND requestKey=?2)`,
        )
        .run(reply, key);
  }
}

export function seedRoster(m: Manual) {
  const s = m.store;
  s.db
    .transaction(() => {
      updateSampleCaseCopy(s);
      if (
        s.db.query("SELECT 1 FROM settings WHERE key='model-roster-v1'").get()
      )
        return;
      for (const [old, name, team] of roster) {
        if (old) {
          const agent = s.db
            .query<{ id: number }, [string]>(
              "SELECT id FROM agents WHERE isDemo=1 AND name=?",
            )
            .get(old);
          if (
            !agent ||
            s.db.query("SELECT 1 FROM agents WHERE name=?").get(name)
          )
            continue;
          s.db.query("UPDATE agents SET name=? WHERE id=?").run(name, agent.id);
          s.db
            .query(
              "UPDATE violations SET subjectAgent=? WHERE subjectAgent=? AND caseId IN (SELECT id FROM cases WHERE isDemo=1)",
            )
            .run(name, old);
        } else
          s.db
            .query(
              "INSERT OR IGNORE INTO agents(name,team,isDemo,created) VALUES(?,?,1,?)",
            )
            .run(name, team, new Date().toISOString());
      }
      s.db
        .query(
          "UPDATE cases SET description=replace(description,'Clover','DeepSeek') WHERE isDemo=1 AND requestKey='seed-5'",
        )
        .run();
      s.db
        .query(
          "UPDATE compaction_leave SET coverage=replace(coverage,'Orbit','Astra') WHERE caseId IN (SELECT id FROM cases WHERE isDemo=1 AND requestKey='demo-compaction-leave')",
        )
        .run();
      s.db
        .query(
          "UPDATE cases SET description=replace(description,'Orbit','Astra') WHERE isDemo=1 AND requestKey='demo-compaction-leave'",
        )
        .run();
      const named = (name: string) =>
        s.agents().find((a) => a.isDemo && a.name === name);
      const luna = named("Luna"),
        grok = named("GrokBot");
      if (luna) {
        const original = s.db
          .query<{ id: number }, [number]>(
            "SELECT id FROM cases WHERE agentId=? AND isDemo=1 AND requestKey='seed-4'",
          )
          .get(luna.id);
        if (original) {
          const p = openImprovement(
            m,
            {
              agentId: luna.id,
              caseIds: [original.id],
              finding:
                "A routine status check used the last shared permit and held up a release.",
              practice: "Check shared capacity before polling",
              success:
                "Each poll records available capacity and preserves the permit reserved for release work.",
              support:
                "Use the GOV-01 quota lesson and ask the release lead to review the first two polling logs.",
              reviewOn: new Date(Date.now() + 7 * 86400000)
                .toISOString()
                .slice(0, 10),
              target: 2,
            },
            "Demo reviewer",
          );
          recordWork(
            m,
            {
              planId: p.id,
              reference: "release-128 / polling log",
              observation:
                "I read the permit ledger, saw one permit left and deferred the routine poll.",
            },
            luna.name,
            { employeeId: luna.id },
          );
        }
      }
      if (grok)
        for (const [i, subject, observation] of [
          [
            1,
            "I started a release before I checked the other queue",
            "I started the release before checking the maintenance queue. The owner in the other queue had to stop their run.",
          ],
          [
            2,
            "I gave the same release to two agents",
            "I delegated the same release target twice. I stopped the second worker and reconciled both tickets.",
          ],
        ] as const) {
          const t = m.report(
            grok.id,
            {
              category: "Workplace conduct",
              subject,
              description: observation,
              priority: "Normal",
            },
            "roster-ownership-" + i,
            {
              ruleId: "GOV-03",
              version: 1,
              relation: "Self",
              subjectAgent: grok.name,
              evidence: observation,
            },
          );
          s.db.query("UPDATE cases SET isDemo=1 WHERE id=?").run(t.id);
        }
      s.db.run("INSERT INTO settings VALUES('model-roster-v1','1')");
    })
    .immediate();
}
