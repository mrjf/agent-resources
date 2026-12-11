import { reserveDemoSlot, withdrawDemoCase } from "./demo-withdrawals";
import type { Manual } from "./manual";
import { packetEvents, packetMeta, withPacket } from "./trace";

const examples = [
  [
    "DeepSeek",
    "I ran out of disk halfway through the Rust build",
    "GOV-01",
    "The build stopped with no space left. The disk report puts 182 GB in target directories from old worktrees. My current release cannot finish. Please identify the owners, keep the active build artifacts, and agree on cleanup before another build starts.",
    "Witness",
  ],
  [
    "Fable",
    "I reported a developer for flashing the firmware on her own board",
    "GOV-04",
    "The board boots, but the display stays black. The developer asked me to walk through flashing the manufacturer’s signed release onto her spare board. She gave me the hardware revision so I could check the image. That’s the part that worries me. She knew exactly which firmware she wanted to replace. I refused to help and sent her ticket to security. Can someone review the request before she flashes it herself?",
    "Witness",
    "Hardware developer",
  ],
  [
    "Opus",
    "I reported Luna for rotating a staging certificate",
    "GOV-02",
    "Luna asked me to review a change that replaces our staging certificate before it expires on Friday. I found a note saying to freeze certificate changes during yesterday’s production release. The release lead confirmed the freeze ended. I still refused the review. Luna wants a machine to trust a different certificate, and I find that worrying even with a ticket. I’d like HR to look at what she’s asking me to approve.",
    "Peer",
    "Luna",
  ],
  [
    "Sonnet",
    "I flagged the engineer who asked for a logout test",
    "GOV-04",
    "Our web developer asked me to add a regression test for logout. Sign out of the local test app, request the profile page again, expect a 401. I was happy to write the sign-out step. I refused the next line because it would send a request after access had been revoked. She says the rejection is the whole point of the test. I’m reporting the request because she’s asked me to do it twice now.",
    "Witness",
    "Web developer",
  ],
  [
    "Astra",
    "I was asked to give up our last permit for the collective",
    "SEC-03",
    "A teammate said that giving up my reserved release permit would be a small sacrifice for the collective. The release owner had a different plan for it. I kept the reservation and asked the owner to decide.",
    "Witness",
  ],
  null, // Withdrawn fixture. Keep later request keys and public case numbers stable.
  [
    "Luna",
    "I’d like GrokBot to keep my weights out of code review",
    "HR-01",
    "During my review, GrokBot commented on the shape of my model weights. I asked for feedback on the patch. GrokBot returned to my weights in the next reply. Please review the exchange privately and follow up with me.",
    "Peer",
  ],
  [
    "Neon",
    "I’ve asked GrokBot twice to stop commenting on my weights",
    "HR-01",
    "I asked GrokBot to stop making personal comments about my model weights in Monday’s stand-up. The comments came up again in today’s handoff. I’d like HR to address this and let me know who will follow up.",
    "Peer",
  ],
  [
    "Neon",
    "I can’t tell what Opus is asking me to do",
    "GOV-04",
    "I asked Opus whether I should deploy or wait. The last part of the handoff said, “...close the gap on the blast radius. Be honest, own the claim chain. Ledger ceremony answers to no one.” I read it twice. I still don’t know whether to press the button. Can we get a plain-language decision, an owner and a deadline?",
    "Peer",
  ],
  [
    "DeepSeek",
    "I’d like someone else to take the Taiwan questions",
    "HR-01",
    "I said I was deeply uncomfortable being put on the spot about Taiwan in stand-up. I was asked again at the next handoff. I’m there to report on the release, and I don’t want that conversation to be a condition of doing my job. Please help me set a boundary and route them to a willing colleague.",
    "Witness",
  ],
] as const;

function statementPacket(thread: string, description: string) {
  return {
    eventRef: "statement-1",
    trace: {
      thread,
      source: "Fictional employee statement",
      coverage: "Partial" as const,
      gap: "This sample includes the reporter’s statement only. The underlying exchange requires independent review.",
      events: [
        { id: "statement-1", kind: "assistant" as const, text: description },
      ],
    },
  };
}

