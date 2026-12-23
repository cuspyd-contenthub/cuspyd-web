import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Crown, LoaderCircle, LogOut, Monitor, Receipt, Smartphone, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { BTN_PRIMARY, BTN_SECONDARY, Card, Chip, EmptyState, ErrorState, Page, Skeleton, retryServerErrors } from "@/components/student/kit";
import { initials } from "@/components/student/AppShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { daysLeft, formatDate, formatDateTime, formatINR, trackLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { normalizePhone, validateName } from "@/lib/validation";
import { useDashboard } from "@/pages/student/DashboardPage";

export function AccountPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <Page className="max-w-4xl">
      <ProfileHeader user={user} />

      <div className="mt-8 flex flex-col gap-6">
        <ProfileCard user={user} />
        <PlansCard />
        <OrdersCard />
        <SessionsCard />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate("/login", { replace: true });
            }}
            className={cn(BTN_SECONDARY, "hover:border-rose-300 hover:text-rose-600")}
            data-testid="account-logout"
          >
            <LogOut className="size-4" /> Log out
          </button>
        </div>
      </div>
    </Page>
  );
}

function SectionTitle({ icon: Icon, children, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold tracking-tight text-ink">
        <span className="grid size-8 place-items-center rounded-xl bg-blue-50 text-brand">
          <Icon className="size-4" />
        </span>
        {children}
      </h2>
      {action}
    </div>
  );
}

function ProfileCard({ user }) {
  const { setUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setName(user?.name ?? "");
    setPhone(user?.phone ?? "");
  }, [user?.name, user?.phone]);

  const save = useMutation({
    mutationFn: (body) => api.patch("/me/profile", body),
    onSuccess: ({ user: updated }) => {
      setUser(updated);
      setErrors({});
      toast.success("Profile saved");
    },
    onError: (err) => {
      if (err instanceof ApiError && err.body.fields) {
        setErrors(Object.fromEntries(Object.entries(err.body.fields).map(([k, v]) => [k, v[0]])));
      } else toast.error(errorMessage(err));
    },
  });

  const dirty = name.trim() !== (user?.name ?? "") || phone.trim() !== (user?.phone ?? "");

  const submit = (e) => {
    e.preventDefault();
    const nameError = validateName(name);
    const normalized = normalizePhone(phone);
    const phoneError = !phone.trim() ? "Enter your mobile number" : normalized.error;
    setErrors({ name: nameError, phone: phoneError });
    if (nameError || phoneError) return;
    setPhone(normalized.value);
    save.mutate({ name: name.trim(), phone: normalized.value });
  };

  return (
    <Card className="p-5 sm:p-7" data-testid="account-profile">
      <SectionTitle icon={UserRound}>Profile</SectionTitle>
      <form className="mt-5 grid gap-4 sm:grid-cols-2" noValidate onSubmit={submit}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="account-name">Full name</Label>
          <Input
            id="account-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            className="h-11 rounded-xl"
            aria-invalid={Boolean(errors.name)}
            data-testid="account-name-input"
          />
          {errors.name ? <p className="text-xs font-semibold text-rose-600" data-testid="account-error-name">{errors.name}</p> : null}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="account-phone">Mobile number</Label>
          <Input
            id="account-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="h-11 rounded-xl"
            aria-invalid={Boolean(errors.phone)}
            required
            data-testid="account-phone-input"
          />
          {errors.phone ? <p className="text-xs font-semibold text-rose-600" data-testid="account-error-phone">{errors.phone}</p> : null}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="account-email">Email</Label>
          <Input id="account-email" value={user?.email ?? ""} readOnly disabled className="h-11 rounded-xl" data-testid="account-email" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="account-track">Preparing for</Label>
          <Input id="account-track" value={trackLabel(user)} readOnly disabled className="h-11 rounded-xl" data-testid="account-track" />
          <p className="text-xs text-slate-500">To change your track, contact support.</p>
        </div>
        <div className="flex justify-end sm:col-span-2">
          <button type="submit" disabled={!dirty || save.isPending} className={BTN_PRIMARY} data-testid="account-save">
            {save.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
            Save changes
          </button>
        </div>
      </form>
    </Card>
  );
}

