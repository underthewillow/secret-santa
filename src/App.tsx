import { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Participant } from './pages/Participant';
import { forgetToken, rememberToken, savedToken, tokenFromHash } from './lib/token';

function currentToken(): string | null {
  return tokenFromHash(window.location.hash) ?? savedToken();
}

export function App() {
  const [token, setToken] = useState<string | null>(currentToken);
  const [justCreated, setJustCreated] = useState(false);
  const [title, setTitle] = useState('Secret Santa');

  useEffect(() => {
    const onHash = () => setToken(currentToken());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (token) rememberToken(token);
  }, [token]);

  useEffect(() => {
    document.title = title;
  }, [title]);

  const handleSetupComplete = useCallback((t: string) => {
    setJustCreated(true);
    window.location.hash = `t=${t}`;
    setToken(t);
  }, []);

  const handleOpenLink = useCallback((t: string) => {
    window.location.hash = `t=${t}`;
    setToken(t);
  }, []);

  const handleForget = useCallback(() => {
    forgetToken();
    history.replaceState(null, '', window.location.pathname);
    setJustCreated(false);
    setToken(null);
  }, []);

  return (
    <Layout title={title}>
      {token ? (
        <Participant
          token={token}
          justCreated={justCreated}
          onForget={handleForget}
          onLoaded={setTitle}
        />
      ) : (
        <Home onSetupComplete={handleSetupComplete} onOpenLink={handleOpenLink} />
      )}
    </Layout>
  );
}
