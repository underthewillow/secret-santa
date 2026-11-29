import { useState, type FormEvent } from 'react';
import { adminApi, type Overview, type OverviewPerson } from '../../api';
import { allLinksText, copyText, linkFor, shareInvite } from '../../lib/share';
import { useRunner } from './useRunner';

interface Props {
  token: string;
  overview: Overview;
  reload: () => Promise<void>;
  onDrawCleared: () => void;
}

export function PeopleCard({ token, overview, reload, onDrawCleared }: Props) {
  const { participants, households } = overview;
  const { busy, error, run } = useRunner(reload);
  const [name, setName] = useState('');
  const [householdId, setHouseholdId] = useState('');
  const [allCopied, setAllCopied] = useState(false);

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const id = await run(() => adminApi.addPerson(token, name.trim(), householdId || null));
    if (id) setName('');
  }

  async function copyAll() {
    setAllCopied(await copyText(allLinksText(participants)));
  }

  return (
    <section className="card stack" aria-labelledby="people-heading">
      <div>
        <h2 id="people-heading">People ({participants.length})</h2>
        <p className="muted small">
          Send each person their own link. Use <strong>Share</strong> on your phone to text it, or{' '}
          <strong>Copy</strong> and paste it into a message.
        </p>
      </div>

      <ul className="people-list">
        {participants.map((p) => (
          <PersonRow
            key={p.id}
            token={token}
            person={p}
            households={households}
            reload={reload}
            onDrawCleared={onDrawCleared}
          />
        ))}
      </ul>

      <form onSubmit={add} className="stack add-person">
        <h3 className="section-label">Add someone</h3>
        <div className="field-row">
          <div>
            <label htmlFor="new-person">Name</label>
            <input
              id="new-person"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aunt Sue"
            />
          </div>
          <div>
            <label htmlFor="new-person-house">Household</label>
            <HouseholdSelect
              id="new-person-house"
              households={households}
              value={householdId}
              onChange={setHouseholdId}
            />
          </div>
        </div>
        {error && <p className="error">{error}</p>}
        <button className="btn" type="submit" disabled={busy || !name.trim()}>
          {busy ? 'Adding…' : 'Add person'}
        </button>
      </form>

      <HouseholdsEditor token={token} households={households} reload={reload} />

      {participants.length > 1 && (
        <p>
          <button type="button" className="btn quiet" onClick={copyAll}>
            {allCopied ? 'Copied all links ✓' : 'Copy everyone’s links as a list'}
          </button>
        </p>
      )}
    </section>
  );
}

function PersonRow({
  token,
  person,
  households,
  reload,
  onDrawCleared,
}: {
  token: string;
  person: OverviewPerson;
  households: Overview['households'];
  reload: () => Promise<void>;
  onDrawCleared: () => void;
}) {
  const { busy, error, run } = useRunner(reload);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(person.name);
  const [shareState, setShareState] = useState<string | null>(null);

  async function share() {
    const result = await shareInvite(person.name, person.token);
    setShareState(result === 'copied' ? 'Message copied ✓' : result === 'shared' ? 'Shared ✓' : null);
  }

  async function saveName(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await run(() => adminApi.updatePerson(token, person.id, name.trim(), person.householdId));
    setEditing(false);
  }

  async function remove() {
    const msg =
      `Remove ${person.name}? Their link will stop working.` +
      (person.inDraw ? '\n\nNames have been drawn, so the draw will be cleared and you’ll need to draw again.' : '');
    if (!window.confirm(msg)) return;
    const cleared = await run(() => adminApi.removePerson(token, person.id));
    if (cleared) onDrawCleared();
  }

  async function newLink() {
    if (
      !window.confirm(
        `Make a new link for ${person.name}? Their old link will stop working, so you’ll need to send them the new one.`,
      )
    )
      return;
    await run(() => adminApi.newLink(token, person.id));
  }

  return (
    <li className="person">
      <div className="person-top">
        {editing ? (
          <form onSubmit={saveName} className="row person-name-form">
            <input
              type="text"
              aria-label="Name"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
            <button className="btn small-btn" type="submit" disabled={busy}>
              Save
            </button>
          </form>
        ) : (
          <span className="person-name">
            {person.name}
            {person.isOrganizer && <span className="tag">you</span>}
          </span>
        )}
        <HouseholdSelect
          households={households}
          value={person.householdId ?? ''}
          ariaLabel={`Household for ${person.name}`}
          disabled={busy}
          onChange={(h) => run(() => adminApi.updatePerson(token, person.id, person.name, h || null))}
        />
      </div>

      <div className="person-actions">
        {person.isOrganizer ? (
          <button
            type="button"
            className="chip-btn primary"
            onClick={async () =>
              setShareState((await copyText(linkFor(person.token))) ? 'Copied ✓' : null)
            }
          >
            {shareState ?? 'Copy my link'}
          </button>
        ) : (
          <button type="button" className="chip-btn primary" onClick={share}>
            {shareState ?? 'Share link'}
          </button>
        )}
        <button
          type="button"
          className="chip-btn"
          onClick={() => {
            setName(person.name);
            setEditing((v) => !v);
          }}
        >
          {editing ? 'Cancel' : 'Rename'}
        </button>
        {!person.isOrganizer && (
          <>
            <button type="button" className="chip-btn" onClick={newLink} disabled={busy}>
              New link
            </button>
            <button type="button" className="chip-btn danger" onClick={remove} disabled={busy}>
              Remove
            </button>
          </>
        )}
      </div>
      {error && <p className="error">{error}</p>}
    </li>
  );
}

function HouseholdSelect({
  households,
  value,
  onChange,
  id,
  ariaLabel,
  disabled,
}: {
  households: Overview['households'];
  value: string;
  onChange: (id: string) => void;
  id?: string;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">No household</option>
      {households.map((h) => (
        <option key={h.id} value={h.id}>
          {h.name}
        </option>
      ))}
    </select>
  );
}

function HouseholdsEditor({
  token,
  households,
  reload,
}: {
  token: string;
  households: Overview['households'];
  reload: () => Promise<void>;
}) {
  const { busy, error, run } = useRunner(reload);
  const [name, setName] = useState('');

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const id = await run(() => adminApi.addHousehold(token, name.trim()));
    if (id) setName('');
  }

  async function rename(id: string, current: string) {
    const next = window.prompt('Rename household', current);
    if (next && next.trim() && next.trim() !== current) {
      await run(() => adminApi.renameHousehold(token, id, next.trim()));
    }
  }

  async function remove(id: string, hName: string) {
    if (window.confirm(`Delete the household “${hName}”? People in it will have no household.`)) {
      await run(() => adminApi.deleteHousehold(token, id));
    }
  }

  return (
    <div className="stack households">
      <div>
        <h3 className="section-label">Households</h3>
        <p className="muted small">
          People in the same household never draw each other. Make one for each home, then pick it
          for each person above.
        </p>
      </div>
      {households.length > 0 && (
        <ul className="chip-list">
          {households.map((h) => (
            <li key={h.id} className="house-chip">
              <button type="button" className="house-name" onClick={() => rename(h.id, h.name)} title="Rename">
                {h.name}
              </button>
              <button
                type="button"
                className="house-remove"
                onClick={() => remove(h.id, h.name)}
                aria-label={`Delete household ${h.name}`}
                title="Delete"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="row">
        <input
          type="text"
          aria-label="New household name"
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. The Smiths"
        />
        <button className="btn small-btn" type="submit" disabled={busy || !name.trim()}>
          Add
        </button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
