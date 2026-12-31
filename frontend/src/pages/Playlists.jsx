import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import toast from 'react-hot-toast';
import { createPlaylist, fetchPlaylists } from '../lib/playlists';
import styles from './pages.module.scss';
import list from './Playlists.module.scss';

export default function Playlists() {
  const [playlists, setPlaylists] = useState([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      setPlaylists(await fetchPlaylists());
    } catch {
      toast.error('Could not load playlists');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    const next = name.trim();
    if (!next) return;
    try {
      await createPlaylist(next);
      setName('');
      toast.success('Playlist created');
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not create playlist');
    }
  }

  return (
    <div className="page-enter">
      <div className={styles.header}>
        <h1 className={styles.title}>Playlists</h1>
      </div>
      <form className={list.form} onSubmit={handleCreate}>
        <label htmlFor="playlist-name">New playlist</label>
        <div className={list.row}>
          <input
            id="playlist-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="Playlist name"
          />
          <button type="submit" className="btn btn-primary">Create</button>
        </div>
      </form>
      {loading ? (
        <p className={styles.count}>Loading…</p>
      ) : (
        <div className={list.grid}>
          {playlists.map((playlist) => (
            <Link
              key={playlist.id}
              className={list.card}
              to={playlist.kind === 'watch_later' ? '/watch-later' : `/playlists/${playlist.id}`}
            >
              <strong>{playlist.name}</strong>
              <span>{playlist.itemCount} items</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
