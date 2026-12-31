import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import MediaGrid from '../components/library/MediaGrid';
import MediaSkeleton from '../components/library/MediaSkeleton';
import ActionSheet from '../components/library/ActionSheet';
import { useMediaActions } from '../hooks/useMediaActions';
import { useLibraryStore } from '../stores/libraryStore';
import { useProgressStore } from '../stores/progressStore';
import { mediaHref } from '../lib/media';
import {
  Book,
  ClosedCaption,
  Film,
  HardDriveDownload,
  Music,
  Pencil,
  ScrollText,
  SquareArrowOutUpRight,
  Tags,
  Trash2,
} from 'lucide-react';
import styles from './pages.module.scss';
import home from './Home.module.scss';

export default function Home() {
  const videos = useLibraryStore((s) => s.videos);
  const mp3s = useLibraryStore((s) => s.mp3s);
  const loadLibrary = useLibraryStore((s) => s.loadLibrary);
  const loading = useLibraryStore((s) => s.loading);
  const progressItems = useProgressStore((s) => s.items);
  const loadProgress = useProgressStore((s) => s.load);
  const actions = useMediaActions();
  const navigate = useNavigate();
  const [menuItem, setMenuItem] = useState(null);

  useEffect(() => {
    loadLibrary('video', { keepType: true });
    loadLibrary('mp3', { keepType: true });
    loadProgress();
  }, [loadLibrary, loadProgress]);

  const continueWatching = progressItems.slice(0, 8);
  const recent = useMemo(() => {
    const mixed = [
      ...videos.map((item) => ({ ...item, mediaType: 'video' })),
      ...mp3s.map((item) => ({ ...item, mediaType: 'mp3' })),
    ];
    mixed.sort((a, b) => new Date(b.downloadDate || 0) - new Date(a.downloadDate || 0));
    return mixed.slice(0, 24);
  }, [videos, mp3s]);

  return (
    <div className="page-enter">
      <section className={home.section}>
        <div className={styles.header}>
          <h1 className={styles.title}>Home</h1>
        </div>
        <h2 className={home.heading}>Continue watching</h2>
        {continueWatching.length === 0 ? (
          <p className={styles.emptyState}>Videos and audio you start will show up here.</p>
        ) : (
          <MediaGrid
            items={continueWatching.map((item) => ({ ...item, id: item.mediaId || item.id }))}
            onOpen={(item) => navigate(mediaHref(item))}
            onMenu={setMenuItem}
          />
        )}
      </section>
      <section className={home.section}>
        <h2 className={home.heading}>Recently added</h2>
        {loading && recent.length === 0 ? (
          <MediaSkeleton />
        ) : (
          <MediaGrid items={recent} onOpen={actions.openItem} onMenu={setMenuItem} />
        )}
      </section>
      <ActionSheet
        open={Boolean(menuItem)}
        title={menuItem?.name || 'Actions'}
        onClose={() => setMenuItem(null)}
        actions={menuItem ? [
          menuItem.mediaType === 'video' && { id: 'edit', label: 'Edit', icon: <Pencil size={18} />, onClick: () => actions.editItem(menuItem) },
          { id: 'download', label: 'Download file', icon: <HardDriveDownload size={18} />, onClick: () => actions.downloadFile(menuItem) },
          menuItem.link && { id: 'link', label: 'Original link', icon: <SquareArrowOutUpRight size={18} />, onClick: () => window.open(menuItem.link, '_blank') },
          { id: 'tags', label: 'Manage tags', icon: <Tags size={18} />, onClick: () => navigate(menuItem.mediaType === 'mp3' ? '/audio' : '/videos') },
          menuItem.mediaType === 'video' && { id: 'jellyfin', label: 'Jellyfin', icon: <Film size={18} />, onClick: () => actions.jellyfin(menuItem) },
          menuItem.mediaType === 'video' && { id: 'subs', label: 'Generate subtitles', icon: <ClosedCaption size={18} />, onClick: () => actions.localSubtitles(menuItem) },
          menuItem.mediaType === 'video' && { id: 'whisper-subs', label: 'WhisperX subtitles', icon: <Book size={18} />, onClick: () => actions.whisperSubtitles(menuItem) },
          menuItem.mediaType === 'video' && { id: 'view-subs', label: 'View Subtitles', icon: <ScrollText size={18} />, onClick: () => navigate(`/video/${menuItem.id}?subtitles=1`) },
          menuItem.mediaType === 'video' && { id: 'whisper-mp3', label: 'WhisperX convert to MP3', icon: <Music size={18} />, onClick: () => actions.whisperMp3(menuItem) },
          { id: 'delete', label: 'Delete', icon: <Trash2 size={18} />, danger: true, confirm: true },
        ].filter(Boolean) : []}
        confirm={{
          title: `Delete “${menuItem?.name}”?`,
          label: 'Delete',
          onConfirm: () => menuItem && actions.remove(menuItem),
        }}
      />
    </div>
  );
}
