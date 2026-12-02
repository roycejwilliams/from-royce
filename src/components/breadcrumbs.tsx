import Link from "next/link";
import type { ReactNode } from "react";

export type Crumb = { label: string; href?: string };

// One breadcrumb style for every page. The bottom margin is part of the
// component so the page title below always sits the same distance away
// (the large script initials rise above their line, so this stays generous).
function Breadcrumbs({ items, actions }: { items: Crumb[]; actions?: ReactNode }) {
  return (
    <div className="mb-16 xl:mb-24 flex items-center justify-between gap-4">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-3 font-anonymous text-[8px] tracking-[0.3em] uppercase text-black/35"
      >
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <span key={`${item.label}-${i}`} className="flex items-center gap-3">
              {i > 0 && <span className="text-black/15">/</span>}
              {last ? (
                <span aria-current="page" className="text-black/70">
                  {item.label}
                </span>
              ) : item.href ? (
                <Link href={item.href} className="hover:text-black/70 transition-colors">
                  {item.label}
                </Link>
              ) : (
                <span>{item.label}</span>
              )}
            </span>
          );
        })}
      </nav>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export default Breadcrumbs;
