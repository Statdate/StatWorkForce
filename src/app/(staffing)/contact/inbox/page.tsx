import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { hasInboxAccess } from "./access";
import { lockInbox, openInbox } from "./actions";
import styles from "../../staffing.module.css";

export const metadata: Metadata = {
  title: "Inquiry Inbox | Stat Workforce",
  robots: { index: false, follow: false },
};

const typeLabels = { NURSE: "Nurse inquiry", HOSPITAL: "Hospital inquiry", GENERAL: "General inquiry" };
const pageSize = 30;
const time = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Los_Angeles" });

export default async function Inbox({ searchParams }: { searchParams: Promise<{ invalid?: string; page?: string }> }) {
  const query = await searchParams;

  if (!await hasInboxAccess()) {
    return (
      <section className={`${styles.shell} ${styles.thanks}`}>
        <h1>Inquiry inbox</h1>
        <form action={openInbox} className={styles.inquiryForm}>
          <label>Inbox access key<input name="key" type="password" autoComplete="current-password" required maxLength={128} /></label>
          {query.invalid && <p className={styles.formError} role="alert">That access key didn’t match.</p>}
          <button className={styles.primary}>Open inbox</button>
        </form>
      </section>
    );
  }

  const requestedPage = Number(query.page);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const rows = await prisma.staffingInquiry.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize + 1 });

  return (
    <section className={`${styles.shell} ${styles.inbox}`}>
      <h1>Inquiry inbox</h1>
      <form action={lockInbox} className={styles.actions}><button className={styles.secondary}>Lock inbox</button></form>
      {rows.length ? (
        <ul className={styles.inboxList}>
          {rows.slice(0, pageSize).map((row) => (
            <li key={row.id}>
              <p className={styles.eyebrow}>{typeLabels[row.type]} · {time.format(row.createdAt)} PT</p>
              <h2>{row.name}</h2>
              <a href={`mailto:${encodeURIComponent(row.email).replace("%40", "@")}`}>{row.email}</a>
              {row.details && <p>{row.details}</p>}
              <p className={styles.inboxMessage}>{row.message}</p>
            </li>
          ))}
        </ul>
      ) : <p className={styles.lede}>{page === 1 ? "No inquiries yet." : "No inquiries on this page."}</p>}
      <nav aria-label="Inbox pages" className={styles.actions}>
        {page > 1 && <Link className={styles.secondary} href={`/contact/inbox?page=${page - 1}`}>Previous</Link>}
        {rows.length > pageSize && <Link className={styles.secondary} href={`/contact/inbox?page=${page + 1}`}>Next</Link>}
      </nav>
    </section>
  );
}
