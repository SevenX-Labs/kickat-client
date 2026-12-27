import Link from 'next/link';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import styles from './CategoryListing.module.css';

export function CategoryNotFound() {
  return (
    <div className={styles.pageWrapper}>
      <div className={styles.topContainer}>
        <div className={styles.emptyState} style={{ padding: '4rem 2rem' }}>
          <RotateCcw size={40} className={styles.emptyIcon} />
          <h3 className={styles.emptyTitle}>Category Not Found</h3>
          <p className={styles.emptySubtitle}>
            The category you requested could not be found or is currently inactive.
          </p>
          <Link href="/categories" className={styles.resetBtn}>
            <ArrowLeft size={16} /> Browse All Categories
          </Link>
        </div>
      </div>
    </div>
  );
}
