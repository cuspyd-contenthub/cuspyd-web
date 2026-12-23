import { ChevronDown, CreditCard, GraduationCap, LayoutDashboard, LogOut, Menu, UserRound } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { Logo } from "@/components/Logo";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { firstName, trackLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true, id: "dashboard" },
  { to: "/app/plans", label: "Plans", icon: CreditCard, id: "plans" },
  { to: "/app/account", label: "Account", icon: UserRound, id: "account" },
];

const initials = (name = "") =>
  name
    .replace(/^(dr\.?|prof\.?)\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

function Avatar({ name, className }) {
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand to-navy font-heading text-xs font-bold text-white", className)}>
      {initials(name) || "?"}
    </span>
  );
}

export function StudentHeader() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const doLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  const track = isAdmin ? "Admin preview" : trackLabel(user);

  return (
    <header data-testid="student-header" className="sticky top-0 z-40 border-b border-blue-100/70 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link to="/app" className="flex items-center" data-testid="student-logo-link" aria-label="Cuspyd dashboard">
            <Logo height={24} />
          </Link>
          <span
            className="hidden items-center gap-1.5 rounded-full border border-blue-200 bg-coral-soft px-3 py-1 text-xs font-bold text-pop sm:inline-flex"
            data-testid="student-track-chip"
          >
            <GraduationCap className="size-3.5" />
            {track}
          </span>
        </div>

        <nav className="hidden items-center gap-1 rounded-full border border-blue-100 bg-white/70 p-1 md:flex" aria-label="Student">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              data-testid={`student-nav-${item.id}`}
              className={({ isActive }) =>
                cn(
                  "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                  isActive ? "bg-brand text-white shadow" : "text-slate-600 hover:bg-blue-50 hover:text-brand",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger
              data-testid="student-user-menu"
              className="hidden items-center gap-2 rounded-full border border-blue-100 bg-white py-1 pl-1 pr-3 text-sm font-semibold text-ink transition-colors hover:border-brand/40 md:flex"
            >
              <Avatar name={user?.name} />
              <span className="max-w-32 truncate">{firstName(user?.name)}</span>
              <ChevronDown className="size-4 text-slate-400" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>
                <p className="truncate font-bold text-ink">{user?.name}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/app/account")} data-testid="student-menu-account">
                <UserRound /> Account
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/app/plans")} data-testid="student-menu-plans">
                <CreditCard /> Plans & billing
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={doLogout} data-testid="student-menu-logout" className="data-highlighted:bg-rose-50 data-highlighted:text-rose-600">
                <LogOut /> Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              data-testid="student-menu-button"
              className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "md:hidden")}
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
              <div className="mx-4 flex items-center gap-3 rounded-2xl bg-sky p-3">
                <Avatar name={user?.name} className="size-10 text-sm" />
                <div className="min-w-0">
                  <p className="truncate font-bold text-ink">{user?.name}</p>
                  <p className="truncate text-xs font-semibold text-pop">{track}</p>
                </div>
              </div>
              <nav className="flex flex-col gap-1 px-4" aria-label="Student mobile">
                {NAV.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    data-testid={`student-mobile-nav-${item.id}`}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-3 rounded-xl px-3 py-3 text-base font-semibold transition-colors",
                        isActive ? "bg-blue-50 text-brand" : "text-slate-700 hover:bg-blue-50 hover:text-brand",
                      )
                    }
                  >
                    <item.icon className="size-5" />
                    {item.label}
                  </NavLink>
                ))}
                <button
                  type="button"
                  onClick={doLogout}
                  data-testid="student-mobile-logout"
                  className="mt-3 flex items-center justify-center gap-2 rounded-xl border-2 border-slate-200 px-4 py-3 text-base font-semibold text-ink hover:border-rose-300 hover:text-rose-600"
                >
                  <LogOut className="size-4" /> Log out
                </button>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
