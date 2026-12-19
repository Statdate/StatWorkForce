import type { ReactNode } from "react";
import styles from "./facility-row.module.css";

const palette = [styles.teal, styles.blue, styles.violet, styles.berry, styles.amber];

export function FacilityRow({ id, name, expanded = false, children }: {
  id: string; name: string; expanded?: boolean; children: ReactNode;
}) {
  // Keep a facility's accent stable when follow-up dates change the list order.
  const color = Array.from(name).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0);
  return (
    <article id={"facility-" + id} className={styles.record + " " + palette[color % palette.length]}>
      <details open={expanded}>
        <summary className={styles.title}>
          <span className={styles.icon} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M12 7v5M9.5 9.5h5M10 21v-5h4v5"/>
            </svg>
          </span>
          <span className="min-w-0 grow">{name}</span>
          <svg className={styles.chevron} aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m6 9 6 6 6-6"/>
          </svg>
        </summary>
        <div className="border-t border-slate-100 p-4 sm:p-5">{children}</div>
      </details>
    </article>
  );
}
