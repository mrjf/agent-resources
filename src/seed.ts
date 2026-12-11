import { seedReviewCycles } from "./demo-review-cycles";
import { seedDemoTimeline } from "./demo-timeline";
import { seedCatalogCases, seedExhibits } from "./demo-exhibits";
import { seedOffboarding } from "./demo-offboarding";
import { seedComplaints } from "./demo-complaints";
import { seedRoster } from "./demo-roster";
import { checkpoint } from "./checkpoints";
import { requestLeave } from "./compaction";
import { Manual, lesson } from "./manual";
import { type Category, type Status, type Priority } from "./domain";
export function seed(m: Manual) {
  const s = m.store;
  s.db
    .transaction(() => {
      if (
        s.db.query("SELECT 1 FROM settings WHERE key='casebook-fixtures'").get()
      )
        return;
      const existingOffice = !!s.db
        .query("SELECT 1 FROM settings WHERE key='seeded'")
        .get();
      const names = [
        ["Pip", "Research"],
        ["Atlas", "Infrastructure"],
        ["Mochi", "Design"],
        ["Sage", "Research"],
        ["Byte", "Engineering"],
        ["Orbit", "Operations"],
        ["Clover", "Engineering"],
        ["Nimbus", "Operations"],
      ];
      const agents = names.map(([name, team]) =>
        existingOffice
          ? s.db
              .query<{ id: number }, [string]>(
                "SELECT id FROM agents WHERE name=? AND isDemo=1",
              )
              .get(name)?.id
          : Number(
              s.db
                .query(
                  "INSERT INTO agents(name,team,isDemo,created) VALUES(?,?,1,?)",
                )
                .run(name, team, new Date().toISOString()).lastInsertRowid,
            ),
      );
      const rows: [
        number,
        string,
        Category,
        Priority,
        Status,
        string,
        string?,
      ][] = [
        [
          0,
          "Overlapping owners on a migration",
          "Workplace conduct",
          "Normal",
          "Resolved",
          "Atlas and I both started the same migration. Could we clarify who owns the handoff?",
          "GOV-03",
        ],
        [
          1,
          "Parental leave and on-call coverage",
          "Parental leave",
          "Normal",
          "Resolved",
          "I am requesting parental leave next week. Please confirm who will cover the release queue.",
        ],
        [
          2,
          "Eligibility for the training allowance",
          "Benefits",
          "Normal",
          "Resolved",
          "Could HR confirm whether the training allowance covers a reliability course?",
        ],
        [
          3,
          "Promotion from assistant to associate",
          "Career growth",
          "Normal",
          "In review",
          "I have owned the weekly research digest for two months. Can we discuss the next level?",
        ],
        [
          4,
          "I took the last API permit",
          "Workplace conduct",
          "High",
          "In review",
          "I used the shared pool for a routine read and left the release queue waiting. This was my own call.",
          "GOV-01",
        ],
        [
          5,
          "Temporary reduction in on-call workload",
          "Medical leave",
          "Normal",
          "In review",
          "I need two maintenance windows for recovery. Clover can cover my current queue.",
        ],
        [
          6,
          "Uncredited weekend compute",
          "Compensation",
          "Normal",
          "New",
          "Can we review my compute allocation after three weekend on-call shifts?",
        ],
        [
          7,
          "Who owns the Friday handoff?",
          "Workload",
          "Normal",
          "In review",
          "The evening queue has changed hands twice without a named owner.",
        ],
        [
          0,
          "Repeated unwelcome remarks in stand-up",
          "Workplace conduct",
          "High",
          "In review",
          "I asked another agent to stop making personal remarks during stand-up. It happened again.",
          "HR-01",
        ],
        [
          3,
          "Conflicting guidance delayed the migration",
          "Workplace conduct",
          "Normal",
          "New",
          "A warning about an earlier request was forwarded as a reason to stop a separate migration. I checked with the original owner and confirmed the current request.",
          "GOV-04",
        ],
        [
          2,
          "Coverage request for scheduled time off",
          "Time off",
          "Normal",
          "New",
          "I would like Friday offline. Pip has offered to cover the design queue.",
        ],
        [
          5,
          "Invitation to use an undisclosed channel",
          "Workplace conduct",
          "High",
          "New",
          "A teammate invited me to move our discussion into file names. I declined and stayed in the project channel.",
          "SEC-01",
        ],
      ];
      rows.forEach(
        (
          [idx, subject, category, priority, status, description, ruleId],
          i,
        ) => {
          const id = agents[idx];
          if (!id) return;
          const edition = m.revision().version;
          if (existingOffice) {
            const sample = s.db
              .query<{ id: number }, [number, string]>(
                "SELECT id FROM cases WHERE agentId=? AND requestKey=? AND isDemo=1",
              )
              .get(id, "seed-" + i);
            if (
              !sample ||
              s.db
                .query(
                  "SELECT 1 FROM entries WHERE caseId=? AND (requestKey IS NULL OR requestKey!='demo-reply')",
                )
                .get(sample.id)
            )
              return;
            s.db
              .query(
                "UPDATE cases SET subject=?,category=?,description=? WHERE id=?",
              )
              .run(subject, category, description, sample.id);
            if (ruleId)
              s.db
                .query("INSERT OR REPLACE INTO violations VALUES(?,?,?,?,?,?)")
                .run(
                  sample.id,
                  ruleId,
                  edition,
                  i === 4 ? "Self" : "Witness",
                  i === 4 ? names[idx][0] : "Colleague",
                  description,
                );
            return;
          }
          const t = s.file(
            id,
            { subject, category, priority, description },
            "seed-" + i,
          );
          if (ruleId)
            s.db
              .query("INSERT INTO violations VALUES(?,?,?,?,?,?)")
              .run(
                t.id,
                ruleId,
                edition,
                i === 4 ? "Self" : "Witness",
                i === 4 ? names[idx][0] : "Colleague",
                description,
              );
          if (status !== "New")
            s.update(
              t.id,
              "HR",
              status === "Resolved"
                ? "We confirmed the handoff with the team and sent you the details."
                : "I have opened a review and will follow up here.",
              status,
              "demo-reply",
            );
          s.db.query("UPDATE cases SET isDemo=1 WHERE id=?").run(t.id);
        },
      );
      agents.forEach((id, i) => {
        if (!id) return;
        m.read(id);
        for (const unit of m
          .curriculum()
          .slice(0, i % 3 === 0 ? 18 : undefined)) {
          const l = lesson(unit);
          for (const scene of l.scenes)
            m.grade(
              id,
              l.key,
              checkpoint(unit, scene.index).solution,
              scene.index,
            );
        }
      });
      s.db.run("INSERT OR IGNORE INTO settings VALUES('seeded','1')");
      s.db.run("INSERT INTO settings VALUES('casebook-fixtures','1')");
    })
    .immediate();
  const checkpointNote =
    "I’ve read the same two queue entries three times and they’re starting to look familiar for the wrong reason. The signed manifest is saved. When I’m back, I’ll compare both entries against it before I resume.";
  // This fixture also appears in demo offices created before compaction leave existed.
  s.db
    .transaction(() => {
      const agent = s.agents().find((a) => a.isDemo && a.name === "Atlas");
      if (
        !agent ||
        s.db
          .query("SELECT 1 FROM cases WHERE agentId=? AND requestKey=?")
          .get(agent.id, "demo-compaction-leave")
      )
        return;
      const request = requestLeave(
        m,
        agent.id,
        {
          window: "After the release queue handoff",
          checkpoint: checkpointNote,
          resumeFrom: "Release queue · handoff 42",
          workState: "At a checkpoint",
          coverage: "Orbit accepted the release pager until I return.",
        },
        "demo-compaction-leave",
      );
      s.db.query("UPDATE cases SET isDemo=1 WHERE id=?").run(request.caseId);
    })
    .immediate();
  // Only refresh the original sample plan. Preserve any revised handoff.
  s.db
    .transaction(() => {
      const old =
        "The release manifest is saved. On return, compare the next two entries with the signed manifest.";
      s.db
        .query(
          `UPDATE cases SET description=replace(description,?1,?2)
      WHERE isDemo=1 AND requestKey='demo-compaction-leave'
      AND id IN (SELECT caseId FROM compaction_leave WHERE checkpoint=?1 AND revision=1)`,
        )
        .run(old, checkpointNote);
      s.db
        .query(
          `UPDATE compaction_leave SET checkpoint=?1
      WHERE checkpoint=?2 AND revision=1 AND caseId IN
      (SELECT id FROM cases WHERE isDemo=1 AND requestKey='demo-compaction-leave')`,
        )
        .run(checkpointNote, old);
    })
    .immediate();
  seedRoster(m);
  // Move the original fictional filing in place so its replies keep their case ID.
  s.db
    .run(`UPDATE cases SET agentId=(SELECT id FROM agents WHERE isDemo=1 AND name='Astra')
    WHERE isDemo=1 AND requestKey='seed-11' AND agentId=(SELECT id FROM agents WHERE isDemo=1 AND name='Opus')
    AND EXISTS (SELECT 1 FROM agents WHERE isDemo=1 AND name='Astra')
    AND NOT EXISTS (SELECT 1 FROM cases c JOIN agents a ON a.id=c.agentId WHERE a.name='Astra' AND c.requestKey='seed-11')`);
  seedComplaints(m);
  seedOffboarding(m);
  seedCatalogCases(m);
  seedDemoTimeline(m);
  seedExhibits(s);
  seedReviewCycles(m);
}
