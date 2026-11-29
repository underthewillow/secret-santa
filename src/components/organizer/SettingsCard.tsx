import { useEffect, useState, type FormEvent } from 'react';
import { adminApi, type Overview } from '../../api';
import { useRunner } from './useRunner';

interface Props {
  token: string;
  settings: Overview['settings'];
  reload: () => Promise<void>;
}

export function SettingsCard({ token, settings, reload }: Props) {
  const [title, setTitle] = useState(settings.title);
  const [budget, setBudget] = useState(String(settings.budgetCents / 100));
  const [date, setDate] = useState(settings.exchangeDate);
  const [saved, setSaved] = useState(false);
  const { busy, error, setError, run } = useRunner(reload);

  // Pick up changes made elsewhere (e.g. starting a new year).
  useEffect(() => {
    setTitle(settings.title);
    setBudget(String(settings.budgetCents / 100));
    setDate(settings.exchangeDate);
  }, [settings.title, settings.budgetCents, settings.exchangeDate]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    const dollars = Number(budget);
    if (!title.trim()) return setError('Give your Secret Santa a name.');
    if (!Number.isFinite(dollars) || dollars < 0 || dollars > 10000) {
      return setError('Enter a budget in dollars, like 50.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Pick the exchange date.');
    const ok = await run(() =>
      adminApi.updateSettings(token, title.trim(), Math.round(dollars * 100), date),
    );
    if (ok !== undefined) setSaved(true);
  }

  return (
    <section className="card stack" aria-labelledby="settings-heading">
      <h2 id="settings-heading">Settings for {settings.year}</h2>
      <form onSubmit={save} className="stack">
        <div>
          <label htmlFor="set-title">Name</label>
          <input
            id="set-title"
            type="text"
            maxLength={60}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="field-row">
          <div>
            <label htmlFor="set-budget">Budget ($)</label>
            <input
              id="set-budget"
              type="number"
              inputMode="decimal"
              min={0}
              max={10000}
              step="any"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="set-date">Exchange date</label>
            <input
              id="set-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>
        {error && <p className="error">{error}</p>}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Saving…' : saved ? 'Saved ✓' : 'Save settings'}
        </button>
      </form>
    </section>
  );
}
