import type { ReactNode } from 'react';
import { Snow } from './Snow';

function GiftIcon() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="8" y="26" width="48" height="32" rx="4" fill="var(--red)" />
      <rect x="4" y="18" width="56" height="12" rx="3" fill="var(--red-strong)" />
      <rect x="28" y="18" width="8" height="40" fill="var(--green)" />
      <path
        d="M32 18c-6-10-18-10-16-2 2 6 16 2 16 2zm0 0c6-10 18-10 16-2-2 6-16 2-16 2z"
        fill="var(--green)"
      />
    </svg>
  );
}

export function Layout({ title = 'Secret Santa', children }: { title?: string; children: ReactNode }) {
  return (
    <>
      <Snow />
      <main className="page">
        <div className="brand">
          <GiftIcon />
          <span>{title}</span>
        </div>
        {children}
        <p className="footer">Made with love for the family ❄</p>
      </main>
    </>
  );
}

export function Spinner() {
  return <div className="spinner" role="status" aria-label="Loading" />;
}
