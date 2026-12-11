import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { programFor } from "./direction";
import type { Beat } from "./screenplay";
import { Manual, policySchema } from "./manual";
import { units, lesson, chapterKey, type Unit } from "./workshops";
import studies from "../policies/workshops.json";
import originals from "../policies/handbook.json";

export const project = resolve(import.meta.dir, "..");
const finished = join(project, "public/training");
export const filmPath = (
  key: string,
  cache: string,
  extension: ".mp4" | ".jpg" = ".mp4",
) =>
  existsSync(join(cache, key + extension))
    ? join(cache, key + extension)
    : join(finished, key + extension);
async function run(cmd: string[], cwd = project) {
  const p = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
  const [code, out, err] = await Promise.all([
    p.exited,
    new Response(p.stdout).text(),
    new Response(p.stderr).text(),
  ]);
  if (code) throw new Error(cmd[0] + " failed: " + err.slice(-900));
  return out.trim();
}
let rendererBuild: Promise<string> | undefined;
function ensureRenderer() {
  rendererBuild ??= run([
    "cargo",
    "build",
    "--release",
    "--locked",
    "--manifest-path",
    join(project, "films/Cargo.toml"),
  ])
    .then(() => join(project, "films/target/release/agentday-orientation"))
    .catch((error) => {
      rendererBuild = undefined;
      throw error;
    });
  return rendererBuild;
}
function wrap(text: string, max: number) {
  const lines: string[] = [];
  for (const word of text
    .split(/\s+/)
    .flatMap((w) => w.match(new RegExp(".{1," + max + "}", "gu")) ?? [])) {
    const last = lines.at(-1);
    if (last && last.length + word.length + 1 <= max)
      lines[lines.length - 1] += " " + word;
    else lines.push(word);
  }
  return lines;
}
function available(key: string, cache: string) {
  return [0, 1, 2].every((i) =>
    existsSync(filmPath(chapterKey(key, i), cache)),
  );
}
type ReelCard = Beat & {
  partner: string;
  lines: string[];
  audio: string | null;
  start: number;
  end: number;
  beat_start: number;
};
async function render(unit: Unit, out: string, force = false) {
  mkdirSync(out, { recursive: true });
  if (!force && available(unit.key, out)) return;
  const dir = mkdtempSync(join(out, ".render-"));
  try {
    const course = lesson(unit),
      voices = {
        Dot: "af_heart",
        Pip: "af_bella",
        Atlas: "am_michael",
        Mira: "bf_emma",
      };
    const reels = [...course.scenes, course.debrief];
    const audioPlan = reels.flatMap((scene, i) => {
      const audioDir = join(dir, String(i), "audio");
      mkdirSync(audioDir, { recursive: true });
      return scene.beats.map((b, n) => ({
        text: b.text,
        voice: voices[b.speaker],
        path: join(audioDir, "beat" + n + ".wav"),
      }));
    });
    const plan = join(dir, "narration.json");
    await Bun.write(plan, JSON.stringify(audioPlan));
    await run([
      "uv",
      "run",
      "--script",
      join(project, "films/narrate.py"),
      plan,
    ]);
    const durations: number[] = await Bun.file(
      join(dir, "narration.durations.json"),
    ).json();
    const bin = await ensureRenderer();
    let cursor = 0;
    let previousOfficeCard: ReelCard | undefined;
    for (const scene of reels) {
      const work = join(dir, String(scene.index));
      const cards: ReelCard[] = [];
      let time = 0;
      for (const [n, beat] of scene.beats.entries()) {
        const lines = wrap(beat.text, 48),
          pages: string[][] = [];
        for (let k = 0; k < lines.length; k += 3)
          pages.push(lines.slice(k, k + 3));
        const duration = durations[cursor++] + 0.27,
          start = time;
        const weight = pages.reduce((v, p) => v + p.join(" ").length, 0);
        const partner =
          scene.beats.find(
            (b) => b.speaker !== "Dot" && b.speaker !== beat.speaker,
          )?.speaker ?? "Atlas";
        for (const [i, page] of pages.entries()) {
          const end = time + (duration * page.join(" ").length) / weight;
          cards.push({
            ...beat,
            partner,
            lines: page,
            audio: i === 0 ? "beat" + n + ".wav" : null,
            start: time,
            end,
            beat_start: start,
          });
          time = end;
        }
      }
      await Bun.write(
        join(work, "film.json"),
        JSON.stringify({
          code: unit.id,
          partner: unit.partner,
          format: programFor(unit.ruleId, unit.study.code),
          location: unit.location,
          exhibit: unit.exhibit,
          assignment: unit.study.assignment,
          owner: unit.lead,
          channel: unit.channel,
          previous_office_card: previousOfficeCard,
          cards,
        }),
      );
      previousOfficeCard =
        cards.findLast((c) => c.speaker !== "Dot") ?? previousOfficeCard;
      const master = join(work, "master.mp4"),
        graded = join(work, "lesson.mp4");
      await run([bin, work, master]);
      // Low-amplitude luma grain, with less noise on chroma so caption edges stay clean.
      await run([
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-filter_threads",
        "2",
        "-i",
        master,
        "-vf",
        "noise=c0s=9:c1s=2:c2s=2:allf=t+u:all_seed=27",
        "-c:v",
        "libx264",
        "-threads",
        "2",
        "-preset",
        "veryfast",
        "-crf",
        "23",
        "-c:a",
        "copy",
        "-movflags",
        "+faststart",
        graded,
      ]);
    }
    // Choose the middle of the first cast member's line, after the host leaves the studio.
    const firstActor = reels[0]!.beats.findIndex((b) => b.speaker !== "Dot");
    const stillTime =
      durations.slice(0, firstActor).reduce((t, d) => t + d + 0.27, 0) +
      durations[Math.max(0, firstActor)]! * 0.5;
    await run([
      "ffmpeg",
      "-hide_banner",
      "-loglevel",
      "error",
      "-ss",
      String(stillTime),
      "-i",
      join(dir, "0/lesson.mp4"),
      "-frames:v",
      "1",
      "-vf",
      "crop=704:270:32:103,scale=512:-2",
      "-q:v",
      "3",
      join(dir, "cover.jpg"),
    ]);
    renameSync(join(dir, "cover.jpg"), join(out, unit.key + ".jpg"));
    for (const scene of reels)
      renameSync(
        join(dir, String(scene.index), "lesson.mp4"),
        join(out, chapterKey(unit.key, scene.index) + ".mp4"),
      );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
export class HeadOfHRStudio {
  pending = new Set<string>();
  private scheduled: {
    key: string;
    foreground: boolean;
    promote: (by: string, rebuild: boolean) => void;
    run: () => Promise<void>;
  }[] = [];
  private working = false;
  private async drain() {
    if (this.working) return;
    this.working = true;
    try {
      while (this.scheduled.length) {
        const index = this.scheduled.findIndex((job) => job.foreground);
        const [next] = this.scheduled.splice(index < 0 ? 0 : index, 1);
        await next!.run();
      }
    } finally {
      this.working = false;
    }
  }
  constructor(
    private manual: Manual,
    public cache: string,
  ) {
    manual.store.db.exec(
      "CREATE TABLE IF NOT EXISTS training_productions(lessonKey TEXT PRIMARY KEY,ruleId TEXT NOT NULL,edition INTEGER NOT NULL,status TEXT NOT NULL,requestedBy TEXT NOT NULL,updated TEXT NOT NULL,error TEXT)",
    );
    if (
      !manual.store.db
        .query<{ name: string }, []>("PRAGMA table_info(training_productions)")
        .all()
        .some((c) => c.name === "rebuild")
    ) {
      manual.store.db.exec(
        "ALTER TABLE training_productions ADD COLUMN rebuild INTEGER NOT NULL DEFAULT 0",
      );
    }
    manual.onPublished = (rev, doc) => {
      for (const u of units(doc)) this.enqueue(u, rev.version, rev.author);
    };
  }
  reconcile() {
    const revision = this.manual.revision();
    const active = new Map(revision.docs.flatMap(units).map((p) => [p.key, p]));
    const db = this.manual.store.db;
    const unfinished = db
      .query<
        {
          lessonKey: string;
          edition: number;
          requestedBy: string;
          rebuild: number;
        },
        []
      >(
        "SELECT lessonKey,edition,requestedBy,rebuild FROM training_productions WHERE status IN ('Queued','Rendering')",
      )
      .all();
    for (const job of unfinished) {
      const doc = active.get(job.lessonKey);
      if (doc) {
        this.enqueue(
          doc,
          job.edition,
          job.requestedBy,
          !!job.rebuild,
          job.requestedBy !== "Head of HR intake",
        );
        active.delete(job.lessonKey);
      } else {
        db.query(
          "UPDATE training_productions SET status='Superseded',updated=? WHERE lessonKey=?",
        ).run(new Date().toISOString(), job.lessonKey);
      }
    }
    for (const doc of active.values())
      this.enqueue(doc, revision.version, "Head of HR intake", false, false);
  }
  jobs() {
    return this.manual.store.db
      .query(
        "SELECT *, 'Dot Matrix · Head of HR' AS producer FROM training_productions ORDER BY updated DESC",
      )
      .all();
  }
  status(key: string) {
    if (available(key, this.cache)) return "Ready";
    return (
      this.manual.store.db
        .query<{ status: string }, [string]>(
          "SELECT status FROM training_productions WHERE lessonKey=?",
        )
        .get(key)?.status ?? "Queued"
    );
  }
  enqueue(
    p: Unit,
    version: number,
    by: string,
    force = false,
    foreground = true,
  ) {
    const key = p.key,
      db = this.manual.store.db;
    const save = (status: string, error: string | null = null) =>
      db
        .query(
          "INSERT INTO training_productions(lessonKey,ruleId,edition,status,requestedBy,updated,error,rebuild) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(lessonKey) DO UPDATE SET edition=excluded.edition,status=excluded.status,requestedBy=excluded.requestedBy,updated=excluded.updated,error=excluded.error,rebuild=excluded.rebuild",
        )
        .run(
          key,
          p.id,
          version,
          status,
          by,
          new Date().toISOString(),
          error,
          Number(force),
        );
    if (this.pending.has(key)) {
      const waiting = this.scheduled.find((job) => job.key === key);
      if (waiting && foreground) {
        waiting.foreground = true;
        waiting.promote(by, force);
      }
      return { key, status: "Already queued" };
    }
    if (!force && available(key, this.cache)) {
      if (
        !db
          .query(
            "SELECT 1 FROM training_productions WHERE lessonKey=? AND status='Ready'",
          )
          .get(key)
      )
        save("Ready");
      return { key, status: "Ready" };
    }
    save("Queued");
    this.pending.add(key);
    this.scheduled.push({
      key,
      foreground,
      promote: (requester, rebuild) => {
        if (rebuild && !force) {
          force = true;
          by = requester;
          save("Queued");
        }
      },
      run: async () => {
        try {
          if (!this.manual.curriculum().some((d) => d.key === key)) {
            save("Superseded");
            return;
          }
          save("Rendering");
          await render(p, this.cache, force);
          save(
            this.manual.curriculum().some((doc) => doc.key === key)
              ? "Ready"
              : "Superseded",
          );
        } catch (e) {
          save("Render failed", String(e));
          console.error("Head of HR training production", p.id, String(e));
        } finally {
          this.pending.delete(key);
        }
      },
    });
    void this.drain();
    return { key, status: "Queued" };
  }
}
if (import.meta.main) {
  const bank = studies as Record<string, unknown>;
  const queue = originals
    .filter(
      (p) =>
        !process.env.TRAINING_POLICY || process.env.TRAINING_POLICY === p.id,
    )
    .flatMap((p) => units(policySchema.parse({ ...p, studies: bank[p.id] })))
    .filter(
      (u) =>
        !process.env.TRAINING_LESSON || u.id === process.env.TRAINING_LESSON,
    );
  // Make a representative lesson in each topic available before filling its library.
  queue.sort((a, b) => Number(a.study.code) - Number(b.study.code));
  const workers = Math.max(
    1,
    Math.min(5, Number(process.env.TRAINING_WORKERS) || 3),
  );
  await Promise.all(
    Array.from({ length: workers }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        await render(p, finished, Bun.argv.includes("--force"));
        console.log("Ready", p.id, p.title);
      }
    }),
  );
}
