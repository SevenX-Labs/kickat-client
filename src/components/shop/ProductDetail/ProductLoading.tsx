"use client";

import { useParams } from "next/navigation";
import { useListedProduct } from "@/hooks/queries";
import { ProductDetail, type Product } from "./ProductDetail";
import { ProductDetailSkeleton } from "./ProductDetailSkeleton";

/** While a product page loads: the product as the list already showed it, or a skeleton. */
export function ProductLoading() {
  const { id } = useParams<{ id: string }>();
  const listed = useListedProduct(decodeURIComponent(id ?? ""));

  if (!listed) return <ProductDetailSkeleton />;
  return <ProductDetail product={listed as unknown as Product} isPreview />;
}
