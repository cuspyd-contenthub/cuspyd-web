import { BookOpen, Crown, Eye, Home, LogOut, UserRound } from "lucide-react";
import { Link, NavLink, useMatch, useNavigate } from "react-router";
import { Logo } from "@/components/Logo";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";
import { trackLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

export const TABS = [
  { to: "/app", end: true, label: "Home", icon: Home, id: "home" },
  { to: "/app/courses", label: "Courses", icon: BookOpen, id: "courses", match: ["/app/courses"] },
  { to: "/app/plans", label: "Plans", icon: Crown, id: "plans", match: ["/app/plans", "/app/checkout"] },
  { to: "/app/account", label: "Me", icon: UserRound, id: "account" },
];

export const initials = (name = "") =>
  name
    .replace(/^(dr\.?|prof\.?)\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "?";

function Avatar({ name, className }) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand to-navy font-heading text-xs font-bold text-white ring-2 ring-white", className)}>
      {initials(name)}
    </span>
  );
}

function UserMenu({ side = "right", align = "end", children }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-full outline-none focus-visible:ring-4 focus-visible:ring-brand/20" aria-label="Your account" data-testid="student-user-menu">
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side} align={align} className="w-64">
        <DropdownMenuLabel>
          <p className="truncate font-heading text-sm font-bold text-ink">{user?.name}</p>
          <p className="truncate text-xs text-slate-500">{isAdmin ? "Admin preview" : trackLabel(user)}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link to="/app/account" />}>
          <UserRound /> Account
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link to="/app/plans" />}>
          <Crown /> Plans
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => {
            await logout();
            navigate("/login", { replace: true });
          }}
          className="text-rose-600 data-highlighted:bg-rose-50 data-highlighted:text-rose-700"
          data-testid="student-logout"
        >
          <LogOut /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The student app frame. Desktop: a slim icon rail on the left. Phones: a top
 * bar plus a native-style bottom tab bar. Lessons open in focus mode (no chrome).
 */
export function AppShell({ children }) {
  const { user, isAdmin } = useAuth();
  const focus = Boolean(useMatch("/app/lessons/:id"));

  return (
    <div className="min-h-svh bg-[#F4F7FB]">
      {isAdmin ? (
        <div className="relative z-50 bg-navy px-4 py-1.5 text-center text-xs font-semibold text-blue-50" data-testid="admin-preview-banner">
          <Eye className="mr-1.5 inline size-3.5 text-glow" />
          Previewing the student app as an admin.{" "}
          <Link to="/admin" className="font-bold text-glow hover:underline" data-testid="admin-preview-back">
            Back to admin
          </Link>
        </div>
      ) : null}

      {focus ? (
        <main>{children}</main>
      ) : (
        <div className="lg:flex">
          {/* Desktop rail */}
          <aside className="sticky top-0 hidden h-svh w-[92px] shrink-0 flex-col items-center border-r border-slate-200/70 bg-white py-5 lg:flex" data-testid="student-rail">
            <Link to="/app" aria-label="Cuspyd home" className="block size-11 overflow-hidden rounded-2xl shadow-lg shadow-blue-600/30">
              <img src="/icon-192.png" alt="" className="size-full" />
            </Link>
            <nav className="mt-8 flex flex-1 flex-col items-center gap-2" aria-label="Main">
              {TABS.map((tab) => (
                <RailLink key={tab.id} tab={tab} />
              ))}
            </nav>
            <UserMenu side="right" align="end">
              <Avatar name={user?.name} className="size-10" />
            </UserMenu>
          </aside>

          <div className="min-w-0 flex-1">
            {/* Phone top bar */}
            <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200/60 bg-white/80 px-4 backdrop-blur-xl lg:hidden" data-testid="student-header">
              <Link to="/app" aria-label="Cuspyd home">
                <Logo height={20} />
              </Link>
              <UserMenu>
                <Avatar name={user?.name} className="size-8" />
              </UserMenu>
            </header>
            <main className="pb-28 lg:pb-0">{children}</main>
          </div>

          {/* Phone tab bar */}
          <nav
            className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-4 rounded-[1.4rem] border border-white/60 bg-white/85 p-1.5 shadow-[0_18px_40px_-12px_rgba(18,38,63,0.35)] backdrop-blur-xl lg:hidden"
            style={{ marginBottom: "env(safe-area-inset-bottom)" }}
            aria-label="Main"
            data-testid="student-tabbar"
          >
            {TABS.map((tab) => (
              <TabLink key={tab.id} tab={tab} />
            ))}
          </nav>
        </div>
      )}
    </div>
  );
}

const useTabActive = (tab) => {
  const exact = useMatch({ path: tab.to, end: Boolean(tab.end) });
  const a = useMatch({ path: tab.match?.[0] ?? "/__none", end: false });
  const b = useMatch({ path: tab.match?.[1] ?? "/__none", end: false });
  return Boolean(exact || a || b);
};

function RailLink({ tab }) {
  const active = useTabActive(tab);
  const Icon = tab.icon;
  return (
    <NavLink to={tab.to} end={tab.end} className="group flex w-[72px] flex-col items-center gap-1 py-1" data-testid={`student-nav-${tab.id}`} aria-current={active ? "page" : undefined}>
      <span className={cn("grid h-9 w-14 place-items-center rounded-full transition-all", active ? "bg-brand text-white shadow-md shadow-blue-600/30" : "text-slate-500 group-hover:bg-slate-100 group-hover:text-ink")}>
        <Icon className="size-[19px]" strokeWidth={active ? 2.3 : 2} />
      </span>
      <span className={cn("text-[11px] font-semibold", active ? "text-ink" : "text-slate-500")}>{tab.label}</span>
    </NavLink>
  );
}

function TabLink({ tab }) {
  const active = useTabActive(tab);
  const Icon = tab.icon;
  return (
    <NavLink
      to={tab.to}
      end={tab.end}
      className={cn("flex flex-col items-center gap-0.5 rounded-2xl py-2 text-[11px] font-semibold transition-colors", active ? "bg-brand/10 text-brand" : "text-slate-500")}
      data-testid={`student-tab-${tab.id}`}
      aria-current={active ? "page" : undefined}
    >
      <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
      {tab.label}
    </NavLink>
  );
}
