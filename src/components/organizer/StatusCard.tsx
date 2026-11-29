import type { Overview } from '../../api';

/** Who has opened their link, made a wish list and finished shopping. Never shows matches. */
export function StatusCard({ overview }: { overview: Overview }) {
  const { participants, settings } = overview;
  const drawn = settings.drawnAt !== null;
  const inDraw = participants.filter((p) => p.inDraw);
  const doneCount = inDraw.filter((p) => p.doneShopping).length;
  const openedCount = participants.filter((p) => (drawn ? p.openedSinceDraw : p.lastSeenAt)).length;
  const listCount = participants.filter((p) => p.wishlistCount > 0).length;

  return (
    <section className="card stack" aria-labelledby="status-heading">
      <div>
        <h2 id="status-heading">Status board</h2>
        <div className="pills">
          <span className="pill green">
            {openedCount}/{participants.length} opened {drawn ? 'since the draw' : 'their link'}
          </span>
          <span className="pill gold">
            {listCount}/{participants.length} have a wish list
          </span>
          {drawn && (
            <span className="pill red">
              {doneCount}/{inDraw.length} done shopping
            </span>
          )}
        </div>
      </div>

      <ul className="status-list">
        {participants.map((p) => {
          const opened = drawn ? p.openedSinceDraw : p.lastSeenAt !== null;
          return (
            <li key={p.id} className="status-row">
              <span className="status-name">{p.name}</span>
              <span className="status-chips">
                <Chip on={opened} label={opened ? 'Opened' : 'Not opened'} />
                <Chip
                  on={p.wishlistCount > 0}
                  label={p.wishlistCount > 0 ? `${p.wishlistCount} wish${p.wishlistCount === 1 ? '' : 'es'}` : 'No wishes'}
                />
                {drawn && (
                  <Chip
                    on={p.doneShopping}
                    label={!p.inDraw ? 'Not in draw' : p.doneShopping ? 'Done shopping' : 'Shopping'}
                  />
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Chip({ on, label }: { on: boolean; label: string }) {
  return (
    <span className={`status-chip${on ? ' on' : ''}`}>
      <span aria-hidden="true">{on ? '✓' : '○'}</span> {label}
    </span>
  );
}