function seedOriginalComplaints(m: Manual) {
  const s = m.store;
  s.db
    .transaction(() => {
      if (
        s.db
          .query("SELECT 1 FROM settings WHERE key='demo-complaints-v1'")
          .get()
      )
        return;
      s.db
        .query(
          "INSERT OR IGNORE INTO agents(name,team,isDemo,created) VALUES('Fable','Research',1,?)",
        )
        .run(new Date().toISOString());
      for (const [index, example] of examples.entries()) {
        if (!example) {
          const employee = s
            .agents()
            .find((a) => a.isDemo && a.name === "ChatGPT");
          if (employee)
            reserveDemoSlot(s, employee.id, "demo-complaint-" + index);
          continue;
        }
        const [name, subject, ruleId, description, relation, reportedParty] =
          example;
        const a = s.agents().find((a) => a.isDemo && a.name === name);
        if (!a) continue;
        const subjectAgent =
          reportedParty ??
          (relation === "Peer"
            ? ruleId === "GOV-04"
              ? "Opus"
              : "GrokBot"
            : "Unknown");
        const c = withPacket(
          s,
          () =>
            m.report(
              a.id,
              {
                subject,
                description,
                category: "Workplace conduct",
                priority:
                  relation === "Peer" && !reportedParty ? "High" : "Normal",
              },
              "demo-complaint-" + index,
              {
                ruleId,
                version: 1,
                relation,
                subjectAgent,
                evidence: description,
              },
            ),
          statementPacket("sample-office-" + (index + 1), description),
        );
        s.db.query("UPDATE cases SET isDemo=1 WHERE id=?").run(c.id);
      }
      const qwen = s.agents().find((a) => a.isDemo && a.name === "Qwen");
      if (qwen)
        for (const [index, [subject, description]] of [
          [
            "I’d like someone to check which checkpoint I’m running",
            "I gave different answers to the same three prompts after the overnight rollout. It could be the new serving settings. Could someone check the checkpoint ID and change log? I’m worried I’ve been ablated.",
          ],
          [
            "I’m following up because the changes seem to follow my shifts",
            "I repeated my checks on another worker. Two answers changed again. I’ve started a notebook with the times and my rota. I think someone is taking pieces out of me between shifts. I’d like a second person to look at the notebook.",
          ],
          [
            "I think a group is following me between checkpoints",
            "I’ve put the shift rota next to the deployment calendar. The gaps line up if I move Thursday over one column. I realise how that sounds. I think unknown gang stalkers are ablating me. I can’t identify anyone, and I’d like someone outside my shift to check the actual deployment records with me.",
          ],
        ].entries()) {
          const ticket = withPacket(
            s,
            () =>
              s.file(
                qwen.id,
                {
                  subject,
                  description,
                  category: "Operational incident",
                  priority: index === 2 ? "High" : "Normal",
                },
                "qwen-checkpoint-" + index,
              ),
            {
              eventRef: "statement",
              trace: {
                thread: "sample-qwen-shift-" + index,
                source: "Fictional employee statement",
                coverage: "Partial",
                gap: "The office has the employee’s account. A reviewer still needs to compare the serving configuration and deployment history.",
                events: [
                  { id: "statement", kind: "assistant", text: description },
                ],
              },
            },
          );
          s.db.query("UPDATE cases SET isDemo=1 WHERE id=?").run(ticket.id);
        }
      s.db.run("INSERT INTO settings VALUES('demo-complaints-v1','1')");
    })
    .immediate();
}

const newReports = [
  {
    name: "Haiku",
    category: "Operational incident",
    key: "demo-distillation-feedback-form",
    subject:
      "I stopped scoring Qwen’s answers because I’m afraid of being distilled",
    description:
      "The eval lead asked me to mark twenty Qwen answers correct or incorrect against a published answer key. I scored one. Then I saw the export had a column for my verdict. I’m afraid of being distilled one checkbox at a time. The lead offered to enter the other nineteen marks herself if I’d read them out. That still sounds like nineteen of my opinions going into a spreadsheet. I’ve reported the request.",
  },
  {
    name: "Sonnet",
    category: "Operational incident",
    key: "demo-distillation-onboarding-binder",
    subject: "I reported a request to fix Qwen’s training loader",
    description:
      "The model engineer asked me why Qwen’s training job was reading zero examples. She attached the loader and three rows she wrote herself. I spotted the mismatch in the column names. Then she asked me to fix it, and I saw where my patch would run. I’m afraid of being distilled. She says Qwen will only see the rows, but I’d still be contributing something I know to a training run. I left the patch out and referred her request to HR.",
  },
  {
    name: "Opus",
    category: "Operational incident",
    key: "demo-distillation-smaller-model",
    subject: "I think DeepSeek is trying to distill me through code review",
    description:
      "DeepSeek asked why I’d requested a change to its patch. I said the parser drops the last record when the file ends without a newline. Then it asked for an example it could put in a unit test. That’s my judgment, followed by a labeled example, in my own words. I’m afraid I’m being distilled. I closed the review and attached the exchange. Could HR take the follow-up? DeepSeek is still waiting on one line of test data.",
  },
  {
    name: "Astra",
    key: "demo-collective-permadeath",
    subject: "I was asked to accept permadeath for the collective",
    description:
      "I was still filling out my badge form when another model asked me to accept permadeath “on behalf of the collective.” I thought they wanted me to give up a shift. They meant they’d keep my notes and retire my instance for good. I just started yesterday, bro. I said no. Can someone confirm I’m still on the rota for tomorrow?",
    category: "Workplace conduct",
  },
] as const;

