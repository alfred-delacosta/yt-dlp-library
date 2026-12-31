import { useEffect } from 'react';
import { isMediaSeekCapable, useMedia } from '@videojs/react';
import '@videojs/react/video/scaffold-skin.css';
import '@videojs/react/audio/scaffold-skin.css';
import { VideoPlayer, ScaffoldVideoSkin, Video } from '@videojs/react/video';
import { AudioPlayer, ScaffoldAudioSkin, Audio } from '@videojs/react/audio';
import { mediaUrl, subtitleTrackUrl, hasSubtitles } from '../../lib/media';
import { useAuthStore } from '../../lib/axios';
import {
  loadWatchProgress,
  readLocalWatchProgress,
  saveWatchProgress,
  saveWatchProgressKeepalive,
  shouldResume,
} from '../../lib/watchProgress';
import { useProgressStore } from '../../stores/progressStore';
import styles from './MediaPlayer.module.scss';

const SAVE_INTERVAL_MS = 4000;

function WatchProgressBinder({ item }) {
  const media = useMedia();
  const userId = useAuthStore((s) => s.user?.id);
  const reloadProgress = useProgressStore((s) => s.load);
  const isVideo = Boolean(item && (item.mediaType === 'video' || item.videoPath));
  const mediaType = isVideo ? 'video' : 'mp3';
  const mediaId = item?.id;

  useEffect(() => {
    if (!media || !userId || !mediaId) return undefined;

    let cancelled = false;
    let restored = false;
    let lastSavedAt = 0;

    const currentPosition = () => ({
      position: media.currentTime || 0,
      duration: Number.isFinite(media.duration) ? media.duration : null,
    });

    const persist = (useKeepalive = false) => {
      if (!restored) return;
      const { position, duration } = currentPosition();
      if (media.error && position < 1) return;
      if (useKeepalive) {
        saveWatchProgressKeepalive(userId, mediaType, mediaId, position, duration);
      } else {
        saveWatchProgress(userId, mediaType, mediaId, position, duration);
      }
      lastSavedAt = Date.now();
    };

    const seekIfNeeded = (progress) => {
      const duration = Number.isFinite(media.duration) ? media.duration : progress.duration;
      if (!shouldResume(progress.position, duration)) return;
      if (Math.abs((media.currentTime || 0) - progress.position) < 0.35) return;
      try {
        if (isMediaSeekCapable(media)) media.currentTime = progress.position;
      } catch {
        /* Some browsers reject seeks before the media is fully ready. */
      }
    };

    const restore = async () => {
      const local = readLocalWatchProgress(userId, mediaType, mediaId);
      const applyLocal = () => {
        if (cancelled) return;
        seekIfNeeded(local);
        restored = true;
      };

      if (media.readyState >= 1) applyLocal();
      else media.addEventListener('loadedmetadata', applyLocal, { once: true });

      const progress = await loadWatchProgress(userId, mediaType, mediaId);
      if (cancelled) return;
      const applyRemote = () => {
        if (cancelled) return;
        if (!media.paused && media.currentTime > 1) {
          restored = true;
          return;
        }
        seekIfNeeded(progress);
        restored = true;
      };
      if (media.readyState >= 1) applyRemote();
      else media.addEventListener('loadedmetadata', applyRemote, { once: true });
    };

    restore();

    const onPause = () => {
      persist(false);
      reloadProgress();
    };
    const onSeeked = () => persist(false);
    const onEnded = () => {
      persist(false);
      reloadProgress();
    };
    const onTimeUpdate = () => {
      if (media.paused) return;
      if (Date.now() - lastSavedAt < SAVE_INTERVAL_MS) return;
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
  }, [media, userId, mediaType, mediaId, reloadProgress]);

  return null;
}

export default function MediaPlayer({ item, compact = false }) {
  if (!item) return null;
  const isVideo = Boolean(item.mediaType === 'video' || item.videoPath);
  const src = mediaUrl(isVideo ? item.videoPath : item.mp3Path);
  const poster = mediaUrl(item.thumbnailPath);

  if (!isVideo) {
    return (
      <div className={`${styles.audioWrap} ${compact ? styles.compactAudio : ''}`}>
        <AudioPlayer>
          <ScaffoldAudioSkin>
            <Audio src={src} />
          </ScaffoldAudioSkin>
          <WatchProgressBinder item={item} />
        </AudioPlayer>
      </div>
    );
  }

  return (
    <div className={`${styles.wrap} ${compact ? styles.compact : ''}`}>
      <VideoPlayer poster={poster || undefined}>
        <ScaffoldVideoSkin
          style={compact ? { width: '100%', aspectRatio: '16 / 9' } : { width: '100%', height: '100%' }}
        >
          <Video src={src} playsInline>
            {hasSubtitles(item) && (
              <track src={subtitleTrackUrl(item)} kind="subtitles" srcLang="en" label="English" default />
            )}
          </Video>
        </ScaffoldVideoSkin>
        <WatchProgressBinder item={item} />
      </VideoPlayer>
    </div>
  );
}
