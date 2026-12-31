import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import TopBar from './TopBar';
import BottomNav from './BottomNav';
import Guide from './Guide';
import PlayerHost from '../player/PlayerHost';
import { isWatchPath } from '../../lib/media';
import { usePlayerStore } from '../../stores/playerStore';
import { useProgressStore } from '../../stores/progressStore';
import styles from './AppShell.module.scss';

const GUIDE_KEY = 'yt-dlp-guide-collapsed';

export default function AppShell() {
  const { pathname } = useLocation();
  const item = usePlayerStore((s) => s.item);
  const mini = usePlayerStore((s) => s.mini);
  const setMini = usePlayerStore((s) => s.setMini);
  const theater = usePlayerStore((s) => s.theater);
  const loadProgress = useProgressStore((s) => s.load);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(GUIDE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    loadProgress();
  }, [loadProgress, pathname]);

  useEffect(() => {
    if (!item) {
      setMini(false);
      return;
    }
    setMini(!isWatchPath(pathname));
  }, [pathname, item, setMini]);

  function toggleGuide() {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(GUIDE_KEY, next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  return (
    <div
      className={`${styles.shell} ${collapsed ? styles.collapsed : ''} ${mini ? styles.withMini : ''} ${theater && isWatchPath(pathname) ? styles.theater : ''}`}
    >
      <a className={styles.skip} href="#main">Skip to content</a>
      <TopBar onToggleGuide={toggleGuide} />
      <Guide collapsed={collapsed} />
      <BottomNav />
      <main id="main" className={styles.main}>
        <Outlet />
        <footer className={styles.footer}>
          Copyright (c) {new Date().getFullYear()} Advanced Software and AI Solutions LLC
        </footer>
      </main>
      <PlayerHost />
    </div>
  );
}
