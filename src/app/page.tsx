import Link from "next/link";
import styles from "./page.module.css";

export default function Home() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <h1>UI Nightmare Challenge</h1>
        <p>Host creates a game and players join with PIN on the same local network.</p>
        <div className={styles.ctas}>
          <Link className={styles.primary} href="/join">
            Join as Player
          </Link>
          <Link className={styles.secondary} href="/host/login">
            Host Login
          </Link>
        </div>
      </main>
    </div>
  );
}
