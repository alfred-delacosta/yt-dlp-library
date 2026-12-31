import NavLinks from './NavLinks';
import { useNavItems } from './navItems';
import styles from './Guide.module.scss';

export default function Guide({ collapsed }) {
  const items = useNavItems();

  return (
    <nav className={`${styles.guide} ${collapsed ? styles.collapsed : ''}`} aria-label="Guide">
      <NavLinks variant="rail" items={items} collapsed={collapsed} />
    </nav>
  );
}
