import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Ban, EyeOff, LogOut, Mail, Pencil, Phone, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { Card } from "@/components/admin/Card";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader } from "@/components/admin/PageHeader";
import { ErrorState, Spinner } from "@/components/admin/QueryState";
import { Chip, StatusBadge } from "@/components/admin/StatusBadge";
import { btn } from "@/components/admin/buttons";
import { EditStudentDialog } from "@/components/admin/students/EditStudentDialog";
import { GrantAccessDialog } from "@/components/admin/students/GrantAccessDialog";
import { entitlementState } from "@/components/admin/students/entitlementState";
import { can } from "@/components/admin/roles";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, formatINR, trackLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

const YEAR = ["", "1st", "2nd", "3rd", "Final"];

function Detail({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold break-words text-ink">{children}</dd>
    </div>
  );
}

export function StudentDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const canEdit = can(user, "students.edit");
  const canSuspend = can(user, "students.suspend");
  const canGrant = can(user, "students.grant");
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null); // "edit" | "grant" | "status" | "logout" | { revoke: entitlement }
  const query = useQuery({ queryKey: ["admin", "student", id], queryFn: () => api.get(`/admin/students/${id}`) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });

  const setStatus = useMutation({
    mutationFn: (status) => api.patch(`/admin/students/${id}`, { status }),
    onSuccess: (_d, status) => {
      toast.success(status === "suspended" ? "Student suspended and logged out" : "Student reactivated");
      refresh();
    },
  });
  const revoke = useMutation({
    mutationFn: (entId) => api.post(`/admin/students/${id}/entitlements/${entId}/revoke`),
    onSuccess: () => {
      toast.success("Access revoked");
      refresh();
    },
  });
  const logoutAll = useMutation({
    mutationFn: () => api.post(`/admin/students/${id}/logout`),
    onSuccess: () => {
      toast.success("Logged out of all devices");
      refresh();
    },
  });

  if (query.isLoading) return <Spinner />;
  if (query.error)
    return (
      <>
        <PageHeader title="Student" back={{ to: "/admin/students", label: "Students" }} />
        <ErrorState error={query.error} onRetry={query.refetch} />
      </>
    );

  const { student: s, entitlements, orders, stats } = query.data;
  const suspended = s.status === "suspended";
  const accuracy = stats.mcqsAnswered ? Math.round((stats.mcqsCorrect / stats.mcqsAnswered) * 100) : null;

  return (
    <div data-testid="admin-student-detail">
      <PageHeader
        crumbs={[{ label: "Students", to: "/admin/students" }, { label: s.name }]}
        title={s.name}
        description={
          <>
            {trackLabel(s)} · {s.email}
            {s.phone && !s.piiMasked ? (
              <>
                {" · "}
                <a href={`tel:${s.phone.replace(/\s/g, "")}`} className="tabular-nums font-semibold text-ink hover:text-brand" data-testid="student-header-phone">
                  {s.phone}
                </a>
              </>
            ) : null}
            {` · joined ${formatDate(s.createdAt)}`}
          </>
        }
        actions={
          canSuspend || canGrant ? (
            <>
              {canSuspend ? (
                <button type="button" className={btn.secondary} onClick={() => setDialog("logout")} data-testid="student-logout-all">
                  <LogOut /> Log out all devices
                </button>
              ) : null}
              {canGrant ? (
                <button type="button" className={btn.primary} onClick={() => setDialog("grant")} data-testid="student-grant-access">
                  <Plus /> Grant access
                </button>
              ) : null}
            </>
          ) : null
        }
      />

      {suspended ? (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" data-testid="student-suspended-banner">
          <Ban className="mt-0.5 size-4 shrink-0" />
          <p>
            <span className="font-bold">Suspended.</span> This student can't log in.{canSuspend ? " Reactivate them to restore access." : ""}
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card
          title="Profile"
          className="lg:col-span-1 lg:self-start"
          actions={
            canEdit ? (
              <button type="button" className={btn.ghost} onClick={() => setDialog("edit")} data-testid="student-edit">
                <Pencil /> Edit
              </button>
            ) : null
          }
        >
          <dl className="grid gap-4">
            <Detail label="Email">
              <span className="inline-flex max-w-full items-center gap-1.5 break-all">
                <Mail className="size-3.5 shrink-0 text-slate-400" /> {s.email}
                {s.emailVerifiedAt ? <BadgeCheck className="size-4 shrink-0 text-emerald-500" aria-label="Verified" /> : null}
              </span>
            </Detail>
            <Detail label="Mobile">
              {s.phone && s.piiMasked ? (
                <span className="tabular-nums text-slate-600">{s.phone}</span>
              ) : s.phone ? (
                <a href={`tel:${s.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 tabular-nums text-brand hover:underline" data-testid="student-detail-phone">
                  <Phone className="size-3.5" /> {s.phone}
                </a>
              ) : (
                <span className="text-slate-400">Not given</span>
              )}
            </Detail>
            <div className="grid grid-cols-2 gap-4">
              <Detail label="Track">{s.track === "mds" ? "NEET MDS / NExT" : "BDS"}</Detail>
              <Detail label="BDS year">{s.track === "bds" ? `${YEAR[s.bdsYear]} year` : "—"}</Detail>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Detail label="Status">
                <StatusBadge status={s.status} />
              </Detail>
              <Detail label="Last login">{s.lastLoginAt ? formatDateTime(s.lastLoginAt) : "Never"}</Detail>
            </div>
          </dl>
          {s.piiMasked ? (
            <p className="mt-4 flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-500" data-testid="student-pii-note">
              <EyeOff className="size-3.5 shrink-0 text-slate-400" /> Contact details hidden for your role
            </p>
          ) : null}
          {canSuspend ? (
          <div className="mt-5 border-t border-slate-100 pt-4">
            {suspended ? (
              <button type="button" className={btn.secondary} onClick={() => setDialog("status")} data-testid="student-reactivate">
                <RotateCcw /> Reactivate
              </button>
            ) : (
              <button type="button" className={cn(btn.dangerGhost, "-ml-2.5")} onClick={() => setDialog("status")} data-testid="student-suspend">
                <Ban /> Suspend account
              </button>
            )}
          </div>
          ) : null}
        </Card>

        <div className="grid min-w-0 content-start gap-4 lg:col-span-2">
          <Card title="Access" description="Plans this student has, from payments and admin grants." bodyClassName="p-0">
            <DataTable
              testId="student-access"
              rows={entitlements}
              empty="No plans yet. This student is on the free tier."
              columns={[
                {
                  key: "plan",
                  header: "Plan",
                  cell: (e) => (
                    <div>
                      <p className="font-semibold whitespace-nowrap text-ink">{e.plan}</p>
                      {e.bdsYear ? <p className="text-xs text-slate-500">{YEAR[e.bdsYear]} year BDS</p> : null}
                      {e.note ? <p className="max-w-56 truncate text-xs text-slate-500" title={e.note}>“{e.note}”</p> : null}
                    </div>
                  ),
                },
                { key: "source", header: "Source", cell: (e) => <Chip tone={e.source === "payment" ? "blue" : "amber"}>{e.source === "payment" ? "Payment" : "Admin grant"}</Chip> },
                {
                  key: "period",
                  header: "Period",
                  cell: (e) => (
                    <span className="text-xs whitespace-nowrap text-slate-600">
                      {formatDate(e.startsAt)} → {formatDate(e.endsAt)}
                    </span>
                  ),
                },
                { key: "status", header: "Status", cell: (e) => <StatusBadge status={entitlementState(e)} /> },
                {
                  key: "actions",
                  header: "",
                  className: "text-right",
                  cell: (e) =>
                    canGrant && e.status === "active" && new Date(e.endsAt) > new Date() ? (
                      <button type="button" className={btn.dangerGhost} onClick={() => setDialog({ revoke: e })} data-testid="entitlement-revoke">
                        Revoke
                      </button>
                    ) : null,
                },
              ]}
            />
          </Card>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["MCQs answered", stats.mcqsAnswered.toLocaleString("en-IN")],
              ["Accuracy", accuracy == null ? "—" : `${accuracy}%`],
              ["Tests taken", stats.testsTaken.toLocaleString("en-IN")],
              ["Active sessions", stats.activeSessions.toLocaleString("en-IN")],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3" data-testid="student-stat">
                <p className="text-[11px] font-medium text-slate-500">{label}</p>
                <p className="mt-1 font-heading text-xl font-semibold text-ink">{value}</p>
              </div>
            ))}
          </div>

          <Card title="Orders" bodyClassName="p-0">
            <DataTable
              testId="student-orders"
              rows={orders}
              empty="No orders."
              columns={[
                {
                  key: "plan",
                  header: "Plan",
                  cell: (o) =>
                    can(user, "orders.view") ? (
                      <Link to={`/admin/orders/${o.id}`} className="font-semibold whitespace-nowrap text-brand hover:underline" data-testid="student-order-link">
                        {o.planName}
                      </Link>
                    ) : (
                      <span className="font-semibold whitespace-nowrap text-ink">{o.planName}</span>
                    ),
                },
                { key: "billing", header: "Billing", cell: (o) => <span className="capitalize">{o.billing}</span> },
                { key: "amount", header: "Amount", cell: (o) => <span className="tabular-nums font-semibold text-ink">{formatINR(o.amount)}</span> },
                { key: "status", header: "Status", cell: (o) => <StatusBadge status={o.status} /> },
                { key: "createdAt", header: "Created", cell: (o) => <span className="whitespace-nowrap text-slate-500">{formatDateTime(o.createdAt)}</span> },
              ]}
            />
          </Card>
        </div>
      </div>

      {canEdit ? <EditStudentDialog student={s} open={dialog === "edit"} onOpenChange={(o) => setDialog(o ? "edit" : null)} /> : null}
      {canGrant ? <GrantAccessDialog student={s} open={dialog === "grant"} onOpenChange={(o) => setDialog(o ? "grant" : null)} /> : null}
      <ConfirmDialog
        open={dialog === "status"}
        onOpenChange={(o) => setDialog(o ? "status" : null)}
        title={suspended ? `Reactivate ${s.name}?` : `Suspend ${s.name}?`}
        description={
          suspended
            ? "They'll be able to log in again. Their plans are unchanged."
            : "They'll be logged out on every device straight away and can't log in until reactivated. Their plans keep running."
        }
        confirmLabel={suspended ? "Reactivate" : "Suspend"}
        danger={!suspended}
        onConfirm={() => setStatus.mutateAsync(suspended ? "active" : "suspended")}
        testId="status-confirm"
      />
      <ConfirmDialog
        open={dialog === "logout"}
        onOpenChange={(o) => setDialog(o ? "logout" : null)}
        title="Log out of all devices?"
        description={`Ends all ${stats.activeSessions} active session${stats.activeSessions === 1 ? "" : "s"}. ${s.name} can log straight back in with an email code.`}
        confirmLabel="Log out everywhere"
        onConfirm={() => logoutAll.mutateAsync()}
        testId="logout-confirm"
      />
      <ConfirmDialog
        open={Boolean(dialog?.revoke)}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Revoke this access?"
        description={
          dialog?.revoke
            ? `${s.name} loses ${dialog.revoke.plan} immediately.${dialog.revoke.source === "payment" ? " This doesn't refund the payment — issue refunds in the Razorpay dashboard." : ""}`
            : null
        }
        confirmLabel="Revoke access"
        danger
        onConfirm={() => revoke.mutateAsync(dialog.revoke.id)}
        testId="revoke-confirm"
      />
    </div>
  );
}
