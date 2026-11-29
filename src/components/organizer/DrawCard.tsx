import { useState } from 'react';
import { adminApi, type Overview } from '../../api';
import { useRunner } from './useRunner';

interface Props {
  token: string;
  overview: Overview;
  reload: () => Promise<void>;
  drawClearedNotice: boolean;
}

export function DrawCard({ token, overview, reload, drawClearedNotice }: Props) {
  const { busy, error, run } = useRunner(reload);
  const [result, setResult] = useState<{ repeatsFromLastYear: boolean } | null>(null);
  const { participants, settings } = overview;
  const drawn = settings.drawnAt !== null;
  const notInDraw = drawn ? participants.filter((p) => !p.inDraw) : [];
  const tooFew = participants.length < 3;

  async function draw() {
    const msg = drawn
      ? 'Redo the draw? Everyone gets a new match. This year’s anonymous messages and done-shopping ticks will be cleared.'
      : `Draw names for ${participants.length} people now? Everyone can see their match as soon as it’s done.`;
    if (!window.confirm(msg)) return;
    setResult(null);
    const r = await run(() => adminApi.draw(token));
    if (r) setResult(r);
  }

  async function clear() {
    if (
      !window.confirm(
        'Undo the draw? Nobody will have a match until you draw again, and this year’s messages and done-shopping ticks will be cleared.',
      )
    )
      return;
    setResult(null);
    await run(() => adminApi.clearDraw(token));
  }

  return (
    <section className="card festive stack" aria-labelledby="draw-heading">
      <div>
        <h2 id="draw-heading">{drawn ? 'Names are drawn 🎁' : 'Draw names'}</h2>
        {drawn ? (
          <p className="muted">
            Drawn {new Date(settings.drawnAt!).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.
            Nobody can see who has whom here, including you.
          </p>
        ) : (
          <p className="muted">
            When everyone’s added and the rules look right, draw names. Each person sees only their
            own match.
          </p>
        )}
      </div>

      {drawClearedNotice && !drawn && (
        <p className="notice">Someone was removed, so the draw was cleared. Draw again when you’re ready.</p>
      )}

      {notInDraw.length > 0 && (
        <p className="notice">
          <strong>{notInDraw.map((p) => p.name).join(', ')}</strong>{' '}
          {notInDraw.length === 1 ? 'was' : 'were'} added after the draw. Redo the draw to include{' '}
          {notInDraw.length === 1 ? 'them' : 'everyone'}.
        </p>
      )}

      {result && (
        <p className="notice" role="status">
          🎉 Names drawn! Now send everyone their link from the People list.
          {result.repeatsFromLastYear &&
            ' Avoiding every one of last year’s pairs wasn’t possible this time, so some may repeat.'}
        </p>
      )}

      {tooFew && <p className="muted small">Add at least 3 people to draw names.</p>}
      {error && <p className="error">{error}</p>}

      <div className="row wrap">
        <button className="btn" onClick={draw} disabled={busy || tooFew}>
          {busy ? 'Drawing…' : drawn ? 'Redo the draw' : 'Draw names'}
        </button>
        {drawn && (
          <button className="btn quiet" onClick={clear} disabled={busy}>
            Undo draw
          </button>
        )}
      </div>
    </section>
  );
}
