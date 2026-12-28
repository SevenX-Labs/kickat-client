import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Calendar, User, Tag, Lightbulb, CheckCircle2 } from "lucide-react";
import { Footer } from "@/components/common/Footer";
import { BLOGS_QUERY } from "@/lib/queryKeys";
import { loadBlog, loadBlogs } from "@/server/publicApi";
import SafeImage from "@/components/ui/SafeImage";

// Inline markdown formatting (bold)
function renderInlineText(text: string) {
  if (!text) return null;
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={index} className="font-bold text-[#1A1612]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

interface SingleBlogPageProps {
  params: Promise<{ slug: string }>;
}

/** The newest articles are made ready in advance, any other on its first visit */
export async function generateStaticParams() {
  const { data, blogs } = await loadBlogs(BLOGS_QUERY);
  return (data ?? blogs ?? []).map(({ slug }) => ({ slug }));
}

export default async function SingleBlogPage({ params }: SingleBlogPageProps) {
  const { slug } = await params;
  const blog = await loadBlog(slug);
  if (!blog) notFound();

  const formattedDate = blog?.publishedAt
    ? new Date(blog.publishedAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "Recently Published";

  return (
    <div className="min-h-screen flex flex-col font-sans bg-[#FAF6F0] text-[#1A1612]">
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-10 md:py-16">
        
        {/* Back Link */}
        <Link
          href="/blogs"
          className="inline-flex items-center gap-2 text-xs md:text-sm font-bold text-[#78746D] hover:text-[#F99205] mb-8 transition-colors"
        >
          <ArrowLeft size={16} /> Back to KickAt Journal
        </Link>

        {/* Article Header & Body */}
        {blog && (
          <article className="bg-[#FFFFFF] border border-[#EBE5DB] rounded-3xl p-6 md:p-12 shadow-sm">
            
            {/* Category & Read Time Meta */}
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#888276] mb-4">
              {blog.category && (
                <span className="bg-[#1A1612] text-white font-bold text-[10px] uppercase px-3 py-1 rounded-full tracking-wider">
                  {blog.category}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Clock size={13} /> {blog.readTimeMinutes || 4} min read
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Calendar size={13} /> {formattedDate}
              </span>
              {blog.authorName && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <User size={13} /> {blog.authorName}
                  </span>
                </>
              )}
            </div>

            {/* Title */}
            <h1 className="text-2xl md:text-4xl font-extrabold text-[#1A1612] leading-tight mb-6 font-serif">
              {blog.title}
            </h1>

            {/* Cover Image */}
            {blog.coverImage && (
              <div className="relative h-64 md:h-96 w-full rounded-2xl overflow-hidden mb-8 bg-[#FAF6F0]">
                <SafeImage
                  src={blog.coverImage}
                  alt={blog.title}
                  fill
                  priority
                  className="object-cover"
                  productName={blog.title}
                  categoryName={blog.category || undefined}
                />
              </div>
            )}

            {/* Summary Excerpt */}
            {blog.summary && (
              <div className="p-4 md:p-6 bg-[#FAF6F0] rounded-2xl border-l-4 border-[#F99205] text-[#555046] text-base font-medium italic mb-8">
                {blog.summary}
              </div>
            )}

            {/* Article Content */}
            {blog.content && (
              /<[a-z][\s\S]*>/i.test(blog.content) ? (
                <div
                  className="prose prose-stone max-w-none text-sm md:text-base text-[#555046] leading-relaxed [&_h2]:text-xl [&_h2]:md:text-2xl [&_h2]:font-bold [&_h2]:text-[#1A1612] [&_h2]:font-serif [&_h2]:pt-4 [&_h2]:pb-2 [&_h2]:border-b [&_h2]:border-[#F3ECE1] [&_h2]:mb-3 [&_h3]:text-base [&_h3]:md:text-lg [&_h3]:font-semibold [&_h3]:text-[#1A1612] [&_h3]:mt-5 [&_h3]:mb-2 [&_p]:mb-4 [&_p]:leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: blog.content }}
                />
              ) : (
              <div className="prose prose-stone max-w-none text-sm md:text-base text-[#555046] leading-relaxed space-y-6">
                {blog.content.split(/\n\n+/).map((block, idx) => {
                  const trimmed = block.trim();
                  if (!trimmed) return null;

                  // 1. Headings (### or ##)
                  if (trimmed.startsWith("### ") || trimmed.startsWith("## ")) {
                    return (
                      <h2
                        key={idx}
                        className="text-xl md:text-2xl font-bold text-[#1A1612] font-serif pt-6 pb-1 border-b border-[#F3ECE1] flex items-center gap-2.5"
                      >
                        <span className="h-2 w-2 rounded-full bg-[#FF7A00] shrink-0"></span>
                        <span>{trimmed.replace(/^###?\s+/, "")}</span>
                      </h2>
                    );
                  }

                  // 2. Callout / Pro Tip (> 💡 or >)
                  if (trimmed.startsWith(">")) {
                    const tipText = trimmed.replace(/^>\s*(💡\s*)?/, "");
                    return (
                      <div
                        key={idx}
                        className="my-5 p-4 md:p-5 bg-amber-50/80 rounded-2xl border border-amber-200/80 text-amber-950 flex items-start gap-3 shadow-xs"
                      >
                        <div className="p-1.5 rounded-xl bg-amber-100 text-amber-700 shrink-0 mt-0.5">
                          <Lightbulb className="h-4 w-4" />
                        </div>
                        <div className="text-sm md:text-base font-medium leading-relaxed">
                          <p className="font-bold text-amber-900 text-xs uppercase tracking-wide mb-0.5">
                            Pro-Tip / Highlight
                          </p>
                          <p>{renderInlineText(tipText)}</p>
                        </div>
                      </div>
                    );
                  }

                  // 3. Bullet Point List
                  const lines = trimmed.split("\n");
                  const isBulletList = lines.every((l) => {
                    const lt = l.trim();
                    return !lt || lt.startsWith("- ") || lt.startsWith("* ") || lt.startsWith("• ");
                  });

                  if (isBulletList) {
                    const bullets = lines
                      .map((l) => l.trim().replace(/^[-*•]\s*/, ""))
                      .filter((l) => l.length > 0);

                    return (
                      <ul key={idx} className="space-y-2.5 my-4 pl-1 sm:pl-2">
                        {bullets.map((bullet, bIdx) => (
                          <li
                            key={bIdx}
                            className="flex items-start gap-3 text-sm md:text-base text-[#555046] leading-relaxed"
                          >
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[#FF7A00] mt-0.5">
                              <CheckCircle2 className="h-3.5 w-3.5 stroke-[2.5]" />
                            </div>
                            <span className="flex-1">{renderInlineText(bullet)}</span>
                          </li>
                        ))}
                      </ul>
                    );
                  }

                  // 4. Regular Paragraph
                  return (
                    <p key={idx} className="leading-relaxed">
                      {renderInlineText(trimmed)}
                    </p>
                  );
                })}
              </div>
              )
            )}

            {/* Tags */}
            {blog.tags && blog.tags.length > 0 && (
              <div className="mt-10 pt-6 border-t border-[#F3ECE1] flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#888276] mr-2 flex items-center gap-1">
                  <Tag size={13} /> Tags:
                </span>
                {blog.tags.map((tag) => (
                  <span
                    key={tag}
                    className="bg-[#FAF6F0] border border-[#EBE5DB] text-[#555046] text-xs font-semibold px-3 py-1 rounded-full"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

          </article>
        )}

      </main>

      <Footer />
    </div>
  );
}
