import type { ReactNode } from 'react';
import type { WishItem } from '../api';
import { linkLabel, safeHref } from '../lib/links';

interface Props {
  items: WishItem[];
  empty: ReactNode;
  /** Renders an extra control (e.g. a remove button) at the end of each row. */
  action?: (item: WishItem) => ReactNode;
}

export function WishList({ items, empty, action }: Props) {
  if (items.length === 0) return <p className="muted wish-empty">{empty}</p>;

  return (
    <ul className="wish-list">
      {items.map((item, i) => {
        const href = safeHref(item.url);
        return (
          <li key={item.id ?? i} className="wish-item">
            <span className="wish-bullet" aria-hidden="true">
              ✦
            </span>
            <div className="wish-body">
              <span className="wish-text">{item.text}</span>
              {href && (
                <a className="wish-link" href={href} target="_blank" rel="noopener noreferrer">
                  {linkLabel(href)} ↗
                </a>
              )}
            </div>
            {action?.(item)}
          </li>
        );
      })}
    </ul>
  );
}
