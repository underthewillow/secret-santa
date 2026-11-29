import { useCallback, useState } from 'react';

/**
 * Runs an organizer action, then reloads the overview. Tracks busy and error
 * state so each card can show its own spinner text and error message.
 */
export function useRunner(reload: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
      setBusy(true);
      setError(null);
      try {
        const result = await action();
        await reload();
        return result;
      } catch (e) {
        setError((e as Error).message);
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [reload],
  );

  return { busy, error, setError, run };
}
