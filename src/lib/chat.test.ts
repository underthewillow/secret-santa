import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '../api';
import { formatMessageTime } from './format';
import { countUnread, latestFromOther } from './unread';

const msgs: ChatMessage[] = [
  { fromMe: true, body: 'What size are you?', at: '2026-11-29T10:00:00Z' },
  { fromMe: false, body: 'Medium!', at: '2026-11-29T11:00:00Z' },
  { fromMe: false, body: 'Thanks Santa', at: '2026-11-29T12:00:00Z' },
];

describe('unread messages', () => {
  it('counts only messages from the other person', () => {
    expect(countUnread(msgs, null)).toBe(2);
  });
  it('counts only messages newer than the last one seen', () => {
    expect(countUnread(msgs, '2026-11-29T11:00:00Z')).toBe(1);
    expect(countUnread(msgs, '2026-11-29T12:00:00Z')).toBe(0);
  });
  it('finds the newest message from the other person', () => {
    expect(latestFromOther(msgs)).toBe('2026-11-29T12:00:00Z');
    expect(latestFromOther([msgs[0]])).toBeNull();
  });
});

describe('formatMessageTime', () => {
  const now = new Date(2026, 10, 29, 15, 30);
  it('uses relative times for recent messages', () => {
    expect(formatMessageTime(new Date(2026, 10, 29, 15, 29, 45).toISOString(), now)).toBe('Just now');
    expect(formatMessageTime(new Date(2026, 10, 29, 15, 10).toISOString(), now)).toBe('20 min ago');
  });
  it('uses the clock time earlier today', () => {
    expect(formatMessageTime(new Date(2026, 10, 29, 9, 5).toISOString(), now)).toBe('9:05 AM');
  });
  it('says Yesterday, then a date', () => {
    expect(formatMessageTime(new Date(2026, 10, 28, 20, 0).toISOString(), now)).toBe('Yesterday');
    expect(formatMessageTime(new Date(2026, 10, 20, 20, 0).toISOString(), now)).toBe('Nov 20');
  });
});