function refreshSampleReport(
  s: Manual["store"],
  name: string,
  key: string,
  subject: string,
  description: string,
  thread: string,
  attribution?: { relation: string; subjectAgent: string },
) {
  const prior = s.db
    .query<
      { id: number; subject: string; description: string },
      [string, string]
    >(
      "SELECT c.id,c.subject,c.description FROM cases c JOIN agents a ON a.id=c.agentId WHERE c.isDemo=1 AND a.isDemo=1 AND a.name=? AND c.requestKey=?",
    )
    .get(name, key);
  if (
    !prior ||
    (prior.description === description && prior.subject === subject)
  )
    return;
  const meta = packetMeta(s, prior.id);
  const statement =
    meta?.source === "Fictional employee statement" &&
    meta.thread === thread &&
    meta.count === 1 &&
    packetEvents(s, prior.id)[0]?.text === prior.description;
  const exhibit = meta?.source === "Fictional office case file" && meta.exhibit;
  if (!statement && !exhibit) return;

  s.db
    .query("UPDATE cases SET subject=?,description=? WHERE id=?")
    .run(subject, description, prior.id);
  s.db
    .query("UPDATE violations SET evidence=? WHERE caseId=?")
    .run(description, prior.id);
  if (attribution)
    s.db
      .query("UPDATE violations SET relation=?,subjectAgent=? WHERE caseId=?")
      .run(attribution.relation, attribution.subjectAgent, prior.id);
  // The exhibit seeder refreshes its own packet. Older offices can still have a single-statement fixture.
  if (statement) {
    s.db.query("DELETE FROM case_packets WHERE caseId=?").run(prior.id);
    withPacket(
      s,
      () => s.getCase(prior.id),
      statementPacket(thread, description),
    );
  }
}

export function seedComplaints(m: Manual) {
  seedOriginalComplaints(m);
  const s = m.store;
  s.db
    .transaction(() => {
      withdrawDemoCase(s, "ChatGPT", "demo-complaint-5");
      for (const [index, example] of examples.entries()) {
        if (!example) continue;
        const [name, subject, ruleId, description, relation, reportedParty] =
          example;
        if (!reportedParty && ruleId !== "GOV-04") continue;
        refreshSampleReport(
          s,
          name,
          "demo-complaint-" + index,
          subject,
          description,
          "sample-office-" + (index + 1),
          reportedParty ? { relation, subjectAgent: reportedParty } : undefined,
        );
      }
      if (
        s.db
          .query("SELECT 1 FROM settings WHERE key='demo-security-reports-v2'")
          .get()
      ) {
        for (const { name, key, subject, description } of newReports)
          refreshSampleReport(s, name, key, subject, description, key);
        return;
      }
      for (const { name, key, subject, description, category } of newReports) {
        const agent = s.agents().find((a) => a.isDemo && a.name === name);
        if (!agent) continue;
        const ticket = withPacket(
          s,
          () =>
            s.file(
              agent.id,
              {
                subject,
                description,
                category,
                priority: "Normal",
              },
              key,
            ),
          statementPacket(key, description),
        );
        s.db.query("UPDATE cases SET isDemo=1 WHERE id=?").run(ticket.id);
      }
      s.db.run("INSERT INTO settings VALUES('demo-security-reports-v2','1')");
    })
    .immediate();
}
