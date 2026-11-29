import { describe, expect, it } from 'vitest';
import { isIOS } from './device';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';

describe('isIOS', () => {
  it('detects iPhones', () => {
    expect(isIOS(IPHONE, 'iPhone', 5)).toBe(true);
  });
  it('detects iPads that report as a Mac with touch', () => {
    expect(isIOS(MAC, 'MacIntel', 5)).toBe(true);
  });
  it('ignores real Macs and Android phones', () => {
    expect(isIOS(MAC, 'MacIntel', 0)).toBe(false);
    expect(isIOS(ANDROID, 'Linux armv8l', 5)).toBe(false);
  });
});
