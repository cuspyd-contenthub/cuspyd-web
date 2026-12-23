import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, UserMinus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/admin/Avatar";
import { btn } from "@/components/admin/buttons";
import { Card } from "@/components/admin/Card";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataTable } from "@/components/admin/DataTable";
import { FormDialog, fieldErrors } from "@/components/admin/FormDialog";
import { FormField, NativeSelect, inputClass } from "@/components/admin/FormField";
import { Chip, StatusBadge } from "@/components/admin/StatusBadge";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { validateEmail } from "@/lib/validation";

const grantable = (mine, role) => role.fullAccess ? mine.fullAccess : role.permissions.every((p) => mine.set.has(p));

/** Roles this admin may hand out (you can't grant what you don't have), plus the current one. */
function roleOptions(roles, mine, currentId) {
  return roles.filter((r) => r.id === currentId || grantable(mine, r)).map((r) => ({ value: String(r.id), label: r.name }));
}

function AddAdminDialog({ open, onOpenChange, roles, mine }) {
  const queryClient = useQueryClient();
  const firstGrantable = roles.find((r) => !r.fullAccess && grantable(mine, r)) ?? roles.find((r) => grantable(mine, r));
  const [form, setForm] = useState({ email: "", name: "", roleId: "" });
  const [local, setLocal] = useState({});
  const add = useMutation({
    mutationFn: () => api.post("/admin/admins", { email: form.email.trim(), name: form.name.trim(), roleId: Number(form.roleId) }),
    onSuccess: () => {
      toast.success("Admin added. They can log in with an email code.");
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      onOpenChange(false);
    },
  });
  useEffect(() => {
    if (!open) return;
    setForm({ email: "", name: "", roleId: firstGrantable ? String(firstGrantable.id) : "" });
    setLocal({});
    add.reset();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const errs = { ...fieldErrors(add.error), ...local };
  const role = roles.find((r) => String(r.id) === form.roleId);
  const submit = () => {
    const e = {};
    const emailErr = validateEmail(form.email);
    if (emailErr) e.email = emailErr;
    if (!form.name.trim()) e.name = "Enter their name";
    if (!form.roleId) e.roleId = "Pick a role";
    setLocal(e);
    if (!Object.keys(e).length) add.mutate();
  };
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add an admin"
      description="If this email already has a student account, it's promoted to admin and logged out. Otherwise a new account is created. They log in with an emailed code."
      onSubmit={submit}
      submitLabel="Add admin"
      busy={add.isPending}
      error={add.error && !Object.keys(fieldErrors(add.error)).length ? errorMessage(add.error) : null}
      testId="add-admin-dialog"
    >
      <FormField label="Email" htmlFor="admin-email" error={errs.email}>
        <Input id="admin-email" type="email" className={inputClass} value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} aria-invalid={Boolean(errs.email)} data-testid="admin-email-input" />
      </FormField>
      <FormField label="Name" htmlFor="admin-name" error={errs.name}>
        <Input id="admin-name" className={inputClass} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} aria-invalid={Boolean(errs.name)} data-testid="admin-name-input" />
      </FormField>
      <FormField label="Role" htmlFor="admin-role" error={errs.roleId} hint={role?.description || "You can only give roles whose permissions you have yourself."}>
        <NativeSelect id="admin-role" value={form.roleId} onChange={(roleId) => setForm((f) => ({ ...f, roleId }))} options={roleOptions(roles, mine)} data-testid="admin-role-select" />
      </FormField>
    </FormDialog>
  );
}

/**
 * Admin team table. Props: admins, roles, user, canManage (team.manage), isLoading, error, onRetry.
 */
