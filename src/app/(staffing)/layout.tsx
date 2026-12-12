import Image from "next/image";
import Link from "next/link";
import logo from "./stat-workforce-stacked-logo.png";
import styles from "./staffing.module.css";

const links = [
  ["/#opportunities", "Find jobs"],
  ["/?search=1&kind=travel#opportunities", "Travel nursing"],
  ["/?search=1&kind=per-diem#opportunities", "Per diem"],
  ["/hospitals", "For hospitals"],
  ["/about", "About"],
  ["/contact", "Contact"],
];

function Wordmark() {
  return (
    <Link href="/" className={styles.wordmark} aria-label="Stat Workforce home">
      <Image
        src={logo}
        alt=""
        unoptimized
      />
    </Link>
  );
}

export default function StaffingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.site}>
      <a className={styles.skip} href="#main-content">Skip to content</a>
      <header className={styles.header}>
        <div className={`${styles.shell} ${styles.headerInner}`}>
          <Wordmark />
          <nav className={styles.navigation} aria-label="Main navigation">
            {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
          </nav>
          <div className={styles.headerActions}><Link className={styles.portalLink} href="/login">Log in</Link><Link className={styles.careerNavApply} href="/nurses#signup">Apply now</Link></div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className={styles.main}>{children}</main>
      <footer className={styles.footer}>
        <div className={`${styles.shell} ${styles.footerInner}`}>
          <Wordmark />
          <nav aria-label="Footer">
            <a href="tel:+16612353941">Call (661) 235-3941</a>
            <Link href="/contact">Contact</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/login">Sign in</Link>
          </nav>
          <p>© {new Date().getFullYear()} Stat Workforce</p>
        </div>
      </footer>
    </div>
  );
}
