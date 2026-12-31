import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import toast from 'react-hot-toast';
import MediaGrid from '../components/library/MediaGrid';
import MediaSkeleton from '../components/library/MediaSkeleton';
import { deletePlaylist, fetchPlaylist, removePlaylistItem, renamePlaylist } from '../lib/playlists';
import { mediaHref } from '../lib/media';
import styles from './pages.module.scss';
import list from './Playlists.module.scss';

export default function PlaylistDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [playlist, setPlaylist] = useState(null);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const data = await fetchPlaylist(id);
      if (data.kind === 'watch_later') {
        navigate('/watch-later', { replace: true });
        return;
      }
      setPlaylist(data);
      setName(data.name);
    } catch {
      toast.error('Could not load playlist');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // Reload when the playlist id in the route changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading && !playlist) return <MediaSkeleton />;
  if (!playlist) return <p className={styles.emptyState}>Playlist not found.</p>;

  return (
    <div className="page-enter">
      <div className={styles.header}>
        <h1 className={styles.title}>{playlist.name}</h1>
        <span className={styles.count}>{(playlist.items || []).length} items</span>
      </div>
      <form
        className={list.form}
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await renamePlaylist(playlist.id, name);
            toast.success('Playlist renamed');
            load();
          } catch (error) {
            toast.error(error.response?.data?.message || 'Could not rename playlist');
          }
        }}
      >
        <label htmlFor="rename-playlist">Rename</label>
        <div className={list.row}>
          <input id="rename-playlist" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          <button type="submit" className="btn btn-ghost">Save</button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={async () => {
              if (!window.confirm(`Delete “${playlist.name}”?`)) return;
              await deletePlaylist(playlist.id);
              toast.success('Playlist deleted');
              navigate('/playlists');
            }}
          >
            Delete
          </button>
        </div>
      </form>
      {(playlist.items || []).length === 0 ? (
        <p className={styles.emptyState}>This playlist is empty. Save items from a watch page.</p>
      ) : (
        <MediaGrid
          items={playlist.items}
          onOpen={(item) => navigate(mediaHref(item))}
          onMenu={async (item) => {
            await removePlaylistItem(playlist.id, item.mediaType, item.id);
            toast.success('Removed from playlist');
            load();
          }}
        />
      )}
    </div>
  );
}
