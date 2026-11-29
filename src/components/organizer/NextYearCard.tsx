import { adminApi, type Overview } from '../../api';
import { useRunner } from './useRunner';

interface Props {
  token: string;
  overview: Overview;
  reload: () => Promise<void>;
}

export function NextYearCard({ token, overview, reload }: Props) {
  const { busy, error, run } = useRunner(reload);
  const { year } = overview.settings;
  const next = year + 1;

  async function start() {
    if (
      !window.confirm(
        `Start Secret Santa ${next}?\n\nPeople, households and rules stay. Wish lists and messages start fresh, and nobody will have a match until you draw again. ${year}'s pairs are remembered so they won't repeat.`,
      )
    )
      return;
    await run(() => adminApi.startNewYear(token));
  }

  return (
    <details className="card next-year">
      <summary>
        <h2>Next year</h2>
      </summary>
      <div className="stack">
        <p className="muted">
          After the gift exchange, start {next}. Everyone keeps the same link, and the draw will avoid
          giving anyone the same person as {year}.
        </p>
        {overview.pastYears.length > 0 && (
          <p className="muted small">Remembered years: {overview.pastYears.join(', ')}</p>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn quiet-outline" onClick={start} disabled={busy}>
          {busy ? 'Starting…' : `Start Secret Santa ${next}`}
        </button>
      </div>
    </details>
  );
}
