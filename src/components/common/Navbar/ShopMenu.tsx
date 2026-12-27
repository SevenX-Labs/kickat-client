"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import styles from "./Navbar.module.css";

export const shopMenuLinks = [
  { label: "Dogs", href: "/category/dog" },
  { label: "Cats", href: "/category/cat" },
  { label: "Birds", href: "/category/birds" },
  { label: "Aquarium", href: "/category/aquarium" },
  // The catalog has no small-pets category yet, so this opens the category explorer
  { label: "Small Pets", href: "/category" },
  { label: "All Products", href: "/shop" },
];

/** Desktop "Shop" link with a category menu: opens on hover, or by the chevron for touch and keyboard. */
export function ShopMenu({ href, isActive }: { href: string; isActive: boolean }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div
      className={styles.shopMenuWrapper}
      onMouseLeave={() => setIsOpen(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setIsOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setIsOpen(false);
      }}
    >
      <Link href={href} className={`${styles.navItem} ${isActive ? styles.activeNavItem : ""}`}>
        Shop
      </Link>
      <button
        type="button"
        className={styles.shopMenuToggle}
        aria-label="Shop categories"
        aria-expanded={isOpen}
        aria-controls="shop-menu"
        onClick={() => setIsOpen((open) => !open)}
      >
        <ChevronDown className={styles.chevron} aria-hidden="true" />
      </button>
      <div
        id="shop-menu"
        className={`${styles.shopMenu} ${isOpen ? styles.shopMenuOpen : ""}`}
      >
        {shopMenuLinks.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className={styles.shopMenuItem}
            onClick={() => setIsOpen(false)}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
