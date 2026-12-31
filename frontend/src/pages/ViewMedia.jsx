import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  Book,
  Clock3,
  ClosedCaption,
  Film,
  HardDriveDownload,
  ListPlus,
  MoreHorizontal,
  Music,
  Pencil,
  ScrollText,
  SquareArrowOutUpRight,
  Tags,
  Theater,
  Trash2,
} from 'lucide-react';
import ProgressPanel from '../components/download/ProgressPanel';
import TagChips from '../components/library/TagChips';
import TagPicker from '../components/library/TagPicker';
import ActionSheet from '../components/library/ActionSheet';
import SubtitleViewer from '../components/library/SubtitleViewer';
import RelatedRail from '../components/library/RelatedRail';
import { fetchMp3ById, fetchVideoById } from '../lib/mediaActions';
import { formatRelativeDate } from '../lib/media';
import { api } from '../lib/axios';
import { addWatchLater, fetchPlaylists, addPlaylistItem } from '../lib/playlists';
import { useMediaActions } from '../hooks/useMediaActions';
import { useLibraryStore } from '../stores/libraryStore';
import { usePlayerStore } from '../stores/playerStore';
import toast from 'react-hot-toast';
import styles from './ViewMedia.module.scss';

export default function ViewMedia({ type }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [item, setItem] = useState(null);
  const [related, setRelated] = useState([]);
  const [error, setError] = useState(null);
  const [tagOpen, setTagOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [playlists, setPlaylists] = useState([]);
  const [descOpen, setDescOpen] = useState(false);
  const [subsOpen, setSubsOpen] = useState(false);
  const [slot, setSlot] = useState(null);
  const actions = useMediaActions();
  const updateItemTags = useLibraryStore((s) => s.updateItemTags);
  const play = usePlayerStore((s) => s.play);
  const setWatchSlot = usePlayerStore((s) => s.setWatchSlot);
  const theater = usePlayerStore((s) => s.theater);
  const setTheater = usePlayerStore((s) => s.setTheater);

  useEffect(() => {
    setWatchSlot(slot);
    return () => setWatchSlot(null);
  }, [slot, setWatchSlot]);

  useEffect(() => {
    if (searchParams.get('subtitles') === '1') setSubsOpen(true);
  }, [searchParams]);

  function closeSubtitles() {
    setSubsOpen(false);
    if (searchParams.get('subtitles') === '1') {
      const next = new URLSearchParams(searchParams);
      next.delete('subtitles');
      setSearchParams(next, { replace: true });
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const record = type === 'mp3' ? await fetchMp3ById(id) : await fetchVideoById(id);
        if (!cancelled) {
          const next = record ? { ...record, mediaType: type } : null;
          setItem(next);
          if (next) play(next);
        }
        const relatedRes = await api.get(`/${type === 'mp3' ? 'mp3s' : 'videos'}/${id}/related`);
        if (!cancelled) setRelated(Array.isArray(relatedRes.data) ? relatedRes.data : []);
      } catch (err) {
        console.error(err);
        if (!cancelled) setError('Could not load this item.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, type, play]);

  async function refresh() {
    const record = type === 'mp3' ? await fetchMp3ById(id) : await fetchVideoById(id);
    setItem(record ? { ...record, mediaType: type } : null);
  }

  async function openPlaylists() {
    try {
      const list = await fetchPlaylists();
      setPlaylists(list.filter((playlist) => playlist.kind !== 'watch_later'));
      setPlaylistOpen(true);
    } catch {
      toast.error('Could not load playlists');
    }
  }

  if (error) return <p>{error}</p>;
  if (!item) return <p>Loading…</p>;

  const moreActions = [
    {
      id: 'later',
      label: 'Save to Watch later',
      icon: <Clock3 size={18} />,
      onClick: async () => {
        await addWatchLater(type, item.id);
        toast.success('Saved to Watch later');
      },
    },
    {
      id: 'playlist',
      label: 'Save to playlist',
      icon: <ListPlus size={18} />,
      onClick: openPlaylists,
    },
    {
      id: 'tags',
      label: 'Tags',
      icon: <Tags size={18} />,
      onClick: () => setTagOpen(true),
    },
    type === 'video' && {
      id: 'edit',
      label: 'Edit',
      icon: <Pencil size={18} />,
      onClick: () => navigate(`/edit/video/${item.id}`),
    },
    {
      id: 'file',
      label: 'Download file',
      icon: <HardDriveDownload size={18} />,
      onClick: () => actions.downloadFile(item),
    },
    item.link && {
      id: 'original',
      label: 'Original link',
      icon: <SquareArrowOutUpRight size={18} />,
      onClick: () => window.open(item.link, '_blank'),
    },
    type === 'video' && {
      id: 'jellyfin',
      label: 'Jellyfin',
      icon: <Film size={18} />,
      onClick: () => actions.jellyfin(item),
    },
    type === 'video' && {
      id: 'subs',
      label: 'Subtitles',
      icon: <ClosedCaption size={18} />,
      onClick: async () => {
        await actions.localSubtitles(item);
        await refresh();
      },
    },
    type === 'video' && {
      id: 'whisper-subs',
      label: 'WhisperX subtitles',
      icon: <Book size={18} />,
      onClick: async () => {
        await actions.whisperSubtitles(item);
        await refresh();
      },
    },
    type === 'video' && {
      id: 'view-subs',
      label: 'View Subtitles',
      icon: <ScrollText size={18} />,
      onClick: () => setSubsOpen(true),
    },
    type === 'video' && {
      id: 'whisper-mp3',
      label: 'WhisperX MP3',
      icon: <Music size={18} />,
      onClick: () => actions.whisperMp3(item),
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: <Trash2 size={18} />,
      danger: true,
      confirm: true,
    },
  ].filter(Boolean);

  return (
    <div className={`${styles.watch} ${theater ? styles.theater : ''} page-enter`}>
      <div className={styles.primary}>
        <div
          className={`${styles.playerSlot} ${type === 'video' ? styles.videoSlot : ''}`}
          ref={setSlot}
        />
        <h1 className={styles.title}>{item.name}</h1>
        <div className={styles.metaRow}>
          <span>{formatRelativeDate(item.downloadDate)}</span>
          <TagChips tags={item.tags} />
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={async () => {
              await addWatchLater(type, item.id);
              toast.success('Saved to Watch later');
            }}
          >
            <Clock3 size={16} /> Watch later
          </button>
          <button type="button" className="btn btn-ghost" onClick={openPlaylists}>
            <ListPlus size={16} /> Save
          </button>
          {type === 'video' && (
            <button type="button" className="btn btn-ghost" onClick={() => setTheater(!theater)}>
              <Theater size={16} /> {theater ? 'Default view' : 'Theater'}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => setMoreOpen(true)}>
            <MoreHorizontal size={16} /> More
          </button>
        </div>
        {item.description && (
          <button type="button" className={styles.description} onClick={() => setDescOpen((open) => !open)}>
            <span className={descOpen ? styles.descOpen : styles.descClamp}>{item.description}</span>
            <span className={styles.moreText}>{descOpen ? 'Show less' : 'Show more'}</span>
          </button>
        )}
        <ProgressPanel log={actions.log} active={actions.busy} />
      </div>
      {!theater && (
        <RelatedRail
          items={related}
          onOpen={(next) => navigate(next.mediaType === 'mp3' ? `/mp3/${next.id}` : `/video/${next.id}`)}
        />
      )}
      <ActionSheet
        open={moreOpen}
        title={item.name}
        actions={moreActions}
        onClose={() => setMoreOpen(false)}
        confirm={{
          title: `Delete “${item.name}”?`,
          label: 'Delete',
          onConfirm: async () => {
            await actions.remove(item);
            usePlayerStore.getState().close();
            navigate(type === 'mp3' ? '/audio' : '/videos');
          },
        }}
      />
      <ActionSheet
        open={playlistOpen}
        title="Save to playlist"
        onClose={() => setPlaylistOpen(false)}
        actions={
          playlists.length
            ? playlists.map((playlist) => ({
                id: String(playlist.id),
                label: playlist.name,
                icon: <ListPlus size={18} />,
                onClick: async () => {
                  await addPlaylistItem(playlist.id, type, item.id);
                  toast.success(`Saved to ${playlist.name}`);
                },
              }))
            : [{ id: 'empty', label: 'Create a playlist first', onClick: () => navigate('/playlists') }]
        }
      />
      <TagPicker
        open={tagOpen}
        item={item}
        onClose={() => setTagOpen(false)}
        onSaved={(nextTags) => {
          setItem((current) => (current ? { ...current, tags: nextTags } : current));
          updateItemTags(type, item.id, nextTags);
        }}
      />
      {type === 'video' && (
        <SubtitleViewer
          open={subsOpen}
          item={item}
          onClose={closeSubtitles}
        />
      )}
    </div>
  );
}
