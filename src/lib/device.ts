/** iPhone, iPod, or iPad (newer iPads report themselves as a touch-screen Mac). */
export function isIOS(userAgent: string, platform: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
}

/** True when running as a saved Home Screen app rather than in a browser tab. */
export function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

export function shouldOfferHomeScreenTip(): boolean {
  return isIOS(navigator.userAgent, navigator.platform, navigator.maxTouchPoints) && !isStandalone();
}
