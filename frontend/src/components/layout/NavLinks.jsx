import { createElement } from 'react';
import { NavLink } from 'react-router';
import styles from './BottomNav.module.scss';

export default function NavLinks({ variant = 'bottom', items, collapsed = false }) {
  return items.map((item) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      title={item.label}
      className={({ isActive }) => `${styles.link} ${variant === 'rail' ? styles.railLink : ''} ${collapsed ? styles.collapsedLink : ''} ${isActive ? styles.linkActive : ''}`}
    >
      {({ isActive }) => (
        <>
          {variant === 'bottom' && isActive && <span className={styles.indicator} />}
          {createElement(item.icon, { size: 20 })}
          <span className={styles.label}>{item.label}</span>
        </>
      )}
    </NavLink>
  ));
}
