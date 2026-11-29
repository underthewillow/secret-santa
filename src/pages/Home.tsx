import { useEffect, useState } from 'react';
import { api } from '../api';
import { Spinner } from '../components/Layout';
import { Setup } from './Setup';

/** Shown when someone opens the site without a personal link. */
export function Home({ onSetupComplete }: { onSetupComplete: (token: string) => void }) {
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
    <div className="card festive stack center">
      <h1>Ho ho hold on!</h1>
      <p className="lede">
        To see who you're buying for, open the <strong>personal link</strong> the organizer sent you.
      </p>
      <p className="muted small">
        Your link is just for you. It works without a password, so please don't share it.
      </p>
    </div>
  );
}
