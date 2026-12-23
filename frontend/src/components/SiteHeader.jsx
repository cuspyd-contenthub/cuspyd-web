import { Menu, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Logo } from "@/components/Logo";
import { useTrialDialog } from "@/components/TrialDialog";
import { buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { homeFor, useAuth } from "@/lib/auth";
import { useSiteSection } from "@/lib/site";
import { HERO_DEFAULTS } from "@/sections/Hero";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  {
    label: "What's included",
    href: "#whats-included",
  },
  {
    label: "BDS plans",
    href: "#years",
  },
  {
    label: "NEET MDS",
    href: "#neet-mds",
  },
  {
    label: "Savings",
    href: "#savings",
  },
  {
    label: "Time saved",
    href: "#time",
  },
  {
    label: "Pricing",
    href: "#pricing",
  },
];

export function SiteHeader() {
  const { openTrial } = useTrialDialog();
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const hero = useSiteSection("hero", HERO_DEFAULTS);
  return (
    <header
      data-testid="site-header"
      className="sticky top-0 z-50 border-b border-blue-100/70 bg-white/80 backdrop-blur-xl"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="flex items-center"
          data-testid="header-logo-link"
        >
          <Logo height={26} />
        </a>
        <nav
          className="hidden items-center gap-1 rounded-full border border-blue-100 bg-white/70 p-1 lg:flex"
          aria-label="Primary"
        >
          {NAV_LINKS.map((link) => (
            <a
              href={link.href}
              data-testid={`header-nav-${link.href.slice(1)}`}
              className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-brand hover:text-white"
              key={link.href}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-blue-200 bg-coral-soft px-3 py-1.5 text-xs font-bold text-pop xl:inline-flex">
            <Sparkles className="size-3.5" />
            {`${hero.studentCount} ${hero.studentLabel}`}
          </span>
          {user ? (
            <Link
              to={homeFor(user)}
              data-testid="header-dashboard-link"
              className={cn(
                buttonVariants({ size: "sm" }),
                "rounded-full bg-brand px-5 text-white shadow-lg shadow-blue-600/25 hover:bg-[#156BBB]",
              )}
            >
              {user.role === "admin" ? "Admin portal" : "Go to dashboard"}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                data-testid="header-login-link"
                className="hidden rounded-full px-4 py-1.5 text-sm font-bold text-ink transition-colors hover:text-brand sm:inline-flex"
              >
                Log in
              </Link>
              <button
                type="button"
                onClick={() => openTrial()}
                data-testid="header-cta-trial-button"
                className={cn(
                  buttonVariants({
                    size: "sm",
                  }),
                  "hidden rounded-full bg-brand px-5 text-white shadow-lg shadow-blue-600/25 hover:bg-[#156BBB] sm:inline-flex",
                )}
              >
                Start free trial
              </button>
            </>
          )}
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              data-testid="header-menu-button"
              className={cn(
                buttonVariants({
                  variant: "ghost",
                  size: "icon",
                }),
                "lg:hidden",
              )}
            >
              <Menu className="size-5" />
              <span className="sr-only">Open menu</span>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle>
                  <Logo height={22} />
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-4" aria-label="Mobile">
                {NAV_LINKS.map((link) => (
                  <a
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    data-testid={`header-mobile-nav-${link.href.slice(1)}`}
                    className="rounded-xl px-3 py-3 text-base font-semibold text-slate-700 transition-colors hover:bg-blue-50 hover:text-brand"
                    key={link.href}
                  >
                    {link.label}
                  </a>
                ))}
                {user ? (
                  <Link
                    to={homeFor(user)}
                    onClick={() => setMenuOpen(false)}
                    className="mt-3 rounded-xl bg-brand px-4 py-3 text-center text-base font-semibold text-blue-50 hover:bg-brand/90"
                  >
                    {user.role === "admin" ? "Admin portal" : "Go to dashboard"}
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    data-testid="header-mobile-login-link"
                    className="mt-3 rounded-xl border-2 border-slate-200 px-4 py-3 text-center text-base font-semibold text-ink hover:border-brand hover:text-brand"
                  >
                    Log in
                  </Link>
                )}
                {user ? null : (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      openTrial();
                    }}
                    data-testid="header-mobile-cta-trial-button"
                    className="mt-3 rounded-xl bg-brand px-4 py-3 text-base font-semibold text-blue-50 transition-transform hover:bg-brand/90 active:scale-[0.98]"
                  >
                    Start free trial
                  </button>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
