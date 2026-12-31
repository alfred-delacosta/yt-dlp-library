import { Link } from 'react-router';
import { Download, Menu, Moon, Sun, User } from 'lucide-react';
import SearchField from '../search/SearchField';
import { useTheme } from '../../hooks/useTheme';
import styles from './TopBar.module.scss';

export default function TopBar({ onToggleGuide }) {
  const { theme, toggle } = useTheme();

  return (
    <header className={styles.bar}>
      <div className={styles.left}>
        <button type="button" className={styles.iconBtn} onClick={onToggleGuide} aria-label="Toggle guide">
          <Menu size={18} />
        </button>
        <Link to="/" className={styles.logo}>
          <span className={styles.mark}>yt</span>
          <span>Library</span>
        </Link>
      </div>
      <div className={styles.search}>
        <SearchField />
      </div>
      <div className={styles.actions}>
        <Link to="/download" className={styles.iconBtn} aria-label="Download">
          <Download size={18} />
        </Link>
        <button type="button" className={styles.iconBtn} onClick={toggle} aria-label="Toggle theme">
          <span className="icon-pop" key={theme}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </span>
        </button>
        <Link to="/account" className={styles.iconBtn} aria-label="Account">
          <User size={18} />
        </Link>
      </div>
    </header>
  );
}
