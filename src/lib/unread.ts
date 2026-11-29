import type { ChatMessage } from '../api';

// Remembers, per person and thread, the newest message from the other side
// that this device has already shown, so we can flag new ones.

function key(token: string, year: number, thread: string): string {
  // Only a short fingerprint of the token is used in the storage key.
  return `secret-santa-seen:${year}:${thread}:${token.slice(0, 8)}`;
}

export function countUnread(messages: ChatMessage[], lastSeenAt: string | null): number {
  const seen = lastSeenAt ? Date.parse(lastSeenAt) : -Infinity;
  return messages.filter((m) => !m.fromMe && Date.parse(m.at) > seen).length;
}

export function latestFromOther(messages: ChatMessage[]): string | null {
  const theirs = messages.filter((m) => !m.fromMe);
  return theirs.length ? theirs[theirs.length - 1].at : null;
}

export function readLastSeen(token: string, year: number, thread: string): string | null {
  try {
    return localStorage.getItem(key(token, year, thread));
  } catch {
    return null;
  }
}

export function writeLastSeen(token: string, year: number, thread: string, at: string): void {
  try {
    localStorage.setItem(key(token, year, thread), at);
  } catch {
    /* ignore */
  }
}