export function MembersPanel({ admins, roles, user, canManage, isLoading, error, onRetry }) {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [pending, setPending] = useState(null); // { admin, role } — role null = remove
  const mine = { set: new Set(user.permissions ?? []), fullAccess: roles.find((r) => r.key === user.adminRole)?.fullAccess ?? false };
  const byKey = Object.fromEntries(roles.map((r) => [r.key, r]));

  const change = useMutation({
    mutationFn: ({ admin, role }) => api.patch(`/admin/admins/${admin.id}`, { roleId: role ? role.id : null }),
    onSuccess: (_d, { role }) => {
      toast.success(role ? "Role changed" : "Admin access removed");
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
    },
  });

  /** Why the current admin can't change this member (null when they can). */
  const lock = (a) => {
    if (!canManage) return "You need the “Add admins and change their roles” permission.";
    if (a.id === user.id) return "You can't change your own role.";
    if (byKey[a.adminRole]?.fullAccess && !mine.fullAccess) return "Only an owner can change another owner.";
    return null;
  };

  return (
    <div data-testid="members-panel">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          {admins ? `${admins.length} admin${admins.length === 1 ? "" : "s"}` : "Loading…"} · removing someone turns their account back into a student account.
        </p>
        {canManage ? (
          <button type="button" className={btn.primary} onClick={() => setAdding(true)} data-testid="admins-add">
            <Plus /> Add admin
          </button>
        ) : null}
      </div>
      <Card bodyClassName="p-0">
        <DataTable
          testId="admins-table"
          isLoading={isLoading}
          error={error}
          onRetry={onRetry}
          rows={admins}
          empty="No admins yet."
          minWidth={760}
          columns={[
            {
              key: "name",
              header: "Admin",
              cell: (a) => (
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={a.name} />
                  <div className="min-w-0 max-w-64">
                    <p className="flex items-center gap-1.5 truncate font-medium text-ink">
                      <span className="truncate">{a.name}</span>
                      {a.id === user.id ? <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">You</span> : null}
                    </p>
                    <p className="truncate text-xs text-slate-500">{a.email}</p>
                  </div>
                </div>
              ),
            },
            {
              key: "role",
              header: "Role",
              cell: (a) => {
                const role = byKey[a.adminRole];
                const why = lock(a);
                if (why || !role) {
                  return (
                    <span title={canManage ? (why ?? undefined) : undefined}>
                      <Chip tone={role?.fullAccess ? "amber" : role?.system ? "blue" : "violet"}>{a.roleName ?? a.adminRole ?? "No role"}</Chip>
                    </span>
                  );
                }
                return (
                  <NativeSelect
                    aria-label={`Role for ${a.name}`}
                    value={String(role.id)}
                    onChange={(id) => {
                      const next = roles.find((r) => String(r.id) === id);
                      if (next && next.id !== role.id) setPending({ admin: a, role: next });
                    }}
                    options={roleOptions(roles, mine, role.id)}
                    className="h-8 w-40 text-[13px]"
                    data-testid="admin-role-change"
                  />
                );
              },
            },
            { key: "status", header: "Status", cell: (a) => <StatusBadge status={a.status ?? "active"} /> },
            {
              key: "lastLoginAt",
              header: "Last login",
              cell: (a) => <span className="whitespace-nowrap text-slate-500">{a.lastLoginAt ? formatDateTime(a.lastLoginAt) : "Never"}</span>,
            },
            ...(canManage
              ? [
                  {
                    key: "remove",
                    header: <span className="sr-only">Actions</span>,
                    className: "text-right",
                    cell: (a) => {
                      const why = lock(a);
                      return (
                        <span title={why ?? undefined}>
                          <button
                            type="button"
                            className={btn.dangerGhost}
                            disabled={Boolean(why)}
                            onClick={() => setPending({ admin: a, role: null })}
                            data-testid="admin-remove"
                          >
                            <UserMinus /> Remove
                          </button>
                        </span>
                      );
                    },
                  },
                ]
              : []),
          ]}
        />
      </Card>

      <AddAdminDialog open={adding} onOpenChange={setAdding} roles={roles} mine={mine} />
      <ConfirmDialog
        open={Boolean(pending)}
        onOpenChange={(o) => !o && setPending(null)}
        title={pending?.role ? `Change ${pending.admin.name} to ${pending.role.name}?` : `Remove ${pending?.admin.name} from the team?`}
        description={
          pending?.role
            ? `${pending.role.description || `They get the ${pending.role.name} role's permissions.`} Their access changes immediately.`
            : "They lose admin access and are logged out. Their account becomes a regular student account."
        }
        confirmLabel={pending?.role ? "Change role" : "Remove admin"}
        danger={!pending?.role || pending?.role?.fullAccess}
        onConfirm={() => change.mutateAsync(pending)}
        testId="admin-change-confirm"
      />
    </div>
  );
}
