import { useState, type FormEvent } from 'react';
import { api, type WishItem } from '../api';
import { normalizeUserUrl } from '../lib/links';
import { WishList } from './WishList';

const MAX_ITEMS = 30;

interface Props {
  token: string;
  items: WishItem[];
  onChanged: () => Promise<void>;
}

export function MyWishList({ token, items, onChanged }: Props) {
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    const idea = text.trim();
    if (!idea) {
      setError('Type a gift idea first.');
      return;
    }
    let url: string | null;
    try {
      url = normalizeUserUrl(link);
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.addWishItem(token, idea, url);
      await onChanged();
      setText('');
      setLink('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setRemoving(id);
    setError(null);
    try {
      await api.deleteWishItem(token, id);
      await onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRemoving(null);
    }
  }

  const full = items.length >= MAX_ITEMS;

  return (
    <section className="card stack" aria-labelledby="my-list-heading">
      <div>
        <h2 id="my-list-heading">My wish list</h2>
        <p className="muted small">Only your Secret Santa can see this.</p>
      </div>

      <WishList
        items={items}
        empty="Nothing here yet. Add a few ideas to help your Secret Santa!"
        action={(item) =>
          item.id && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => remove(item.id!)}
              disabled={removing === item.id}
              aria-label={`Remove ${item.text}`}
              title="Remove"
            >
              ×
            </button>
          )
        }
      />

      {full ? (
        <p className="muted small">Your list is full ({MAX_ITEMS} ideas). Remove one to add another.</p>
      ) : (
        <form onSubmit={add} className="stack wish-form">
          <div>
            <label htmlFor="wish-text">Gift idea</label>
            <input
              id="wish-text"
              type="text"
              maxLength={200}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="e.g. Cozy wool socks, size M"
            />
          </div>
          <div>
            <label htmlFor="wish-link">
              Link <span className="muted small">(optional)</span>
            </label>
            <input
              id="wish-link"
              type="text"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={500}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Paste a link to the item"
            />
          </div>
          {error && <p className="error">{error}</p>}
          <button className="btn block" type="submit" disabled={busy}>
            {busy ? 'Adding…' : 'Add to my list'}
          </button>
        </form>
      )}
      {full && error && <p className="error">{error}</p>}
    </section>
  );
}
