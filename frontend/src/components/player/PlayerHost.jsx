import { useLayoutEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Maximize2, X } from 'lucide-react';
import MediaPlayer from './MediaPlayer';
import { mediaHref } from '../../lib/media';
import { usePlayerStore } from '../../stores/playerStore';
import styles from './PlayerHost.module.scss';

function useSlotRect(slot, enabled) {
  const [rect, setRect] = useState(null);

  useLayoutEffect(() => {
    if (!enabled || !slot) {
      setRect(null);
      return undefined;
    }

    const update = () => {
      const next = slot.getBoundingClientRect();
      setRect({
        top: next.top,
        left: next.left,
        width: next.width,
        height: next.height,
      });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(slot);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);

    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);

    // The watch page fades in with a transform, which ResizeObserver does not see.
    const animated = slot.closest('.page-enter');
    animated?.addEventListener('animationend', update);

    let frame = 0;
    const started = performance.now();
    const followEnter = (now) => {
      update();
      if (now - started < 400) frame = requestAnimationFrame(followEnter);
    };
    frame = requestAnimationFrame(followEnter);

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      animated?.removeEventListener('animationend', update);
      cancelAnimationFrame(frame);
    };
  }, [slot, enabled]);

  return rect;
}

export default function PlayerHost() {
  const item = usePlayerStore((s) => s.item);
  const mini = usePlayerStore((s) => s.mini);
  const watchSlot = usePlayerStore((s) => s.watchSlot);
  const close = usePlayerStore((s) => s.close);
  const navigate = useNavigate();
  const rect = useSlotRect(watchSlot, Boolean(item) && !mini);

  if (!item) return null;

  const docked = !mini && rect;

  return (
    <aside
      className={`${styles.host} ${mini ? styles.mini : ''} ${docked ? styles.docked : styles.pending}`}
      style={docked ? {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      } : undefined}
      aria-label={mini ? 'Mini player' : 'Player'}
    >
      <div className={styles.media}>
        <MediaPlayer item={item} compact={mini} />
      </div>
      {mini && (
        <>
          <button
            type="button"
            className={styles.expand}
            onClick={() => navigate(mediaHref(item))}
          >
            <strong>{item.name}</strong>
            <span>{item.mediaType === 'mp3' ? 'Audio' : 'Video'}</span>
          </button>
          <div className={styles.actions}>
            <button type="button" className={styles.iconBtn} onClick={() => navigate(mediaHref(item))} aria-label="Expand player">
              <Maximize2 size={16} />
            </button>
            <button type="button" className={styles.iconBtn} onClick={close} aria-label="Close mini player">
              <X size={16} />
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
