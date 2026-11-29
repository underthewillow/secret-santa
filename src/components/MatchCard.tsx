import { useState } from 'react';
import { api, type Me } from '../api';
import { Chat } from './Chat';
import { WishList } from './WishList';

interface Props {
  token: string;
  data: Me;
  /** Newest reply from the giftee already seen before this visit. */
  newSince: string | null;
  onChanged: () => Promise<void>;
}

export function MatchCard({ token, data, newSince, onChanged }: Props) {
  const { giftee, me } = data;

  if (!giftee) {
    return (
      <section className="card festive">
        <h2>Names haven't been drawn yet</h2>
        <p className="muted">
          {me.isOrganizer
            ? "Once everyone's added, you'll draw names from your organizer tools."
            : "Check back soon. You'll find out who you're buying for right here."}
        </p>
        <p className="muted small">In the meantime, add some ideas to your own wish list below.</p>
      </section>
    );
  }

  const firstName = giftee.name.split(' ')[0];

  return (
    <section className="card festive stack" aria-labelledby="match-heading">
      <div>
        <p className="muted" id="match-heading">
          This year you're the Secret Santa for
        </p>
        <p className="match-name">{giftee.name}</p>
        <p className="muted small">Shh! Keep it secret.</p>
      </div>

      <div>
        <h3 className="section-label">{firstName}'s wish list</h3>
        <WishList
          items={giftee.wishlist}
          empty={`${firstName} hasn't added any ideas yet. Check back later, or ask below.`}
        />
      </div>

      <div id="giftee-chat">
        <h3 className="section-label">Ask {firstName} anonymously</h3>
        <Chat
          messages={data.chatWithGiftee}
          otherLabel={firstName}
          newSince={newSince}
          emptyText={`Not sure what to get? Ask ${firstName} a question. They'll only see it's from "Your Secret Santa".`}
          placeholder={`Ask ${firstName} something…`}
          hint="Don't sign your name!"
          onSend={async (body) => {
            await api.sendMessage(token, 'giftee', body);
            await onChanged();
          }}
        />
      </div>

      <DoneShopping token={token} done={data.doneShopping} onChanged={onChanged} />
    </section>
  );
}

function DoneShopping({
  token,
  done,
  onChanged,
}: {
  token: string;
  done: boolean;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle(next: boolean) {
    setBusy(true);
    setError(null);
    try {
      await api.setDoneShopping(token, next);
      await onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label className={`check-card${done ? ' checked' : ''}`}>
        <input
          type="checkbox"
          checked={done}
          disabled={busy}
          onChange={(e) => toggle(e.target.checked)}
        />
        <span className="check-box" aria-hidden="true">
          {done ? '✓' : ''}
        </span>
        <span>
          <strong>{done ? 'Done shopping!' : "I'm done shopping"}</strong>
          <span className="muted small check-hint">
            {done
              ? 'Nice work. The organizer can see you’re all set. Untick if plans change.'
              : 'Tick this once your gift is bought, so the organizer knows.'}
          </span>
        </span>
      </label>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
