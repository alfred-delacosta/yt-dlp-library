import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { fetchVideoSubtitles, findSubtitleMatches } from '../../lib/subtitles';
import { useSheetDrag, useSheetScrollLock } from '../../hooks/useSheetDrag';
import SheetHandle from './SheetHandle';
import styles from './SubtitleViewer.module.scss';

const CLOSE_MS = 200;

function motionMs() {
  if (typeof window === 'undefined') return 0;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : CLOSE_MS;
}

function scrollToMatch(textarea, text, index) {
  if (!textarea || index < 0) return;
  const before = text.slice(0, index);
  const line = before.split('\n').length;
  const lineHeight = Number.parseFloat(getComputedStyle(textarea).lineHeight) || 22;
  textarea.scrollTop = Math.max(0, (line - 3) * lineHeight);
}

export default function SubtitleViewer({ open, item, onClose }) {
  const ref = useRef(null);
  const panelRef = useRef(null);
  const searchRef = useRef(null);
  const textRef = useRef(null);
  useSheetScrollLock(open);
  const { handleProps } = useSheetDrag({ open, onClose, panelRef });
  const [closing, setClosing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [activeMatch, setActiveMatch] = useState(0);
  const [error, setError] = useState('');

  const matches = useMemo(() => findSubtitleMatches(text, query), [text, query]);
  const matchCount = matches.length;
  const currentIndex = matchCount ? matches[Math.min(activeMatch, matchCount - 1)] : -1;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return undefined;

    if (open) {
      setClosing(false);
      if (!dialog.open) dialog.showModal();
      return undefined;
    }

    if (!dialog.open) return undefined;
    setClosing(true);
    const timeout = window.setTimeout(() => {
      if (dialog.open) dialog.close();
      setClosing(false);
    }, motionMs());
    return () => window.clearTimeout(timeout);
  }, [open]);

  useEffect(() => {
    if (!open || !item?.id) return undefined;
    let cancelled = false;
    setLoading(true);
    setError('');
    setQuery('');
    setActiveMatch(0);
    setText(item.subtitles || '');

    fetchVideoSubtitles(item.id)
      .then((subtitles) => {
        if (!cancelled) setText(subtitles || item.subtitles || '');
      })
      .catch(() => {
        if (!cancelled) {
          if (item.subtitles) setText(item.subtitles);
          else setError('Could not load subtitles.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, item]);

  useEffect(() => {
    if (!open) return undefined;
    const timeout = window.setTimeout(() => searchRef.current?.focus(), 40);
    return () => window.clearTimeout(timeout);
  }, [open]);

  useEffect(() => {
    setActiveMatch(0);
  }, [query, text]);

  useEffect(() => {
    const textarea = textRef.current;
    if (!open || !textarea || currentIndex < 0) return;
    const end = currentIndex + query.trim().length;
    textarea.focus();
    textarea.setSelectionRange(currentIndex, end);
    scrollToMatch(textarea, text, currentIndex);
    searchRef.current?.focus();
  }, [open, currentIndex, query, text]);

  function goToMatch(direction) {
    if (!matchCount) return;
    setActiveMatch((current) => (current + direction + matchCount) % matchCount);
  }

  async function copySubtitles() {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Subtitles copied');
    } catch {
      textRef.current?.focus();
      textRef.current?.select();
      toast.success('Select the subtitles and copy them');
    }
  }

  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${closing ? styles.closing : ''}`}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose?.();
      }}
    >
      <div className={styles.panel} ref={panelRef}>
        <SheetHandle handleProps={handleProps} />
        <h2 className={styles.title}>Subtitles</h2>
        <p className={styles.subtitle}>{item?.name || 'Video'}</p>
        <div className={styles.searchRow}>
          <label className={styles.search}>
            <Search size={16} />
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder="Search subtitles"
              aria-label="Search subtitles"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  goToMatch(e.shiftKey ? -1 : 1);
                }
              }}
            />
          </label>
          <div className={styles.matchNav}>
            <span className={styles.matchCount} aria-live="polite">
              {query.trim()
                ? (matchCount ? `${Math.min(activeMatch, matchCount - 1) + 1} of ${matchCount}` : 'No matches')
                : (text ? `${text.length.toLocaleString()} characters` : '')}
            </span>
            <button type="button" className={styles.iconBtn} onClick={() => goToMatch(-1)} disabled={!matchCount} aria-label="Previous match">
              <ChevronUp size={16} />
            </button>
            <button type="button" className={styles.iconBtn} onClick={() => goToMatch(1)} disabled={!matchCount} aria-label="Next match">
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
        {loading ? (
          <p className={styles.muted}>Loading subtitles…</p>
        ) : error ? (
          <p className={styles.muted}>{error}</p>
        ) : (
          <textarea
            ref={textRef}
            className={styles.textarea}
            value={text || 'No subtitles yet. Generate them from the More menu.'}
            readOnly
            spellCheck={false}
            aria-label="Subtitles"
          />
        )}
        <div className={styles.actions}>
          <button type="button" className="btn btn-ghost" onClick={copySubtitles} disabled={!text || loading}>
            <Copy size={16} /> Copy
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
