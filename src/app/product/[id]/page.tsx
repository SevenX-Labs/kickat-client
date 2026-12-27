import { notFound } from 'next/navigation';
import { ProductDetail, type Product } from '@/components/shop/ProductDetail/ProductDetail';
import { GUEST_KEY, guardVipPrices } from '@/lib/customerCache';
import { loadProduct, loadProductIds } from '@/server/publicApi';
import { transformBackendProduct } from '@/types/product';

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Made ready in advance; new products, and addresses with a slug, on their first visit */
export async function generateStaticParams() {
  return (await loadProductIds()).map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  const loaded = await loadProduct(id);
  if (loaded) {
    const { product } = loaded;
    return {
      title: `${product.name} | KickAt`,
      description: product.description?.slice(0, 160) || 'Premium pet products for your best friend.',
    };
  }
  return {
    title: 'KickAt | Product Details',
    description: 'Premium pet products for your best friend.',
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { id } = await params;
  const loaded = await loadProduct(id);
  if (!loaded) notFound();

  // The guard also takes out the empty vipPrice fields that the transformation adds
  const guestProduct = guardVipPrices(GUEST_KEY, transformBackendProduct(loaded.product)) as unknown as Product;
  return <ProductDetail product={guestProduct} fetchedAt={loaded.loadedAt} />;
}
