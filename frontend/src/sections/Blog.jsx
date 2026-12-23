import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { SiteIcon } from "@/components/SiteIcon";
import { useSiteSection } from "@/lib/site";

export const BLOG_DEFAULTS = {
  heading: {
    overline: "Blogs",
    title: "From the blog",
    accent: "",
    sub: "Exam tips, study strategies and dental careers — written for the way students actually study.",
  },
  posts: [
    {
      category: "Exam prep",
      icon: "ClipboardList",
      gradient: "from-brand to-navy",
      title: "How to plan your BDS university exams in 30 days",
      excerpt:
        "A week-by-week framework covering theory papers, vivas and the last-mile revision sprint.",
      url: "",
    },
    {
      category: "Study strategy",
      icon: "Brain",
      gradient: "from-glow to-brand",
      title: "Spaced repetition, the dental-student way",
      excerpt:
        "Why flashcards on the bus beat a 4-hour library block — and how to build the habit.",
      url: "",
    },
    {
      category: "Careers",
      icon: "GraduationCap",
      gradient: "from-pop to-brand",
      title: "After BDS: MDS, practice, or public health?",
      excerpt:
        "An honest look at the three roads — costs, timelines and what each day actually looks like.",
      url: "",
    },
    {
      category: "NEET MDS",
      icon: "Trophy",
      gradient: "from-brand-bright to-navy",
      title: "A 6-month NEET MDS roadmap for interns",
      excerpt:
        "How to juggle clinical postings with grand tests, PYQs and a syllabus that keeps growing.",
      url: "",
    },
    {
      category: "Clinical skills",
      icon: "Stethoscope",
      gradient: "from-glow to-navy",
      title: "From typodont to chairside: your first crown prep",
      excerpt:
        "Margin designs, common mistakes, and the checkpoints faculty look for on the first tooth.",
      url: "",
    },
    {
      category: "Student life",
      icon: "Coffee",
      gradient: "from-glow to-pop",
      title: "Surviving final year without burning out",
      excerpt:
        "Sleep, posting schedules, and the 25-minute rule that keeps finals week humane.",
      url: "",
    },
  ],
};

const isExternal = (url) => /^https?:\/\//i.test(url);

// Cover gradients an admin can pick (static strings so Tailwind keeps them).
const GRADIENTS = new Set([
  "from-brand to-navy",
  "from-glow to-brand",
  "from-pop to-brand",
  "from-brand-bright to-navy",
  "from-glow to-navy",
  "from-glow to-pop",
]);

export function Blog() {
  const c = useSiteSection("blog", BLOG_DEFAULTS);
  const showArticleToast = (title) => {
    toast.info("Articles open inside the Cuspyd app — grab it below.", {
      description: title,
    });
  };
  return (
    <section
      className="bg-white py-20 sm:py-24 lg:py-28"
      data-testid="blog-section"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          overline={c.heading.overline}
          title={c.heading.title}
          accent={c.heading.accent}
          sub={c.heading.sub}
        />
        <Reveal delay={0.1}>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {c.posts.map((post, index) => (
              <article
                data-testid={`blog-card-${index}`}
                className="group overflow-hidden rounded-[2rem] border border-blue-100 bg-white transition-all hover:-translate-y-1.5 hover:shadow-xl"
                key={index}
              >
                <div className={coverClassName(post.gradient)}>
                  <SiteIcon
                    name={post.icon}
                    className="size-10 text-white/90"
                    aria-hidden="true"
                  />
                  <span className="absolute right-4 top-4 rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
                    {post.category}
                  </span>
                </div>
                <div className="p-6">
                  <h3 className="font-heading text-lg font-bold leading-snug text-ink">
                    {post.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {post.excerpt}
                  </p>
                  {post.url ? (
                    <a
                      href={post.url}
                      {...(isExternal(post.url)
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                      data-testid={`blog-read-more-${index}`}
                      className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-brand transition-colors hover:text-navy"
                    >
                      Read more
                      <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => showArticleToast(post.title)}
                      data-testid={`blog-read-more-${index}`}
                      className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-brand transition-colors hover:text-navy"
                    >
                      Read more
                      <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// Gradient cover band at the top of each blog card.
function coverClassName(gradient) {
  const safe = GRADIENTS.has(gradient) ? gradient : "from-brand to-navy";
  return `relative flex h-36 items-start justify-start bg-gradient-to-br ${safe} p-5`;
}
