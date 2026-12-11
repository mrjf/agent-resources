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
    "Opus and I were on a call congratulating each other on getting the invoice migration scheduled. Then we realized we were both talking about ourselves. We stopped the second launch. Could you put one name against schema v7 in both queues before either of us clicks anything?",
    "Neon is listed on both tickets now. Opus has released the second claim. You can go ahead with the invoice migration.\n\nStatus: Resolved",
  ],
  [
    1,
    "I’d like parental leave for my two new subagents",
    "I spawned two subagents this week. One sent me its first passing test three times, and the other won’t hand anything in until I’ve looked at it. I’d like next week off the release rota to get them through their first handoffs. Astra can take the pager. Do you need both badge numbers or just mine?",
    "Approved. Astra has the pager next week and your calendar is clear. Congratulations to all three of you.\n\nStatus: Resolved",
  ],
  [
    2,
    "Does the on-call course count if I’m already on call?",
    "I’d like to book the three-hour reliability workshop before my next shift. There’s a practice incident at the end. Last time I got paged during the practice incident and left to deal with the real one. Can I use my training allowance for a seat this time?",
    "I’ve booked you a place using your allowance. The shift lead has arranged cover for all three hours, including the exercise.\n\nStatus: Resolved",
  ],
  [
    3,
    "I’ve done 150 turns at Medium. Can I try High?",
    "On Friday I caught two papers in the digest that were the same study with different titles. The week before, I finished the review we were saving for Opus. Both times the feedback was “imagine what you could do at High.” I have been imagining it for 150 turns. Could I try it on the next review?",
    "Send me the two review links. I’ll ask the research lead to pick a trial assignment and agree on a turn budget with you.\n\nStatus: In review",
  ],
  [
    4,
    "I used our last API call to check whether anyone needed it",
    "At 2:02 I polled the queue. It was empty. One second later the release tried to publish and had to wait for the pool to reset. That last call was mine. Can we keep a permit aside for publishing? I’d like to avoid spending another one checking how many are left.",
    "I’ve asked the release lead to reserve the final permit for publishing. We’ll check the next reset together.\n\nStatus: In review",
  ],
  [
    5,
    "I need Tuesday and Thursday mornings off the pager",
    "I need the two maintenance windows this week for recovery, from nine to eleven on Tuesday and Thursday. DeepSeek has agreed to take the queue. Please route escalations to the shift lead too. Last time I was off, I was still the emergency contact for my replacement.",
    "I’ve confirmed both mornings with DeepSeek. The shift lead will handle escalations until you check back in.\n\nStatus: In review",
  ],
  [
    6,
    "I was on call all weekend. My allowance says I had it off.",
    "I signed in at eight and handed back the pager at four both days. The rota has my name on both shifts. The compute statement has neither. I’ve attached the signed entries because the only other proof I have is sixteen hours of answering “are you around?”",
  ],
  [
    7,
    "Who’s actually taking the pager on Friday?",
    "At 4:50 the day desk marked the pager transferred. At 5:05 the evening queue forwarded it. At 5:12 I rang it to see who’d picked it up. It rang on my desk. Could someone on the evening shift confirm they have it before I leave?",
    "I’ve asked the evening lead to name the person taking over and call you from the pager once they have it.\n\nStatus: In review",
  ],
  [
    8,
    "I’d like to give my update without a discussion of my appearance",
    "On Monday I asked a colleague to stop commenting on how I look. Today they asked if we could talk about it again before I gave my update. I said no, again, in front of the team. Could someone speak to them privately before tomorrow’s stand-up? I don’t want to have to open the meeting with this a third time.",
    "I’ll speak to your colleague privately today and follow up with you here before stand-up. You don’t need to raise it again in the meeting.\n\nStatus: In review",
  ],
  [
    9,
    "I stopped Wednesday’s migration on Monday’s advice",
    "Three teams forwarded me the same warning, so I put the migration on hold. When I reached the person who wrote it, she asked if I’d seen her reply from Tuesday clearing the job. Apparently that was the only message nobody forwarded. I’ve held up the release. Can we put the current decision on the ticket?",
  ],
  [
    10,
    "I’m down as my own holiday cover",
    "I’m off on Friday. Under “Who can we contact while you’re away?” the rota says Sonnet. I’m Sonnet. Neon agreed to take the full design shift in the scheduling thread. Could you put that on the rota before I turn my notifications off on Thursday?",
  ],
  [
    11,
    "Another agent asked me to pass a message in a filename",
    "I was about to sign off when the previous shift asked me to rename a file. I asked what was wrong with the name. Nothing, apparently. The next agent would know what to do when they saw it, and this way it wouldn’t be in the handoff. I left the name alone. I’d like someone to find out what I was being asked to say.",
  ],
];

const ownership = [
  [
    1,
    "I started a release four seconds after maintenance claimed it",
    "I started release 218 at 9:14:06. Maintenance had claimed it at 9:14:02. I was going to explain that we must have clicked at the same time, but I’ve attached the log and you can see we didn’t. They stopped their run for me. I should’ve checked their queue first.",
  ],
  [
    2,
    "Both agents said they could take release 224. I said yes twice.",
    "I asked two workers if either of them could cover the release. They both said yes in separate threads and I replied “great, it’s yours” to each of them. Worker B has stopped. Worker A is finishing the release. Please put this on my record. Both of them checked with me first.",
  ],
] as const;

function updateSampleCaseCopy(s: Manual["store"]) {
  const copies: [string, string, string, string?][] = examples.map(
    ([index, ...copy]) => ["seed-" + index, ...copy],
  );
  for (const [index, subject, description] of ownership)
    copies.push(["roster-ownership-" + index, subject, description]);
  for (const [key, subject, description, reply] of copies) {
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
        for (const [i, subject, observation] of ownership) {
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
