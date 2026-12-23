import {
  BookOpen,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
  ExternalLink,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  LogOut,
  LayoutTemplate,
  Menu,
  MessageSquareQuote,
  Receipt,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Tags,
  Users,
} from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { Logo } from "@/components/Logo";
import { CommandPalette, Kbd } from "@/components/admin/CommandPalette";
import { CrumbsContext } from "@/components/admin/crumbs";
import { NoAccess } from "@/components/admin/QueryState";
import { can, roleLabel } from "@/components/admin/roles";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const NAV_GROUPS = [
  { label: null, items: [{ to: "/admin", end: true, label: "Dashboard", icon: LayoutDashboard, area: "dashboard" }] },
  {
    label: "Learners",
    items: [
      { to: "/admin/students", label: "Students", icon: Users, area: "students" },
      { to: "/admin/leads", label: "Leads", icon: Inbox, area: "leads" },
    ],
  },
  {
    label: "Catalogue",
    items: [
      { to: "/admin/content", label: "Content", icon: BookOpen, area: "content" },
      { to: "/admin/plans", label: "Plans & pricing", icon: Tags, area: "plans" },
    ],
  },
  { label: "Sales", items: [{ to: "/admin/orders", label: "Orders", icon: Receipt, area: "orders" }] },
  {
    label: "Website",
    items: [
      { to: "/admin/website/content", label: "Website content", icon: LayoutTemplate, area: "website.edit" },
      { to: "/admin/website/testimonials", label: "Testimonials", icon: MessageSquareQuote, area: "website.edit" },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/admin/settings", label: "Settings", icon: Settings, area: "settings" },
      { to: "/admin/admins", label: "Team", icon: ShieldCheck, area: "admins" },
      { to: "/admin/audit", label: "Audit log", icon: ScrollText, area: "audit" },
    ],
  },
];
const NAV = NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label ?? "Overview" })));

/** Which nav item a path belongs to (longest match). */
const itemFor = (pathname) =>
  [...NAV].sort((a, b) => b.to.length - a.to.length).find((n) => (n.end ? pathname === n.to || pathname === `${n.to}/` : pathname.startsWith(n.to)));

