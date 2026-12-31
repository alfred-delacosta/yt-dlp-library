import { useEffect, useState } from 'react';
import {
  Clock3,
  Download,
  History,
  Home,
  LayoutDashboard,
  ListVideo,
  Music,
  Settings,
  Tags,
  User,
  Video,
} from 'lucide-react';
import { api } from '../../lib/axios';

export const ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/videos', label: 'Videos', icon: Video },
  { to: '/audio', label: 'Audio', icon: Music },
  { to: '/history', label: 'History', icon: History },
  { to: '/watch-later', label: 'Watch later', icon: Clock3 },
  { to: '/playlists', label: 'Playlists', icon: ListVideo },
  { to: '/download', label: 'Download', icon: Download },
  { to: '/tags', label: 'Tags', icon: Tags },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/account', label: 'Account', icon: User },
];

const MOBILE_PRIMARY = new Set(['/', '/videos', '/audio', '/download']);

export function useNavItems() {
  const [navItems, setNavItems] = useState(ITEMS);
  useEffect(() => {
    api.get('/initialize/checkLegacyUpdateEnabled').then((r) => {
      if (r.data.enabled) {
        setNavItems([...ITEMS, { to: '/legacy', label: 'Legacy', icon: Settings }]);
      }
    }).catch(() => {});
  }, []);
  return navItems;
}

export function splitMobileNavItems(items) {
  const primary = [];
  const overflow = [];
  for (const item of items) {
    if (MOBILE_PRIMARY.has(item.to)) primary.push(item);
    else overflow.push(item);
  }
  return { primary, overflow };
}

export function pathMatchesItem(item, pathname) {
  if (item.end) return pathname === item.to;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}
