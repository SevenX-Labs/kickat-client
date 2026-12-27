import { HydrationBoundary } from '@tanstack/react-query';
import { HomePage } from '@/components/home/HomePage';
import { homeData } from '@/server/pageData';

export default async function Home() {
  return (
    <HydrationBoundary state={await homeData()}>
      <HomePage />
    </HydrationBoundary>
  );
}
