import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import toast from 'react-hot-toast';
import MediaGrid from '../components/library/MediaGrid';
import MediaSkeleton from '../components/library/MediaSkeleton';
import { fetchWatchLater, removeWatchLater } from '../lib/playlists';
import { mediaHref } from '../lib/media';
import styles from './pages.module.scss';

export default function WatchLater() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  async function load() {
    setLoading(true);
    try {
      const data = await fetchWatchLater();
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      toast.error('Could not load Watch later');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="page-enter">
      <div className={styles.header}>
        <h1 className={styles.title}>Watch later</h1>
        <span className={styles.count}>{items.length} items</span>
      </div>
      {loading ? (
        <MediaSkeleton />
      ) : items.length === 0 ? (
        <p className={styles.emptyState}>Save videos and audio here to watch them later.</p>
      ) : (
        <MediaGrid
          items={items}
          onOpen={(item) => navigate(mediaHref(item))}
          onMenu={async (item) => {
            await removeWatchLater(item.mediaType, item.id);
            toast.success('Removed from Watch later');
            load();
          }}
        />
      )}
    </div>
  );
}
