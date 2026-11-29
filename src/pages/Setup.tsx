import { useState, type FormEvent } from 'react';
import { api } from '../api';

/** One-time setup: the first person here becomes the organizer. */
export function Setup({ onComplete }: { onComplete: (token: string) => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter your name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const token = await api.setupOrganizer(trimmed);
      onComplete(token);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="card festive stack">
      <h1>Let's get this Secret Santa started</h1>
      <p className="lede">
        You'll be the <strong>organizer</strong>: you'll add the family, set the rules and draw names.
        You can join the draw too, and the app will never show you who has whom.
      </p>
      <form onSubmit={submit} className="stack">
        <div>
          <label htmlFor="organizer-name">Your name</label>
          <input
            id="organizer-name"
            type="text"
            autoComplete="given-name"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Alex"
          />
        </div>
        {error && <p className="error">{error}</p>}
        <button className="btn block" type="submit" disabled={busy}>
          {busy ? 'Setting up…' : 'Become the organizer'}
        </button>
      </form>
    </div>
  );
}
