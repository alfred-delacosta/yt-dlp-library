import MediaCard from './MediaCard';
import styles from './RelatedRail.module.scss';

export default function RelatedRail({ items, onOpen }) {
  return (
    <aside className={styles.rail} aria-label="Up next">
      <h2 className={styles.title}>Up next</h2>
      {items.length === 0 ? (
        <p className={styles.empty}>No related items yet.</p>
      ) : (
        <div className={styles.list}>
          {items.map((item, index) => (
            <MediaCard
              key={`${item.mediaType}-${item.id}`}
              item={item}
              onOpen={onOpen}
              index={index}
              compact
            />
          ))}
        </div>
      )}
    </aside>
  );
}
