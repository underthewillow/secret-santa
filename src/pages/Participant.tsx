import { useCallback, useEffect, useState } from 'react';
import { api, type Me } from '../api';
import { HomeScreenTip } from '../components/HomeScreenTip';
import { Spinner } from '../components/Layout';
import { MatchCard } from '../components/MatchCard';
import { MyWishList } from '../components/MyWishList';
import { SantaChat } from '../components/SantaChat';
import { Organizer } from './Organizer';
import { countdownLabel, formatBudget, formatExchangeDate } from '../lib/format';
import { personalLink } from '../lib/token';
import { countUnread, latestFromOther, readLastSeen, writeLastSeen } from '../lib/unread';

const REFRESH_MS = 30_000;

type Thread = 'giftee' | 'santa';
type SeenAt = Record<Thread, string | null>;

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

  // Re-fetch after a change, without flashing the loading spinner.
  const refresh = useCallback(async () => {
    setData(await api.getMe(token));
  }, [token]);
  const [tab, setTab] = useState<'me' | 'organizer'>(justCreated ? 'organizer' : 'me');

  // Keep messages fresh: re-check every 30 seconds while the page is visible,
  // and right away when someone comes back to the tab.
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible') refresh().catch(() => {});
    };
    const id = window.setInterval(tick, REFRESH_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [refresh]);

  // What this device had already seen before this visit (read once per load).
  const [seenBefore, setSeenBefore] = useState<SeenAt | null>(null);
  const year = data?.settings.year;
  useEffect(() => {
    if (year === undefined) return;
    setSeenBefore({
      giftee: readLastSeen(token, year, 'giftee'),
      santa: readLastSeen(token, year, 'santa'),
    });
  }, [token, year]);

  // Everything on screen now counts as seen for the next visit.
  useEffect(() => {
    if (!data) return;
    const y = data.settings.year;
    const g = latestFromOther(data.chatWithGiftee);
    const s = latestFromOther(data.chatWithSanta);
    if (g) writeLastSeen(token, y, 'giftee', g);
    if (s) writeLastSeen(token, y, 'santa', s);
  }, [data, token]);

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

  if (!data || !seenBefore) return <Spinner />;

  const { me, settings } = data;
  const inDraw = data.giftee !== null;
  const unreadFromGiftee = countUnread(data.chatWithGiftee, seenBefore.giftee);
  const unreadFromSanta = countUnread(data.chatWithSanta, seenBefore.santa);

  return (
    <div className="stack">
      {justCreated && <OrganizerLinkNotice token={token} />}
      {!justCreated && <HomeScreenTip />}

      <div>
        <h1>Hi, {me.name}!</h1>
        <div className="pills">
          <span className="pill red">Budget {formatBudget(settings.budgetCents)}</span>
          <span className="pill green">{formatExchangeDate(settings.exchangeDate)}</span>
          <span className="pill gold">{countdownLabel(settings.exchangeDate)}</span>
        </div>
      </div>

      {me.isOrganizer && (
        <div className="tabs" role="tablist" aria-label="View">
          <button
            role="tab"
            aria-selected={tab === 'me'}
            className={`tab${tab === 'me' ? ' active' : ''}`}
            onClick={() => setTab('me')}
          >
            My Secret Santa
          </button>
          <button
            role="tab"
            aria-selected={tab === 'organizer'}
            className={`tab${tab === 'organizer' ? ' active' : ''}`}
            onClick={() => setTab('organizer')}
          >
            Organizer tools
          </button>
        </div>
      )}

      {me.isOrganizer && tab === 'organizer' ? (
        <Organizer token={token} onChanged={refresh} />
      ) : (
        <>
      {(unreadFromSanta > 0 || unreadFromGiftee > 0) && (
        <div className="notice new-messages" role="status">
          <strong>💬 You have new messages!</strong>
          <div className="pills">
            {unreadFromSanta > 0 && (
              <button className="pill red pill-btn" onClick={() => scrollToId('santa-chat')}>
                {unreadFromSanta} from your Secret Santa
              </button>
            )}
            {unreadFromGiftee > 0 && data.giftee && (
              <button className="pill green pill-btn" onClick={() => scrollToId('giftee-chat')}>
                {unreadFromGiftee} from {data.giftee.name.split(' ')[0]}
              </button>
            )}
          </div>
        </div>
      )}

      <MatchCard token={token} data={data} newSince={seenBefore.giftee} onChanged={refresh} />

      {inDraw && (
        <SantaChat
          token={token}
          messages={data.chatWithSanta}
          newSince={seenBefore.santa}
          onChanged={refresh}
        />
      )}

      <MyWishList token={token} items={data.myWishlist} onChanged={refresh} />
        </>
      )}

      <p className="center">
        <button className="btn quiet" onClick={onForget}>
          Not {me.name}? Forget this device
        </button>
      </p>
    </div>
  );
}

// Scrolls without touching the URL fragment, which holds the personal token.
function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