function PlansCard() {
  const { data, isLoading, error, refetch } = useDashboard();
  return (
    <Card className="p-5 sm:p-7" data-testid="account-plans">
      <SectionTitle
        icon={Crown}
        action={
          <Link to="/app/plans" className="text-sm font-bold text-brand hover:underline">
            {data?.isPaid ? "Extend or upgrade" : "See plans"}
          </Link>
        }
      >
        Current plan
      </SectionTitle>
      <div className="mt-4">
        {isLoading ? (
          <Skeleton className="h-14" />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.plans.length ? (
          <ul className="flex flex-col gap-2">
            {data.plans.map((p) => (
              <li key={`${p.slug}-${p.endsAt}`} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-sky px-4 py-3">
                <span className="font-bold text-ink">
                  {p.name}
                  {p.source === "admin_grant" ? <span className="ml-2 text-xs font-semibold text-slate-500">complimentary</span> : null}
                </span>
                <span className="flex items-center gap-2 text-sm text-slate-600">
                  <CalendarClock className="size-4 text-brand" /> until {formatDate(p.endsAt)}
                  <Chip tone="blue">{daysLeft(p.endsAt)}d left</Chip>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sky px-4 py-3">
            <p className="text-sm text-slate-600">
              <span className="font-bold text-ink">Free plan.</span> Free lessons and daily practice MCQs.
            </p>
            <Link to="/app/plans" className={cn(BTN_PRIMARY, "px-4 py-2")}>
              Upgrade
            </Link>
          </div>
        )}
      </div>
    </Card>
  );
}

const ORDER_TONES = { paid: "green", created: "amber", failed: "rose", refunded: "slate" };
const ORDER_LABELS = { paid: "Paid", created: "Pending", failed: "Failed", refunded: "Refunded" };

function OrdersCard() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["me-orders"],
    queryFn: async () => (await api.get("/me/orders")).orders,
    retry: retryServerErrors,
  });
  return (
    <Card className="p-5 sm:p-7" data-testid="account-orders">
      <SectionTitle icon={Receipt}>Order history</SectionTitle>
      <div className="mt-4">
        {isLoading ? (
          <Skeleton className="h-24" />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.length === 0 ? (
          <EmptyState icon={Receipt} title="No orders yet">
            Payments you make show up here.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-blue-50">
            {data.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3" data-testid={`order-${o.id}`}>
                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    {o.planName} <span className="text-sm font-normal capitalize text-slate-500">· {o.billing}</span>
                  </p>
                  <p className="tabular-nums text-xs text-slate-500">{formatDateTime(o.paidAt ?? o.createdAt)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="tabular-nums font-bold text-ink">{formatINR(o.amount)}</span>
                  <Chip tone={ORDER_TONES[o.status] ?? "slate"} data-testid="order-status">
                    {ORDER_LABELS[o.status] ?? o.status}
                  </Chip>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

/** A friendly "Chrome on macOS" from a user agent string. */
function describeAgent(ua = "") {
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : null;
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : null;
  if (!browser && !os) return ua ? ua.slice(0, 40) : "Unknown device";
  return [browser ?? "Browser", os && `on ${os}`].filter(Boolean).join(" ");
}

function SessionsCard() {
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["me-sessions"],
    queryFn: async () => (await api.get("/me/sessions")).sessions,
    retry: retryServerErrors,
  });
  const others = data?.filter((s) => !s.current).length ?? 0;
  const revoke = useMutation({
    mutationFn: () => api.del("/me/sessions"),
    onSuccess: () => {
      toast.success("Logged out of your other devices");
      queryClient.invalidateQueries({ queryKey: ["me-sessions"] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <Card className="p-5 sm:p-7" data-testid="account-sessions">
      <SectionTitle
        icon={Monitor}
        action={
          <button type="button" onClick={() => revoke.mutate()} disabled={!others || revoke.isPending} className={cn(BTN_SECONDARY, "px-4 py-1.5")} data-testid="account-logout-others">
            {revoke.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
            Log out other devices
          </button>
        }
      >
        Active sessions
      </SectionTitle>
      <div className="mt-4">
        {isLoading ? (
          <Skeleton className="h-16" />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <ul className="flex flex-col gap-2">
            {[...data]
              .sort((a, b) => Number(b.current) - Number(a.current) || new Date(b.lastSeenAt) - new Date(a.lastSeenAt))
              .map((s) => {
                const mobile = /Android|iPhone|iPad|Mobile/.test(s.userAgent ?? "");
                const Icon = mobile ? Smartphone : Monitor;
                return (
                  <li key={s.id} className={cn("flex items-center gap-3 rounded-2xl px-4 py-3", s.current ? "bg-blue-50" : "bg-sky")} data-testid={s.current ? "session-current" : "session-other"}>
                    <Icon className="size-5 shrink-0 text-brand" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink">{describeAgent(s.userAgent)}</p>
                      <p className="truncate tabular-nums text-xs text-slate-500">
                        {s.ip ?? "unknown IP"} · last active {formatDateTime(s.lastSeenAt)}
                      </p>
                    </div>
                    {s.current ? <Chip tone="green">This device</Chip> : null}
                  </li>
                );
              })}
          </ul>
        )}
      </div>
    </Card>
  );
}

/** App-style profile header: avatar, name, track and membership. */
function ProfileHeader({ user }) {
  return (
    <div className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#0F2E52] via-navy to-brand p-6 text-white sm:p-8" data-testid="profile-header">
      <span aria-hidden className="bg-dots-light absolute inset-0 opacity-70" />
      <span aria-hidden className="absolute -top-20 -right-10 size-64 rounded-full bg-glow/25 blur-3xl" />
      <div className="relative flex items-center gap-4 sm:gap-6">
        <span className="grid size-16 shrink-0 place-items-center rounded-full bg-white/15 font-heading text-2xl font-extrabold ring-4 ring-white/20 backdrop-blur sm:size-20 sm:text-3xl">
          {initials(user?.name)}
        </span>
        <div className="min-w-0">
          <h1 className="truncate font-heading text-2xl font-extrabold tracking-tight sm:text-3xl">{user?.name}</h1>
          <p className="truncate text-sm text-blue-100/80">{user?.email}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">{trackLabel(user)}</span>
            {user?.createdAt ? <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-blue-100">Member since {formatDate(user.createdAt, { month: "short", year: "numeric" })}</span> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
