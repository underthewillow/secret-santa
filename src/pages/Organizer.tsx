import { useCallback, useEffect, useState } from 'react';
import { adminApi, type Overview } from '../api';
import { Spinner } from '../components/Layout';
import { DrawCard } from '../components/organizer/DrawCard';
import { ExclusionsCard } from '../components/organizer/ExclusionsCard';
import { NextYearCard } from '../components/organizer/NextYearCard';
import { PeopleCard } from '../components/organizer/PeopleCard';
import { SettingsCard } from '../components/organizer/SettingsCard';
import { StatusCard } from '../components/organizer/StatusCard';

interface Props {
  token: string;
  /** Called after any change, so the organizer's own page stays in sync. */
  onChanged: () => Promise<void>;
}

export function Organizer({ token, onChanged }: Props) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drawCleared, setDrawCleared] = useState(false);

  const reload = useCallback(async () => {
    // Refresh the organizer's own page first: it also records that they've
    // looked since the draw, so the status board below is accurate.
    await onChanged().catch(() => {});
    const o = await adminApi.overview(token);
    setOverview(o);
    if (o.settings.drawnAt) setDrawCleared(false);
  }, [token, onChanged]);

  useEffect(() => {
    adminApi
      .overview(token)
      .then(setOverview)
      .catch((e: Error) => setError(e.message));
  }, [token]);

  if (error) return <p className="error">{error}</p>;
  if (!overview) return <Spinner />;

  const drawn = overview.settings.drawnAt !== null;

  return (
    <div className="stack">
      <DrawCard token={token} overview={overview} reload={reload} drawClearedNotice={drawCleared} />
      {drawn && <StatusCard overview={overview} />}
      <PeopleCard
        token={token}
        overview={overview}
        reload={reload}
        onDrawCleared={() => setDrawCleared(true)}
      />
      <ExclusionsCard token={token} overview={overview} reload={reload} />
      {!drawn && <StatusCard overview={overview} />}
      <SettingsCard token={token} settings={overview.settings} reload={reload} />
      <NextYearCard token={token} overview={overview} reload={reload} />
    </div>
  );
}
