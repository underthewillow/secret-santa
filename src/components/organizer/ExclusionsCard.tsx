import { useState, type FormEvent } from 'react';
import { adminApi, type Overview } from '../../api';
import { useRunner } from './useRunner';

interface Props {
  token: string;
  overview: Overview;
  reload: () => Promise<void>;
}

export function ExclusionsCard({ token, overview, reload }: Props) {
  const { participants, exclusions } = overview;
  const { busy, error, setError, run } = useRunner(reload);
  const [a, setA] = useState('');
  const [b, setB] = useState('');

  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name ?? '?';
  const sameHousehold = (x: string, y: string) => {
    const hx = participants.find((p) => p.id === x)?.householdId;
    const hy = participants.find((p) => p.id === y)?.householdId;
    return !!hx && hx === hy;
  };

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!a || !b) return setError('Pick two people.');
    if (a === b) return setError('Pick two different people.');
    if (sameHousehold(a, b)) {
      return setError('They’re already in the same household, so they’ll never draw each other.');
    }
    const ok = await run(() => adminApi.setExclusion(token, a, b, true));
    if (ok !== undefined) {
      setA('');
      setB('');
    }
  }

  return (
    <section className="card stack" aria-labelledby="exclusions-heading">
      <div>
        <h2 id="exclusions-heading">Pairs to keep apart</h2>
        <p className="muted small">
          Households are already kept apart. Add a pair here for anyone else who shouldn’t draw each
          other, like a couple who live apart.
        </p>
      </div>

      {exclusions.length > 0 ? (
        <ul className="chip-list">
          {exclusions.map((x) => (
            <li key={`${x.aId}-${x.bId}`} className="house-chip">
              <span className="house-name static">
                {nameOf(x.aId)} ↔ {nameOf(x.bId)}
              </span>
              <button
                type="button"
                className="house-remove"
                aria-label={`Remove rule for ${nameOf(x.aId)} and ${nameOf(x.bId)}`}
                title="Remove"
                disabled={busy}
                onClick={() => run(() => adminApi.setExclusion(token, x.aId, x.bId, false))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted wish-empty">No extra rules yet.</p>
      )}

      {participants.length >= 2 && (
        <form onSubmit={add} className="stack">
          <div className="field-row">
            <PersonSelect label="Person" value={a} onChange={setA} people={participants} />
            <PersonSelect label="Shouldn’t draw" value={b} onChange={setB} people={participants} />
          </div>
          {error && <p className="error">{error}</p>}
          <button className="btn" type="submit" disabled={busy || !a || !b}>
            Keep them apart
          </button>
        </form>
      )}
    </section>
  );
}

function PersonSelect({
  label,
  value,
  onChange,
  people,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  people: Overview['participants'];
}) {
  const id = `excl-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose…</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  );
}
