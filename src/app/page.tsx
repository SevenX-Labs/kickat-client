import { PageData } from '@/components/common/PageData';
import { HomePage } from '@/components/home/HomePage';
import { homeData } from '@/server/pageData';

export default async function Home() {
  return (
    <PageData entries={await homeData()}>
      <HomePage />
    </PageData>
  );
}
