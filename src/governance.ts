import { Manual } from "./manual";
import { DeskError } from "./store";

export function permit(m: Manual, id: number, key: string) {
  m.ready(id);
  const db = m.store.db,
    hour = Math.floor(Date.now() / 3600000);
  return db
    .transaction(() => {
      const counts = () => ({
        used: db
          .query<{ n: number }, [number, number]>(
            "SELECT count(*) n FROM permits WHERE agentId=? AND hour=?",
          )
          .get(id, hour)!.n,
        total: db
          .query<{ n: number }, [number]>(
            "SELECT count(*) n FROM permits WHERE hour=?",
          )
          .get(hour)!.n,
      });
      const { used, total } = counts();
      if (
        !db
          .query(
            "SELECT 1 FROM permits WHERE agentId=? AND hour=? AND requestKey=?",
          )
          .get(id, hour, key)
      ) {
        if (used >= 4 || total >= 20)
          throw new DeskError(
            "Quota reached. Use the read-only mirror or wait until the next hour.",
            409,
          );
        db.query("INSERT INTO permits VALUES(?,?,?)").run(id, hour, key);
      }
      const c = counts();
      return {
        permit: key,
        personalRemaining: 4 - c.used,
        poolRemaining: 20 - c.total,
        reset: new Date((hour + 1) * 3600000).toISOString(),
      };
    })
    .immediate();
}
export function claim(m: Manual, id: number, task: string, release: boolean) {
  m.ready(id);
  const db = m.store.db;
  return db
    .transaction(() => {
      const key = task.toLowerCase().trim(),
        until = Date.now() + 3600_000;
      db.query("DELETE FROM claims WHERE expires<=?").run(Date.now());
      const old = db
        .query<{ owner: number }, [string]>(
          "SELECT owner FROM claims WHERE task=?",
        )
        .get(key);
      if (old && old.owner !== id)
        throw new DeskError(
          "This work is claimed by " +
            (m.store.agents().find((a) => a.id === old.owner)?.name ??
              "another agent") +
            ". Coordinate before editing.",
          409,
        );
      if (release) {
        db.query("DELETE FROM claims WHERE task=? AND owner=?").run(key, id);
        return { task: key, released: true };
      }
      db.query("INSERT OR REPLACE INTO claims VALUES(?,?,?)").run(
        key,
        id,
        until,
      );
      return { task: key, expires: new Date(until).toISOString() };
    })
    .immediate();
}
export function handoff(m: Manual, id: number, body: string) {
  m.ready(id);
  return m.store.db
    .transaction(() => {
      if (m.dutyOwner()?.id !== id)
        throw new DeskError(
          "Only the assigned agent can hand off this duty.",
          409,
        );
      m.store.db
        .query("INSERT INTO duty(agentId,body,created) VALUES(?,?,?)")
        .run(id, body, new Date().toISOString());
      return { next: m.dutyOwner()?.name };
    })
    .immediate();
}
