import { describe, expect, it } from 'vitest';
import { linkLabel, normalizeUserUrl, safeHref } from './links';

describe('safeHref', () => {
  it('allows http and https', () => {
    expect(safeHref('https://example.com/a')).toBe('https://example.com/a');
    expect(safeHref('http://example.com/')).toBe('http://example.com/');
  });
  it('blocks other schemes and junk', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('data:text/html,hi')).toBeNull();
    expect(safeHref('not a url')).toBeNull();
    expect(safeHref(null)).toBeNull();
  });
});

describe('normalizeUserUrl', () => {
  it('returns null for an empty box', () => {
    expect(normalizeUserUrl('   ')).toBeNull();
  });
  it('adds https:// when missing', () => {
    expect(normalizeUserUrl('amazon.com/dp/123')).toBe('https://amazon.com/dp/123');
  });
  it('keeps full links', () => {
    expect(normalizeUserUrl(' https://www.etsy.com/listing/1 ')).toBe('https://www.etsy.com/listing/1');
  });
  it('rejects unusable links', () => {
    expect(() => normalizeUserUrl('javascript:alert(1)')).toThrow();
    expect(() => normalizeUserUrl('socks')).toThrow();
  });
});

describe('linkLabel', () => {
  it('shows the site name', () => {
    expect(linkLabel('https://www.amazon.com/dp/123')).toBe('amazon.com');
  });
});
