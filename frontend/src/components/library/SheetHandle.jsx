import styles from './SheetHandle.module.scss';

export default function SheetHandle({ handleProps }) {
  return (
    <div
      className={styles.hit}
      aria-hidden="true"
      {...handleProps}
    >
      <span className={styles.bar} />
    </div>
  );
}