const initials = (name = "") =>
  name
    .replace(/^(dr\.?|prof\.?)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

const COLLAPSE_KEY = "cuspyd.admin.sidebarCollapsed";

function NavItems({ user, collapsed, onNavigate }) {
  return (
    <nav className="flex flex-col gap-5" aria-label="Admin">
      {NAV_GROUPS.map((group) => {
        const items = group.items.filter((n) => can(user, n.area));
        if (!items.length) return null;
        return (
          <div key={group.label ?? "top"} className="flex flex-col gap-0.5">
            {group.label ? (
              collapsed ? (
                <div className="mx-auto mb-1 h-px w-5 bg-slate-200" aria-hidden="true" />
              ) : (
                <p className="px-2.5 pb-1 text-[11px] font-medium text-slate-400">{group.label}</p>
              )
            ) : null}
            {items.map(({ to, end, label, icon: Icon, area }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={onNavigate}
                title={collapsed ? label : undefined}
                data-testid={`admin-nav-${area}`}
                className={({ isActive }) =>
                  cn(
                    "group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors",
                    collapsed && "justify-center px-0",
                    isActive ? "bg-blue-50 text-brand" : "text-slate-600 hover:bg-slate-100 hover:text-ink",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? <span aria-hidden className="absolute top-2 bottom-2 -left-3 w-[3px] rounded-r-full bg-brand" /> : null}
                    <Icon className={cn("size-[18px] shrink-0", isActive ? "text-brand" : "text-slate-400 group-hover:text-slate-600")} />
                    {collapsed ? <span className="sr-only">{label}</span> : <span className="truncate">{label}</span>}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

function UserMenu({ user, collapsed, onLogout }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left outline-none hover:bg-slate-100 focus-visible:ring-3 focus-visible:ring-brand/20 data-popup-open:bg-slate-100",
          collapsed && "justify-center",
        )}
        data-testid="admin-user-menu"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand to-navy text-xs font-semibold text-white">
          {initials(user?.name)}
        </span>
        {collapsed ? null : (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink" data-testid="admin-user-name">
                {user?.name}
              </span>
              <span className="block truncate text-xs text-slate-500" data-testid="admin-role-chip">
                {roleLabel(user)}
              </span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-slate-400" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60 rounded-xl border-slate-200 p-1 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.25)]">
        <DropdownMenuLabel className="px-2.5 py-2">
          <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
          <p className="truncate text-xs text-slate-500">{user?.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="-mx-1 my-1 bg-slate-100" />
        <DropdownMenuItem render={<Link to="/" />} className="rounded-lg px-2.5 py-2 font-medium data-highlighted:bg-slate-100 data-highlighted:text-ink" data-testid="admin-view-site">
          <ExternalLink /> View website
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link to="/app" />} className="rounded-lg px-2.5 py-2 font-medium data-highlighted:bg-slate-100 data-highlighted:text-ink" data-testid="admin-student-app">
          <GraduationCap /> Open student app
        </DropdownMenuItem>
        <DropdownMenuSeparator className="-mx-1 my-1 bg-slate-100" />
        <DropdownMenuItem onClick={onLogout} className="rounded-lg px-2.5 py-2 font-medium text-rose-600 data-highlighted:bg-rose-50 data-highlighted:text-rose-700" data-testid="admin-logout">
          <LogOut /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Sidebar({ user, collapsed, onToggle, onNavigate, onLogout, mobile }) {
  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-14 shrink-0 items-center gap-2 px-4", collapsed && "justify-center px-0")}>
        <Link to="/admin" onClick={onNavigate} data-testid="admin-logo-link" aria-label="Admin home" className="flex items-center gap-2">
          {collapsed ? (
            <img src="/icon-192.png" alt="Cuspyd" className="size-8 rounded-lg" />
          ) : (
            <>
              <Logo height={20} />
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">Admin</span>
            </>
          )}
        </Link>
      </div>
      <div className={cn("flex-1 overflow-y-auto px-3 pt-2 pb-4", collapsed && "px-2")}>
        <NavItems user={user} collapsed={collapsed} onNavigate={onNavigate} />
      </div>
      <div className={cn("flex shrink-0 flex-col gap-1 border-t border-slate-200/80 p-3", collapsed && "items-center p-2")}>
        {mobile ? null : (
          <button
            type="button"
            onClick={onToggle}
            className={cn(
              "flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-slate-500 hover:bg-slate-100 hover:text-ink",
              collapsed && "w-8 justify-center px-0",
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            data-testid="admin-sidebar-toggle"
          >
            {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
            {collapsed ? null : "Collapse"}
          </button>
        )}
        <UserMenu user={user} collapsed={collapsed} onLogout={onLogout} />
      </div>
    </div>
  );
}

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [crumbs, setCrumbs] = useState(null);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === "1");
  const current = itemFor(location.pathname);
  const allowed = !current || can(user, current.area);
  const pages = useMemo(() => NAV.filter((n) => can(user, n.area)), [user]);

  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  // Admin-only design tokens (see .admin-scope in index.css).
  useEffect(() => {
    document.documentElement.classList.add("admin-scope");
    return () => document.documentElement.classList.remove("admin-scope");
  }, []);

  // ⌘K / Ctrl+K anywhere, or "/" when not typing, opens the palette.
  useEffect(() => {
    const onKey = (e) => {
      const typing = /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable;
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const trail = crumbs ?? (current ? [{ label: current.label }] : [{ label: "Admin" }]);
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <CrumbsContext.Provider value={{ setCrumbs }}>
      <div className="min-h-svh bg-[#F6F8FB] text-slate-700 lg:flex">
        <aside
          className={cn(
            "sticky top-0 hidden h-svh shrink-0 border-r border-slate-200/80 bg-white transition-[width] duration-200 lg:block",
            collapsed ? "w-[68px]" : "w-60",
          )}
          data-testid="admin-sidebar"
        >
          <Sidebar user={user} collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} onLogout={onLogout} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-6">
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger className="-ml-1.5 grid size-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden" data-testid="admin-menu-button" aria-label="Open menu">
                <Menu className="size-5" />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0" data-testid="admin-mobile-nav" showCloseButton={false}>
                <SheetTitle className="sr-only">Admin menu</SheetTitle>
                <Sidebar user={user} mobile onNavigate={() => setMenuOpen(false)} onLogout={onLogout} />
              </SheetContent>
            </Sheet>

            <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1.5 text-sm" data-testid="admin-breadcrumbs">
              {trail.map((crumb, i) => (
                <Fragment key={`${crumb.label}-${i}`}>
                  {i ? <ChevronRight className="size-3.5 shrink-0 text-slate-300 max-sm:hidden" /> : null}
                  {crumb.to && i < trail.length - 1 ? (
                    <Link to={crumb.to} onClick={crumb.onClick} className="truncate text-slate-500 hover:text-ink max-sm:hidden" data-testid={`crumb-${i}`}>
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={cn("truncate", i === trail.length - 1 ? "font-medium text-ink" : "text-slate-500 max-sm:hidden")} data-testid={i === trail.length - 1 ? "admin-topbar-title" : undefined}>
                      {crumb.label}
                    </span>
                  )}
                </Fragment>
              ))}
            </nav>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:text-slate-500 sm:w-64"
              data-testid="admin-search-button"
              aria-label="Search"
            >
              <Search className="size-4" />
              <span className="hidden flex-1 text-left sm:inline">Search…</span>
              <span className="hidden items-center gap-0.5 sm:flex">
                <Kbd>{isMac ? "⌘" : "Ctrl"}</Kbd>
                <Kbd>K</Kbd>
              </span>
            </button>
          </header>

          <main className="w-full max-w-[1680px] flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8" data-testid="admin-main">
            {allowed ? <Outlet /> : <NoAccess />}
          </main>
        </div>

        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} user={user} pages={pages} />
      </div>
    </CrumbsContext.Provider>
  );
}
