import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export type BreadcrumbItem = {
  label: string;
  to?: string;
};

/** Accessible breadcrumb trail. Pass `items` where the last entry is the
 *  current page (rendered without a link). */
export const Breadcrumbs: React.FC<{ items: BreadcrumbItem[]; className?: string }> = ({
  items,
  className = '',
}) => (
  <nav aria-label="Breadcrumb" className={className}>
    <ol className="flex flex-wrap items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-ink-subtle">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <li key={idx} className="flex items-center gap-1">
            {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-ink-subtle/50" aria-hidden />}
            {isLast || !item.to ? (
              <span
                className={isLast ? 'text-ink' : 'text-ink-subtle'}
                aria-current={isLast ? 'page' : undefined}
              >
                {item.label}
              </span>
            ) : (
              <Link
                to={item.to}
                className="transition-colors hover:text-accent"
              >
                {item.label}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  </nav>
);
