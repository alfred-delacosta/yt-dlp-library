import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import MediaGrid from '../components/library/MediaGrid';
import MediaSkeleton from '../components/library/MediaSkeleton';
import { mediaHref } from '../lib/media';
import { useProgressStore } from '../stores/progressStore';
import styles from './pages.module.scss';

export default function History() {
  const items = useProgressStore((s) => s.items);
  const loading = useProgressStore((s) => s.loading);
  const load = useProgressStore((s) => s.load);
  const navigate = useNavigate();

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="page-enter">
      <div className={styles.header}>
        <h1 className={styles.title}>History</h1>
        <span className={styles.count}>{items.length} items</span>
      </div>
      {loading && items.length === 0 ? (
        <MediaSkeleton />
      ) : items.length === 0 ? (
        <p className={styles.emptyState}>Watched videos and audio will appear here.</p>
      ) : (
        <MediaGrid
          items={items.map((item) => ({ ...item, id: item.mediaId || item.id }))}
          onOpen={(item) => navigate(mediaHref(item))}
        />
      )}
    </div>
  );
}
