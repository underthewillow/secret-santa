import { useEffect, useState } from 'react';
import { api, type Me } from '../api';
import { Spinner } from '../components/Layout';
import { countdownLabel, formatBudget, formatExchangeDate } from '../lib/format';
import { personalLink } from '../lib/token';

interface Props {
  token: string;
  justCreated: boolean;
  onForget: () => void;
  onLoaded: (title: string) => void;
}

export function Participant({ token, justCreated, onForget, onLoaded }: Props) {
  const [data, setData] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    api
      .getMe(token)
      .then((me) => {
        if (cancelled) return;
        setData(me);
        onLoaded(me.settings.title);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [token, onLoaded]);

  if (error) {
    return (
      <div className="card stack">
        <h1>That link didn't work</h1>
        <p className="error">{error}</p>
        <button className="btn quiet" onClick={onForget}>
          Go to the home page
        </button>
      </div>
    );
  }

  if (!data) return <Spinner />;

  const { me, settings, giftee } = data;

  return (
    <div className="stack">
      {justCreated && <OrganizerLinkNotice token={token} />}

      <div>
        <h1>Hi, {me.name}!</h1>
        <div className="pills">
          <span className="pill red">Budget {formatBudget(settings.budgetCents)}</span>
          <span className="pill green">{formatExchangeDate(settings.exchangeDate)}</span>
          <span className="pill gold">{countdownLabel(settings.exchangeDate)}</span>
        </div>
      </div>

      <section className="card festive">
        {giftee ? (
          <>
            <p className="muted">This year you're the Secret Santa for</p>
            <p className="match-name">{giftee.name}</p>
            <p className="muted small">Shh! Keep it secret.</p>
          </>
        ) : (
          <>
            <h2>Names haven't been drawn yet</h2>
            <p className="muted">
              {me.isOrganizer
                ? "Once everyone's added, you'll draw names from your organizer tools."
                : "Check back soon. You'll find out who you're buying for right here."}
            </p>
          </>
        )}
      </section>

      {me.isOrganizer && (
        <section className="card">
          <h2>Organizer tools</h2>
          <p className="muted">
            Coming soon: adding family members, households and exclusions, drawing names, and
            seeing who's done shopping.
          </p>
        </section>
      )}

      <p className="center">
        <button className="btn quiet" onClick={onForget}>
          Not {me.name}? Forget this device
        </button>
      </p>
    </div>
  );
}

function OrganizerLinkNotice({ token }: { token: string }) {
  const link = personalLink(token, `${window.location.origin}${import.meta.env.BASE_URL}`);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="notice">
      <h2>You're the organizer! 🎄</h2>
      <p>
        This is your <strong>personal organizer link</strong>. Bookmark it or save it somewhere safe.
        It's the only way back in as organizer, and anyone with it can use your organizer tools.
      </p>
      <div className="link-box">{link}</div>
      <button className="btn" onClick={copy}>
        {copied ? 'Copied!' : 'Copy my link'}
      </button>
    </div>
  );
}
