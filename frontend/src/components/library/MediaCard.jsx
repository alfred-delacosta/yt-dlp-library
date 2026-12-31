import { useState } from 'react';
import { MoreVertical, Music } from 'lucide-react';
import { highlightText, mediaUrl, formatDuration, formatRelativeDate } from '../../lib/media';
import { useProgressStore } from '../../stores/progressStore';
import TagChips from './TagChips';
import styles from './MediaCard.module.scss';

export default function MediaCard({ item, query, onOpen, onMenu, index = 0, animateEnter = true, compact = false }) {
  const isVideo = item.mediaType === 'video';
  const thumb = isVideo ? mediaUrl(item.thumbnailPath) : '';
  const highlighted = highlightText(item.name, query);
  const [loaded, setLoaded] = useState(false);
  const progress = useProgressStore((s) => s.byKey[`${item.mediaType}:${item.id}`]);
  const duration = item.duration || progress?.duration || progress?.progressDuration;
  const ratio = duration && progress?.position
    ? Math.min(100, Math.max(0, (progress.position / duration) * 100))
    : 0;

  return (
    <article
      className={`${styles.card} ${compact ? styles.compact : ''} ${animateEnter ? 'rise-in' : ''}`}
      style={{ '--i': index < 12 ? index : 0 }}
    >
      <div className={styles.thumbWrap}>
        <button type="button" className={styles.thumbButton} onClick={() => onOpen(item)} aria-label={item.name}>
          {thumb ? (
            <img
              className={`${styles.thumb} ${loaded ? styles.thumbLoaded : ''}`}
              src={thumb}
              alt=""
              loading="lazy"
              onLoad={() => setLoaded(true)}
            />
          ) : (
            <div className={styles.placeholder}>
              <Music size={32} />
            </div>
          )}
        </button>
        {onMenu && (
          <button
            type="button"
            className={styles.more}
            onClick={() => onMenu(item)}
            aria-label="More actions"
          >
            <MoreVertical size={16} />
          </button>
        )}
        {duration ? (
          <span className={styles.duration}>{formatDuration(duration)}</span>
        ) : null}
        {ratio > 0 && (
          <span className={styles.progress} aria-hidden="true">
            <span className={styles.progressFill} style={{ width: `${ratio}%` }} />
          </span>
        )}
      </div>
      <button type="button" className={styles.meta} onClick={() => onOpen(item)}>
        <div className={styles.title}>
          {typeof highlighted === 'string' ? highlighted : (
            <>
              {highlighted.before}
              <mark>{highlighted.match}</mark>
              {highlighted.after}
            </>
          )}
        </div>
        <div className={styles.sub}>
          {isVideo ? 'Video' : 'Audio'}
          {item.downloadDate ? ` · ${formatRelativeDate(item.downloadDate)}` : ''}
        </div>
        {!compact && <TagChips tags={item.tags} max={2} />}
      </button>
    </article>
  );
}
