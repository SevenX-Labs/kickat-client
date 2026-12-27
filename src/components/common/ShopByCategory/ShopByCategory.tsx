import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import styles from './ShopByCategory.module.css';

// width/height are the cutout files' real dimensions
const PETS = [
  {
    name: 'Dogs',
    subtitle: 'Treats, toys & collars',
    href: '/category/dog',
    image: { src: '/category-images/cutouts/dog-portrait.webp', width: 286, height: 542 },
    theme: styles.dog,
  },
  {
    name: 'Cats',
    subtitle: 'Food, toys & harnesses',
    href: '/category/cat',
    image: { src: '/category-images/cutouts/cat-portrait.webp', width: 536, height: 597 },
    theme: styles.cat,
  },
  {
    name: 'Birds',
    subtitle: 'Food & feeders',
    href: '/category/birds',
    image: { src: '/category-images/cutouts/bird-portrait.webp', width: 398, height: 540 },
    theme: styles.bird,
  },
  {
    name: 'Aquarium',
    subtitle: 'Filters, lights & heaters',
    href: '/category/aquarium',
    image: { src: '/category-images/cutouts/fish-portrait.webp', width: 756, height: 630 },
    theme: styles.fish,
  },
];

export function ShopByCategory() {
  return (
    <section className={styles.section} aria-labelledby="shop-by-category-title">
      <div className={styles.container}>
        <div className={styles.header}>
          <span className={styles.eyebrow}>Browse by companion</span>
          <h2 id="shop-by-category-title" className={styles.title}>Shop by Category</h2>
          <Link href="/category" className={styles.viewAll} aria-label="View all categories">
            <span>View all<span className={styles.viewAllExtra}> categories</span></span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        <ul className={styles.row}>
          {PETS.map((pet) => (
            <li key={pet.name} className={styles.item}>
              <Link href={pet.href} className={`${styles.card} ${pet.theme}`}>
                <span className={styles.disc}>
                  <span className={styles.pet}>
                    <Image
                      {...pet.image}
                      alt=""
                      sizes="200px"
                      className={styles.petImage}
                    />
                  </span>
                </span>
                <span className={styles.name}>{pet.name}</span>
                <span className={styles.subtitle}>{pet.subtitle}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
