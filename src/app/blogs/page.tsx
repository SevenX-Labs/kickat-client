import { HydrationBoundary } from '@tanstack/react-query';
import { BlogsPage } from '@/components/blog/BlogsPage';
import { blogsData } from '@/server/pageData';

export default async function Blogs() {
  return (
    <HydrationBoundary state={await blogsData()}>
      <BlogsPage />
    </HydrationBoundary>
  );
}
