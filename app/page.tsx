import Link from 'next/link';
import Image from 'next/image';
import character from '../public/fomodeal-original-character.webp';
import { MarketHome } from '@/components/market-home';
import { MarketEntry } from '@/components/market-entry';
import styles from './home.module.css';

export default function Home() {
  return <>
    <section className={styles.hero} aria-labelledby="home-title">
      <div className={styles.copy}>
        <span className={styles.eyebrow}><span /> حلبة المزادات اللحظية</span>
        <h1 id="home-title">مزادات لحظية<br/><em>بأفضل الأسعار</em></h1>
        <p>آيفون • سيارات • وأكثر</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/auctions">شاهد المزادات ⚡</Link>
          <Link className={styles.secondary} href="/account">حسابي</Link>
        </div>
      </div>
      <div className={styles.art} aria-hidden="true">
        <Image src={character} alt="" width={744} height={744} priority unoptimized />
      </div>
    </section>
    <div id="live-auctions" className={styles.market}>
      <h2>حلبة المزادات اللحظية</h2>
      <MarketEntry><MarketHome/></MarketEntry>
    </div>
  </>;
}
