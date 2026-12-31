import { useEffect, useRef } from 'react';
import { mediaUrl, subtitleTrackUrl, hasSubtitles } from '../../lib/media';
import { useAuthStore } from '../../lib/axios';
import {
  loadWatchProgress,
  readLocalWatchProgress,
  saveWatchProgress,
  saveWatchProgressKeepalive,
  shouldResume,
} from '../../lib/watchProgress';
import styles from './MediaPlayer.module.scss';

const SAVE_INTERVAL_MS = 4000;

export default function MediaPlayer({ item }) {
  const mediaRef = useRef(null);
  const restoredRef = useRef(false);
  const lastSavedAtRef = useRef(0);
  const userId = useAuthStore((s) => s.user?.id);

  const isVideo = Boolean(item && (item.mediaType === 'video' || item.videoPath));
  const mediaType = isVideo ? 'video' : 'mp3';
  const mediaId = item?.id;

  useEffect(() => {
    const media = mediaRef.current;
    if (!media || !userId || !mediaId) return undefined;

    let cancelled = false;
    restoredRef.current = false;
    lastSavedAtRef.current = 0;

    const currentPosition = () => ({
      position: media.currentTime || 0,
      duration: Number.isFinite(media.duration) ? media.duration : null,
    });

    const persist = (useKeepalive = false) => {
      if (!restoredRef.current) return;
      const { position, duration } = currentPosition();
      if (media.error && position < 1) return;
      if (useKeepalive) {
        saveWatchProgressKeepalive(userId, mediaType, mediaId, position, duration);
      } else {
        saveWatchProgress(userId, mediaType, mediaId, position, duration);
      }
      lastSavedAtRef.current = Date.now();
    };

    const seekIfNeeded = (progress) => {
      const duration = Number.isFinite(media.duration) ? media.duration : progress.duration;
      if (!shouldResume(progress.position, duration)) return;
      if (Math.abs((media.currentTime || 0) - progress.position) < 0.35) return;
      try {
        media.currentTime = progress.position;
      } catch {
        /* Some browsers reject seeks before the media is fully ready. */
      }
    };

    const restore = async () => {
      const local = readLocalWatchProgress(userId, mediaType, mediaId);

      const applyLocal = () => {
        if (cancelled) return;
        seekIfNeeded(local);
        restoredRef.current = true;
      };

      if (media.readyState >= 1) applyLocal();
      else media.addEventListener('loadedmetadata', applyLocal, { once: true });

      const progress = await loadWatchProgress(userId, mediaType, mediaId);
      if (cancelled) return;
      const applyRemote = () => {
        if (cancelled) return;
        if (!media.paused && media.currentTime > 1) {
          restoredRef.current = true;
          return;
        }
        seekIfNeeded(progress);
        restoredRef.current = true;
      };
      if (media.readyState >= 1) applyRemote();
      else media.addEventListener('loadedmetadata', applyRemote, { once: true });
    };

    restore();

    const onPause = () => persist(false);
    const onSeeked = () => persist(false);
    const onEnded = () => persist(false);
    const onTimeUpdate = () => {
      if (media.paused) return;
      if (Date.now() - lastSavedAtRef.current < SAVE_INTERVAL_MS) return;
      persist(false);
    };
    const onPageHide = () => persist(true);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') persist(true);
    };

    media.addEventListener('pause', onPause);
    media.addEventListener('seeked', onSeeked);
    media.addEventListener('ended', onEnded);
    media.addEventListener('timeupdate', onTimeUpdate);
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      persist(true);
      cancelled = true;
      media.removeEventListener('pause', onPause);
      media.removeEventListener('seeked', onSeeked);
      media.removeEventListener('ended', onEnded);
      media.removeEventListener('timeupdate', onTimeUpdate);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [userId, mediaType, mediaId]);

  if (!item) return null;
  const src = mediaUrl(isVideo ? item.videoPath : item.mp3Path);
  const poster = mediaUrl(item.thumbnailPath);

  if (!isVideo) {
    return (
      <div className={styles.audioWrap}>
        <audio ref={mediaRef} className={styles.audio} controls src={src} preload="metadata" />
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <video ref={mediaRef} className={styles.video} controls preload="metadata" src={src} poster={poster || undefined}>
        {hasSubtitles(item) && (
          <track src={subtitleTrackUrl(item)} kind="subtitles" srcLang="en" label="English" default />
        )}
      </video>
    </div>
  );
}
