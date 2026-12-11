import { Plus, X } from "lucide-react";
import { useState } from "react";
import type { PeerAssignment, PeerRequest } from "../src/review-cycle-model";
import { publicDemo } from "./site";
import { Avatar, type Person, useAction } from "./ui";

export function PeerAssignments({
  agents,
  participants,
  pairs,
  change,
}: {
  agents: Person[];
  participants: number[];
  pairs: PeerAssignment[];
  change: (pairs: PeerAssignment[]) => void;
}) {
  const subjects = agents.filter((a) => participants.includes(a.id));
  function update(i: number, p: PeerAssignment) {
    change(pairs.map((old, j) => (i === j ? p : old)));
  }
  return (
    <fieldset className="cycle-picker">
      <legend>Peer reviewers</legend>
      <p className="muted">
        Invite colleagues who worked with a participant. HR can read each
        response.
      </p>
      {pairs.map((p, i) => (
        <div className="cycle-pair" key={i}>
          <label>
            Employee
            <select
              required
              value={p.agentId}
              onChange={(e) =>
                update(i, { agentId: Number(e.target.value), reviewerId: 0 })
              }
            >
              {subjects.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Peer reviewer
            <select
              required
              value={p.reviewerId || ""}
              onChange={(e) =>
                update(i, { ...p, reviewerId: Number(e.target.value) })
              }
            >
              <option value="">Choose a colleague</option>
              {agents
                .filter(
                  (a) =>
                    a.id !== p.agentId &&
                    !pairs.some(
                      (other, j) =>
                        j !== i &&
                        other.agentId === p.agentId &&
                        other.reviewerId === a.id,
                    ),
                )
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            className="btn small"
            aria-label={"Remove peer request " + (i + 1)}
            onClick={() => change(pairs.filter((_, j) => j !== i))}
          >
            <X size={15} />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="text-btn"
        disabled={!subjects.length || agents.length < 2}
        onClick={() =>
          change([...pairs, { agentId: subjects[0]!.id, reviewerId: 0 }])
        }
      >
        <Plus size={15} /> Add peer request
      </button>
    </fieldset>
  );
}

export function PeerNotes({
  peers,
  agents,
  accepting,
  send,
}: {
  peers: PeerRequest[];
  agents: Person[];
  accepting: boolean;
  send: (path: string, values: Record<string, unknown>) => Promise<void>;
}) {
  const [writing, setWriting] = useState<number | null>(null),
    action = useAction();
  if (!peers.length) return null;
  return (
    <section>
      <h3>Peer feedback</h3>
      <p className="muted">Each note is visible to its author and HR.</p>
      {peers.map((p) => {
        const author = agents.find((a) => a.id === p.reviewerId)!;
        return (
          <div className="cycle-peer-note" key={p.reviewerId}>
            <div className="cycle-person">
              <Avatar id={author.id} person={author} size={24} />
              <strong>{author.name}</strong>
            </div>
            {p.response ? (
              <>
                <p>{p.response.observation}</p>
                <small>Work reference · {p.response.reference}</small>
              </>
            ) : (
              <>
                <p className="muted">
                  {accepting
                    ? "Awaiting peer feedback"
                    : "No peer feedback submitted"}
                </p>
                {accepting &&
                  publicDemo &&
                  (writing === p.reviewerId ? (
                    <form
                      className="cycle-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const values = Object.fromEntries(
                          new FormData(e.currentTarget),
                        );
                        action.run(async () => {
                          await send("peer", {
                            ...values,
                            reviewerId: p.reviewerId,
                          });
                          setWriting(null);
                        });
                      }}
                    >
                      <label>
                        Peer observation
                        <textarea
                          name="observation"
                          required
                          maxLength={2400}
                          placeholder="What did you see, and what changed because of it?"
                        />
                      </label>
                      <label>
                        Peer work reference
                        <input name="reference" required maxLength={300} />
                      </label>
                      <div className="actions">
                        <button className="btn primary" disabled={action.busy}>
                          Send peer feedback
                        </button>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setWriting(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      className="text-btn"
                      onClick={() => setWriting(p.reviewerId)}
                    >
                      Try peer feedback as {author.name}
                    </button>
                  ))}
              </>
            )}
          </div>
        );
      })}
      {action.error}
    </section>
  );
}
