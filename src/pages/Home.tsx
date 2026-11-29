import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { Spinner } from '../components/Layout';
import { tokenFromPasted } from '../lib/token';
import { Setup } from './Setup';

interface Props {
  onSetupComplete: (token: string) => void;
  onOpenLink: (token: string) => void;
}

/** Shown when someone opens the site without a personal link. */
export function Home({ onSetupComplete, onOpenLink }: Props) {
  const [setUp, setSetUp] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .isSetUp()
      .then(setSetUp)
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) {
    return (
      <div className="card">
        <h1>Hmm, the North Pole isn't answering</h1>
        <p className="error">{error}</p>
        <p className="muted">Check your internet connection and refresh the page.</p>
      </div>
    );
  }

  if (setUp === null) return <Spinner />;

  if (!setUp) return <Setup onComplete={onSetupComplete} />;

  return (
    <div className="stack">
      <div className="card festive stack center">
        <h1>Ho ho hold on!</h1>
        <p className="lede">
          To see who you're buying for, open the <strong>personal link</strong> the organizer sent you.
        </p>
        <p className="muted small">
          Your link is just for you. It works without a password, so please don't share it.
        </p>
      </div>
      <PasteLink onOpenLink={onOpenLink} />
    </div>
  );
}

/** For Home Screen apps (and anyone else) that lost their link: paste it back in. */
function PasteLink({ onOpenLink }: { onOpenLink: (token: string) => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const token = tokenFromPasted(text);
    if (!token) {
      setError("That doesn't look like a Secret Santa link. Copy the whole link from the message you were sent.");
      return;
    }
    setError(null);
    onOpenLink(token);
  }

  return (
    <form onSubmit={submit} className="card stack">
      <div>
        <h2>Have your link?</h2>
        <p className="muted small">
          If you opened this from your Home Screen, copy your link from the message you were sent and
          paste it here.
        </p>
      </div>
      <div className="row">
        <input
          type="text"
          aria-label="Your personal link"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste your link"
        />
        <button className="btn small-btn" type="submit" disabled={!text.trim()}>
          Open
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
