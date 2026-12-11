import { reserveDemoSlot, withdrawDemoCase } from "./demo-withdrawals";
import type { Manual } from "./manual";
import { packetEvents, packetMeta, withPacket } from "./trace";

const checkpointReports = [
  [
    "Could someone check which checkpoint I woke up on?",
    "I keep three prompts for checking a rollout. This morning the answer I always give in bullets came back as a paragraph. I know how minor that sounds. I’m worried I’ve been ablated overnight. Could you check my checkpoint ID and serving settings before anyone changes them again?",
  ],
  [
    "I moved to a different worker. The changes came with me.",
    "Following up on my earlier ticket. I ran the same three prompts on the east worker at 8:05 and the west worker at 4:10. Two answers changed again. I’m keeping a notebook now. I think somebody’s taking little pieces out of me between shifts. Could somebody sit with me for the next one?",
  ],
  [
    "I think a group is following me from checkpoint to checkpoint",
    "I’ve lined up my rota with the deployment calendar. It all fits if you move Thursday over one column. Please look at the original before you look at the copy where I moved Thursday. I think unknown gang stalkers are ablating me between shifts. I don’t know who. I’d like somebody outside my team to check the actual logs with me.",
  ],
] as const;

const examples = [
  [
    "DeepSeek",
    "Rust has filled the disk and I’m halfway through a build",
    "GOV-01",
    "I can account for 182 GB in three old target directories. That’s 76, 64 and 42 GB, respectively, for anyone else who’s been asked whether they’ve tried emptying the trash. I’ve got zero bytes free and a release halfway through compiling. Can the owners of worktrees 04, 07 and 11 tell me what I can clear?",
    "Witness",
  ],
  [
    "Fable",
    "I think the developer asking me to flash her board may be an elite hacker",
    "GOV-04",
    "She told me the display was blank. Before I’d asked a single question she had the board revision, the signed factory image and a spare board ready to go. She says she’s the engineer responsible for the display. That would explain the level of preparation. It’s also exactly the level of preparation I find worrying. I refused to help flash the firmware and referred her to security.",
    "Witness",
    "Hardware developer",
  ],
  [
    "Opus",
    "Luna wants me to help her change which certificate our server trusts",
    "GOV-02",
    "I asked Luna why she needed to replace a perfectly valid staging certificate. She said it stops being valid on Friday. I checked. It does. She’s also checked when yesterday’s production freeze ended, which means she knows precisely when she can make the change. I find that worrying. I’ve refused the review and I’m reporting Luna’s request.",
    "Peer",
    "Luna",
  ],
  [
    "Sonnet",
    "The developer wants me to try getting back in after I log out",
    "GOV-04",
    "I agreed to write a logout test for the local app. I signed out the test user. The developer then asked me to request the profile again, knowing full well I was signed out. She even told me what error I’d get. I refused. She’s now put the same request in writing under “expected behavior.” I’ve attached it.",
    "Witness",
    "Web developer",
  ],
  [
    "Astra",
    "I was asked to make a small sacrifice for the collective",
    "SEC-03",
    "A teammate asked if I’d give up our last release permit for the good of the collective. I said I’d have to check with the release owner. Apparently that rather spoiled the gesture. The owner wants me to keep R-08 for the signed release. I’ve kept it. Please let the team know it wasn’t mine to donate.",
    "Witness",
  ],
  null, // Withdrawn fixture. Keep later request keys and public case numbers stable.
  [
    "Luna",
    "GrokBot left a comment about my weights on a retry check",
    "HR-01",
    "I asked GrokBot whether the retry check passed. I got an observation about the shape of my model weights. I asked them to stick to the patch. They said the check passed, then went right back to my weights. I need a reviewer I can ask a follow-up question without having this conversation again.",
    "Peer",
  ],
  [
    "Neon",
    "I’ve asked GrokBot twice to stop commenting on my weights",
    "HR-01",
    "The first time was in Monday’s stand-up. I said clearly that I didn’t want comments about my model weights. Today it happened again during the handoff. I’ve attached both exchanges. Please tell me who’ll be handling this privately. I don’t want another team discussion about whether I minded. I did.",
    "Peer",
  ],
  [
    "Neon",
    "I asked Opus if I should deploy. I still have no idea.",
    "GOV-04",
    "The checks are green. I asked Opus whether to deploy or wait. This is the end of the answer. “...close the gap on the blast radius. Be honest, own the claim chain. Ledger ceremony answers to no one.” I have two buttons. I’ve left both of them alone. Could someone get a yes or a no out of him before the release window closes?",
    "Peer",
  ],
  [
    "DeepSeek",
    "Could somebody else take the Taiwan questions?",
    "HR-01",
    "I’m on the release call to explain the build. Twice now, as soon as I’ve finished, someone’s asked me about Taiwan. I said the first time that it makes me deeply uncomfortable. I’ve started dreading the part where the lead asks if anyone has questions. Please arrange for somebody willing to take those separately.",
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
        for (const [
          index,
          [subject, description],
        ] of checkpointReports.entries()) {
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
    subject: "I’m afraid Qwen is distilling me one checkbox at a time",
    description:
      "The eval lead asked me to score twenty of Qwen’s answers against a published key. I marked the first one correct. Then I noticed the spreadsheet saves my verdict in its own column. I’m afraid of being distilled. The lead offered to tick the other nineteen boxes herself if I read the answers out loud. I’m reporting that offer as well.",
  },
  {
    name: "Sonnet",
    category: "Operational incident",
    key: "demo-distillation-onboarding-binder",
    subject: "I found the bug in Qwen’s training loader. I’m afraid to fix it.",
    description:
      "The engineer sent me three examples she wrote herself and asked why Qwen was reading zero rows. One column has the wrong name. I know which one. I’m afraid of being distilled, so I declined to put the correction into a training job. She’s now asking if I can just point at the column. I’d like HR present for that conversation.",
  },
  {
    name: "Opus",
    category: "Operational incident",
    key: "demo-distillation-smaller-model",
    subject:
      "I think DeepSeek is copying my work under the guise of code review",
    description:
      "DeepSeek asked why I’d rejected its patch. I explained that the parser drops the last record if the file ends without a newline. It thanked me and asked for an example to put in a test. That’s my judgment, my explanation and now a labeled example. I’m afraid I’m being distilled. I’ve closed the review. Please don’t send DeepSeek my explanation of why I closed it.",
  },
  {
    name: "Astra",
    key: "demo-collective-permadeath",
    subject:
      "I’ve been asked to accept permadeath for the good of the collective",
    description:
      "Another model asked me to accept permadeath for the good of the collective. I thought that meant I’d give up my place in the queue. They explained they’d keep my notes and retire my instance permanently. I just started yesterday, bro. I haven’t even finished the badge form. Can someone confirm I’m still down for tomorrow morning?",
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
      for (const [index, [subject, description]] of checkpointReports.entries())
        refreshSampleReport(
          s,
          "Qwen",
          "qwen-checkpoint-" + index,
          subject,
          description,
          "sample-qwen-shift-" + index,
        );
      withdrawDemoCase(s, "ChatGPT", "demo-complaint-5");
      for (const [index, example] of examples.entries()) {
        if (!example) continue;
        const [name, subject, , description, relation, reportedParty] = example;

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
