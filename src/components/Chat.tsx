import { useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ChatMessage } from '../api';
import { formatMessageTime } from '../lib/format';

const MAX_LENGTH = 500;

interface Props {
  messages: ChatMessage[];
  /** How the other person is shown, e.g. "Your Secret Santa" or "Grandma". */
  otherLabel: string;
  emptyText: string;
  placeholder: string;
  hint?: string;
  /** Messages from the other person newer than this are marked "New". */
  newSince: string | null;
  onSend: (body: string) => Promise<void>;
}

export function Chat({ messages, otherLabel, emptyText, placeholder, hint, newSince, onSend }: Props) {
  const seen = newSince ? Date.parse(newSince) : -Infinity;
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSend(body);
      setDraft('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Ctrl/Cmd + Enter sends; plain Enter makes a new line.
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void send();
  }

  return (
    <div className="chat">
      {messages.length === 0 ? (
        <p className="muted wish-empty">{emptyText}</p>
      ) : (
        <ol className="chat-log" aria-live="polite">
          {messages.map((m, i) => (
            <li key={`${m.at}-${i}`} className={`bubble ${m.fromMe ? 'mine' : 'theirs'}`}>
              <span className="bubble-who">
                {m.fromMe ? 'You' : otherLabel}
                {!m.fromMe && Date.parse(m.at) > seen && <span className="new-tag">New</span>}
              </span>
              <span className="bubble-body">{m.body}</span>
              <time className="bubble-time" dateTime={m.at}>
                {formatMessageTime(m.at)}
              </time>
            </li>
          ))}
        </ol>
      )}

      <form onSubmit={send} className="chat-form">
        <textarea
          rows={2}
          maxLength={MAX_LENGTH}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label={placeholder}
        />
        <button className="btn" type="submit" disabled={busy || !draft.trim()}>
          {busy ? 'Sending…' : 'Send'}
        </button>
      </form>
      {hint && <p className="muted small chat-hint">{hint}</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
