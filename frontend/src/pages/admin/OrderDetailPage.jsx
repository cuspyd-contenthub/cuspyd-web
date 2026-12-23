import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Undo2 } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { Card } from "@/components/admin/Card";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { PageHeader } from "@/components/admin/PageHeader";
import { ErrorState, Spinner } from "@/components/admin/QueryState";
import { Chip, StatusBadge } from "@/components/admin/StatusBadge";
import { btn } from "@/components/admin/buttons";
import { can } from "@/components/admin/roles";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, formatINR } from "@/lib/format";
import { entitlementState } from "@/components/admin/students/entitlementState";

const YEAR = ["", "1st", "2nd", "3rd", "Final"];

function Row({ label, children, mono }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-slate-100 py-2.5 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
      <dd className={`min-w-0 text-sm font-semibold break-all text-ink sm:text-right ${mono ? "tabular-nums text-xs" : ""}`}>{children}</dd>
    </div>
  );
}

function CopyId({ value }) {
  if (!value) return <span className="text-slate-400">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      {value}
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(value).then(() => toast.success("Copied"))}
        className="grid size-6 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-brand"
        aria-label="Copy"
        data-testid="copy-id"
      >
        <Copy className="size-3.5" />
      </button>
    </span>
  );
}

export function OrderDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const query = useQuery({ queryKey: ["admin", "order", id], queryFn: () => api.get(`/admin/orders/${id}`) });
  const refund = useMutation({
    mutationFn: () => api.post(`/admin/orders/${id}/refund`),
    onSuccess: () => {
      toast.success("Order marked refunded and access revoked");
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
  });

  if (query.isLoading) return <Spinner />;
  if (query.error)
    return (
      <>
        <PageHeader title="Order" back={{ to: "/admin/orders", label: "Orders" }} />
        <ErrorState error={query.error} onRetry={query.refetch} />
      </>
    );

  const { order: o, student, plan, entitlement: e } = query.data;
  const canRefund = can(user, "orders.refund") && o.status === "paid";

  return (
    <div data-testid="admin-order-detail">
      <PageHeader
        crumbs={[{ label: "Orders", to: "/admin/orders" }, { label: `${student.name} · ${plan.name}` }]}
        title={`${formatINR(o.amount)} · ${plan.name}`}
        description={`Order created ${formatDateTime(o.createdAt)}`}
        actions={
          <>
            <StatusBadge status={o.status} className="px-3 py-1 text-xs" />
            {canRefund ? (
              <button type="button" className={btn.secondary} onClick={() => setConfirm(true)} data-testid="order-mark-refunded">
                <Undo2 /> Mark refunded
              </button>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Payment" className="lg:self-start">
          <dl>
            <Row label="Amount">
              <span className="tabular-nums">{formatINR(o.amount)}</span> <span className="text-xs font-normal text-slate-500">{o.currency}</span>
            </Row>
            <Row label="Billing">
              <span className="capitalize">{o.billing}</span>
            </Row>
            <Row label="Status">
              <StatusBadge status={o.status} />
            </Row>
            <Row label="Paid at">{o.paidAt ? formatDateTime(o.paidAt) : "—"}</Row>
            {o.failureReason ? <Row label="Failure reason">{o.failureReason}</Row> : null}
            <Row label="Razorpay order id" mono>
              <CopyId value={o.razorpayOrderId} />
            </Row>
            <Row label="Razorpay payment id" mono>
              <CopyId value={o.razorpayPaymentId} />
            </Row>
            <Row label="Cuspyd order id" mono>
              <CopyId value={o.id} />
            </Row>
          </dl>
        </Card>

        <div className="grid gap-4">
          <Card title="Student">
            <dl>
              <Row label="Name">
                {can(user, "students.view") ? (
                  <Link to={`/admin/students/${student.id}`} className="text-brand hover:underline" data-testid="order-student-link">
                    {student.name}
                  </Link>
                ) : (
                  student.name
                )}
              </Row>
              <Row label="Email">{student.email}</Row>
              <Row label="Mobile">
                {student.phone ? (
                  <a href={`tel:${student.phone.replace(/\s/g, "")}`} className="tabular-nums text-brand hover:underline" data-testid="order-student-phone">
                    {student.phone}
                  </a>
                ) : (
                  "—"
                )}
              </Row>
            </dl>
          </Card>
          <Card title="Plan">
            <dl>
              <Row label="Plan">{plan.name}</Row>
              {o.bdsYear ? <Row label="BDS year">{YEAR[o.bdsYear]} year</Row> : null}
              <Row label="List price">
                <span className="tabular-nums">
                  {formatINR(plan.priceMonthly)}/mo · {formatINR(plan.priceAnnual)}/yr
                </span>
              </Row>
            </dl>
          </Card>
          <Card title="Access created">
            {e ? (
              <dl data-testid="order-entitlement">
                <Row label="Status">
                  <StatusBadge status={entitlementState(e)} />
                </Row>
                <Row label="Period">
                  {formatDate(e.startsAt)} → {formatDate(e.endsAt)}
                </Row>
                <Row label="Source">
                  <Chip tone="blue">Payment</Chip>
                </Row>
              </dl>
            ) : (
              <p className="text-sm text-slate-500" data-testid="order-no-entitlement">
                No access was created — the order was never paid.
              </p>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Mark this order refunded?"
        description={
          <>
            This records the refund and <strong>revokes the access</strong> this order unlocked. It doesn't move any money: issue the refund itself
            in the Razorpay dashboard first.
          </>
        }
        confirmLabel="Mark refunded"
        danger
        onConfirm={() => refund.mutateAsync()}
        testId="refund-confirm"
      />
    </div>
  );
}
