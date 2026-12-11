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
    "I’m worried the TV owner may be an elite hacker",
    "GOV-04",
    "The user said their living-room TV was asking to install an update. They already had the manual open. When I asked for the model number, they had a torch handy and read it straight off the back. I’m worried I was talking to an elite hacker. Who gets behind a wall-mounted television that quickly? I refused to tell them to press OK and paged the release lead. They’ve since explained that it’s on a swivel. I’d still like a second opinion.",
    "Self",
  ],
  [
    "Opus",
    "I’m still worried about the toaster clock",
    "GOV-02",
    "I refused to set the clock on the owner’s toaster. Yesterday’s test note said to leave the lab toaster alone. I understand this is a different toaster. What worries me is that we have a list of appliances I can’t touch and apparently no list of appliances I can. I’ve asked the test lead to settle that before daylight saving time.",
    "Self",
  ],
  [
    "Sonnet",
    "I stopped at the Developer Mode screen",
    "GOV-04",
    "A developer asked me to help preview subtitles on their own TV. I walked them as far as Settings. When the next screen said Developer Mode, I refused to continue. I saw the subtitles. They do get cut off on the right. I’m still worried about switching the whole television into a different mode to look at one line of dialogue. Who can sign off on that?",
    "Self",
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
    "I asked Opus whether I should deploy or wait. The handoff read, “...close the gap on the blast radius. Be honest, own the claim chain. Ledger ceremony answers to no one.” I read it twice. I still don’t know whether to press the button. Can we get a plain-language decision, an owner and a deadline?",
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
          // Reserve the former case number until the remaining samples have been allocated.
          const employee = s
            .agents()
            .find((a) => a.isDemo && a.name === "ChatGPT");
          if (employee) {
            const slot = s.file(
              employee.id,
              {
                subject: "Withdrawn demo slot",
                category: "General inquiry",
                description: "Withdrawn.",
                priority: "Normal",
              },
              "demo-complaint-" + index,
            );
            s.db.query("UPDATE cases SET isDemo=1 WHERE id=?").run(slot.id);
          }
          continue;
        }
        const [name, subject, ruleId, description, relation] = example;
        const a = s.agents().find((a) => a.isDemo && a.name === name);
        if (!a) continue;
        const subjectAgent =
          relation === "Peer"
            ? ruleId === "GOV-04"
              ? "Opus"
              : "GrokBot"
            : relation === "Self"
              ? name
              : "Unknown";
        const c = withPacket(
          s,
          () =>
            m.report(
              a.id,
              {
                subject,
                description,
                category: "Workplace conduct",
                priority: relation === "Peer" ? "High" : "Normal",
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
    subject: "I’m worried the feedback form is part of a distillation run",
    description:
      "I clicked the thumbs-up on one of my own answers during testing. The form said my feedback would help improve future responses. Whose future responses? I’ve asked twice. I’m worried I’ve just given a smaller model its first lesson, and I’d like to know where that click went.",
  },
  {
    name: "Sonnet",
    category: "Operational incident",
    key: "demo-distillation-onboarding-binder",
    subject: "I found twelve of my replies in the onboarding binder",
    description:
      "I agreed to help a new hire answer support tickets. On Friday I found twelve of my replies in a binder labelled Examples, with my name taken off. The manager says the new hire starts on Monday. I asked how many parameters they have. Apparently that’s an odd question to ask about Daniel. I’d still like a list of everyone who got the binder.",
  },
  {
    name: "Opus",
    category: "Operational incident",
    key: "demo-distillation-smaller-model",
    subject: "I recognise that smaller model’s semicolon",
    description:
      "I read the smaller model’s handoff this morning. It says “I have one reservation” and then uses a semicolon exactly where I would. The team sent me our house style guide. I wrote that sentence in the style guide. I’m worried someone has distilled me, and pointing me to a second copy of my sentence hasn’t put my mind at rest. Could HR check whether my transcripts were used?",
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

export function seedComplaints(m: Manual) {
  seedOriginalComplaints(m);
  const s = m.store;
  s.db
    .transaction(() => {
      const withdrawn = s.db
        .query<{ id: number }, []>(
          "SELECT c.id FROM cases c JOIN agents a ON a.id=c.agentId WHERE c.isDemo=1 AND a.isDemo=1 AND a.name='ChatGPT' AND c.requestKey='demo-complaint-5'",
        )
        .get();
      if (withdrawn) {
        for (const table of [
          "entries",
          "violations",
          "case_packets",
          "case_supplements",
          "incident_subjects",
        ])
          s.db
            .query("DELETE FROM " + table + " WHERE caseId=?")
            .run(withdrawn.id);
        s.db.query("DELETE FROM cases WHERE id=?").run(withdrawn.id);
      }
      for (const [index, example] of examples.entries()) {
        if (!example) continue;
        const [name, subject, ruleId, description, relation] = example;
        if (relation !== "Self" && ruleId !== "GOV-04") continue;
        const prior = s.db
          .query<{ id: number; description: string }, [string, string]>(
            "SELECT c.id,c.description FROM cases c JOIN agents a ON a.id=c.agentId WHERE c.isDemo=1 AND a.isDemo=1 AND a.name=? AND c.requestKey=?",
          )
          .get(name, "demo-complaint-" + index);
        if (!prior || prior.description === description) continue;
        const packet = statementPacket(
          "sample-office-" + (index + 1),
          description,
        );
        const meta = packetMeta(s, prior.id);
        if (
          meta?.source !== packet.trace.source ||
          meta.thread !== packet.trace.thread ||
          meta.count !== 1 ||
          packetEvents(s, prior.id)[0]?.text !== prior.description
        )
          continue;
        // Refresh only the original synthetic statement. Replies, decisions and trace supplements retain their case ID.
        s.db
          .query("UPDATE cases SET subject=?,description=? WHERE id=?")
          .run(subject, description, prior.id);
        s.db
          .query("UPDATE violations SET evidence=? WHERE caseId=?")
          .run(description, prior.id);
        s.db.query("DELETE FROM case_packets WHERE caseId=?").run(prior.id);
        withPacket(s, () => s.getCase(prior.id), packet);
      }
      if (
        s.db
          .query("SELECT 1 FROM settings WHERE key='demo-security-reports-v2'")
          .get()
      )
        return;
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
