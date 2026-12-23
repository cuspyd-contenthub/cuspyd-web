import { SiInstagram, SiX, SiYoutube } from "@icons-pack/react-simple-icons";
import { LoaderCircle, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateLead } from "@/lib/api";
import { useSiteSection } from "@/lib/site";

export const FOOTER_DEFAULTS = {
  about:
    "Made by dentists, for dental students. Year-wise BDS plans, NEET MDS prep and hands-on clinical training — in one app.",
  instagram: "#top",
  youtube: "#top",
  x: "#top",
  columns: [
    {
      heading: "Academics",
      links: [
        { label: "1st year BDS", href: "#years" },
        { label: "2nd year BDS", href: "#years" },
        { label: "3rd year BDS", href: "#years" },
        { label: "Final year BDS", href: "#years" },
        { label: "NEET MDS", href: "#neet-mds" },
      ],
    },
    {
      heading: "Resources",
      links: [
        { label: "What's included", href: "#whats-included" },
        { label: "From the blog", href: "#top" },
        { label: "Hands-on program", href: "#clinical" },
        { label: "Pricing", href: "#pricing" },
      ],
    },
    {
      heading: "Company",
      links: [
        { label: "About Cuspyd", href: "#top" },
        { label: "For partners", href: "#clinical" },
        { label: "Careers", href: "#top" },
        { label: "Contact", href: "#top" },
      ],
    },
  ],
  newsletterTitle: "The weekly dental quiz",
  newsletterText: "Five questions every Friday. Free, forever.",
  legal: "Cuspyd. Made by dentists, for dental students.",
};

const SOCIAL_LINKS = [
  { key: "instagram", label: "Instagram", icon: SiInstagram },
  { key: "youtube", label: "YouTube", icon: SiYoutube },
  { key: "x", label: "X", icon: SiX },
];

// External links open in a new tab; site paths (/signup, #pricing) stay in place.
const linkProps = (href) =>
  /^https?:\/\//i.test(href)
    ? { href, target: "_blank", rel: "noopener noreferrer" }
    : { href };

export function SiteFooter() {
  const [email, setEmail] = useState("");
  const createLead = useCreateLead();
  const c = useSiteSection("footer", FOOTER_DEFAULTS);
  const socials = SOCIAL_LINKS.filter((social) => c[social.key]);
  return (
    <footer
      className="bg-[#0B2A4A] pb-28 pt-14 text-slate-300 md:pb-14"
      data-testid="site-footer"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div
            className={
              c.columns.length >= 4 ? "lg:col-span-2" : "lg:col-span-4"
            }
          >
            <Logo height={28} variant="white" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-400">
              {c.about}
            </p>
            {socials.length ? (
              <div className="mt-6 flex gap-2">
                {socials.map((social) => (
                  <a
                    {...linkProps(c[social.key])}
                    aria-label={social.label}
                    data-testid={`footer-social-${social.key}`}
                    className="grid size-10 place-items-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-aqua/50 hover:text-aqua"
                    key={social.label}
                  >
                    <social.icon className="size-4" />
                  </a>
                ))}
              </div>
            ) : null}
          </div>
          {c.columns.map((column, index) => (
            <nav
              className="lg:col-span-2"
              aria-label={column.heading}
              key={index}
            >
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-aqua">
                {column.heading}
              </p>
              <ul className="mt-4 flex flex-col gap-2.5">
                {(column.links ?? []).map((link, i) => (
                  <li key={i}>
                    <a
                      {...linkProps(link.href)}
                      className="text-sm text-slate-400 transition-colors hover:text-aqua"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          <div className="lg:col-span-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-aqua">
              {c.newsletterTitle}
            </p>
            <p className="mt-4 text-sm text-slate-400">
              {c.newsletterText}
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!email.includes("@") || !email.includes(".")) {
                  toast.error(
                    "Add a valid email and the weekly quiz is yours.",
                  );
                  return;
                }
                createLead.mutate(
                  {
                    name: "Weekly quiz reader",
                    email: email.trim(),
                    phone: null,
                    interest: "newsletter",
                    plan: null,
                  },
                  {
                    onSuccess: () => {
                      toast.success(
                        "Subscribed — the weekly dental quiz lands every Friday.",
                      );
                      setEmail("");
                    },
                    onError: () =>
                      toast.error(
                        "Couldn't subscribe just now — please try again.",
                      ),
                  },
                );
              }}
              className="mt-4 flex gap-2"
              data-testid="footer-newsletter-form"
            >
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@college.edu"
                aria-label="Email for the weekly dental quiz"
                data-testid="footer-newsletter-input"
                className="rounded-full border-white/10 bg-white/5 text-white placeholder:text-slate-500"
              />
              <Button
                type="submit"
                size="icon"
                disabled={createLead.isPending}
                data-testid="footer-newsletter-button"
                aria-label="Subscribe to the weekly dental quiz"
                className="shrink-0 rounded-full bg-pop hover:bg-[#0057AD]"
              >
                {createLead.isPending ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
              </Button>
            </form>
          </div>
        </div>
        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            {"© "}
            {new Date().getFullYear()}
            {` ${c.legal}`}
          </p>
          <p className="flex gap-5">
            <a href="#top" className="transition-colors hover:text-aqua">
              Privacy
            </a>
            <a href="#top" className="transition-colors hover:text-aqua">
              Terms
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
