import { PageData } from '@/components/common/PageData';
import { BlogsPage } from '@/components/blog/BlogsPage';
import { blogsData } from '@/server/pageData';

export default async function Blogs() {
  return (
    <PageData entries={await blogsData()}>
      <BlogsPage />
    </PageData>
  );
}
