import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { Footer } from "@/components/common/Footer";

export default function ArticleNotFound() {
  return (
    <div className="min-h-screen flex flex-col font-sans bg-[#FAF6F0] text-[#1A1612]">
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-16 text-center">
        <AlertCircle size={44} className="mx-auto text-red-500 mb-4" />
        <h1 className="text-2xl font-bold mb-2">Article Not Found</h1>
        <p className="text-sm text-[#78746D] mb-6">
          The requested article could not be found or has not been published yet.
        </p>
        <Link
          href="/blogs"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#1A1612] text-white rounded-xl text-xs font-bold hover:bg-[#F99205] transition-colors"
        >
          <ArrowLeft size={16} /> Back to KickAt Journal
        </Link>
      </main>
      <Footer />
    </div>
  );
}
