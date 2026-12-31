import styles from './SheetHandle.module.scss';

export default function SheetHandle({ handleProps }) {
  return (
    <div
      className={styles.hit}
      role="button"
      tabIndex={0}
      aria-label="Swipe down to close"
      {...handleProps}
    >
      <span className={styles.bar} />
    </div>
  );
}
