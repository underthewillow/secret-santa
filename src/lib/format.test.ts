import { describe, expect, it } from 'vitest';
import { countdownLabel, daysUntil, formatBudget } from './format';
import { personalLink, tokenFromHash, tokenFromPasted } from './token';

describe('formatBudget', () => {
  it('shows whole dollars without cents', () => {
    expect(formatBudget(5000)).toBe('$50');
  });
  it('shows cents when needed', () => {
    expect(formatBudget(4999)).toBe('$49.99');
  });
});

describe('daysUntil / countdownLabel', () => {
  const morning = new Date(2026, 10, 29, 9, 0); // Nov 29, 9am local
  const lateNight = new Date(2026, 11, 23, 23, 59); // Dec 23, 11:59pm local

  it('counts calendar days, ignoring time of day', () => {
    expect(daysUntil('2026-12-24', morning)).toBe(25);
    expect(daysUntil('2026-12-24', lateNight)).toBe(1);
  });
  it('labels the countdown', () => {
    expect(countdownLabel('2026-12-24', morning)).toBe('25 days to go');
    expect(countdownLabel('2026-12-24', lateNight)).toBe('Tomorrow!');
    expect(countdownLabel('2026-12-23', lateNight)).toBe('Today!');
    expect(countdownLabel('2026-12-20', lateNight)).toBe('Hope it was merry!');
  });
});

describe('tokens', () => {
  const token = 'Abc123_-xyzXYZ987654321Q';
  it('reads the token from the URL fragment', () => {
    expect(tokenFromHash(`#t=${token}`)).toBe(token);
  });
  it('ignores missing or malformed tokens', () => {
    expect(tokenFromHash('')).toBeNull();
    expect(tokenFromHash('#t=short')).toBeNull();
    expect(tokenFromHash('#t=<script>alert(1)</script>')).toBeNull();
  });
  it('finds the token in a pasted link, a whole message, or on its own', () => {
    expect(tokenFromPasted(`https://example.com/secret-santa/#t=${token}`)).toBe(token);
    expect(tokenFromPasted(`Hi Sam! Here's your link:\nhttps://example.com/secret-santa/#t=${token}`)).toBe(token);
    expect(tokenFromPasted(`  ${token}  `)).toBe(token);
  });
  it('rejects pasted text without a usable token', () => {
    expect(tokenFromPasted('https://example.com/secret-santa/')).toBeNull();
    expect(tokenFromPasted('hello')).toBeNull();
    expect(tokenFromPasted('https://example.com/#t=short')).toBeNull();
  });
  it('builds a personal link that round-trips', () => {
    const link = personalLink(token, 'https://example.com/secret-santa/');
    expect(tokenFromHash(new URL(link).hash)).toBe(token);
  });
});
