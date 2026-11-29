import { useState } from 'react';
import { shouldOfferHomeScreenTip } from '../lib/device';

const HIDE_KEY = 'secret-santa-hide-home-screen-tip';

function hiddenBefore(): boolean {
  try {
    return localStorage.getItem(HIDE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Tells iPhone users how to keep the app on their Home Screen. */
export function HomeScreenTip() {
  const [show, setShow] = useState(() => shouldOfferHomeScreenTip() && !hiddenBefore());
  if (!show) return null;

  function dismiss() {
    try {
      localStorage.setItem(HIDE_KEY, '1');
    } catch {
      /* ignore */
    }
    setShow(false);
  }

  return (
    <aside className="notice tip" aria-label="Tip">
      <div>
        <strong>📱 Keep this handy</strong>
        <p className="small tip-text">
          Tap <ShareIcon /> <strong>Share</strong>, then <strong>Add to Home Screen</strong>. Do it from
          this page so the icon opens <em>your</em> Secret Santa.
        </p>
      </div>
      <button type="button" className="icon-btn" onClick={dismiss} aria-label="Hide this tip" title="Hide">
        ×
      </button>
    </aside>
  );
}

function ShareIcon() {
  return (
    <svg className="share-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
