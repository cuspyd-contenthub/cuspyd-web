import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, Eye, Pencil, Plus, ShieldCheck, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { btn } from "@/components/admin/buttons";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Chip } from "@/components/admin/StatusBadge";
import { surface } from "@/components/admin/styles";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { RoleEditorDialog } from "./RoleEditorDialog";
import { summarize } from "./permissionModel";

const holdsAll = (mine, permissions) => permissions.every((p) => mine.has(p));

/**
 * Role cards with create / edit / copy / delete.
 * Props: roles, groups, user (current admin), canManage (roles.manage).
 */
export function RolesPanel({ roles, groups, user, canManage }) {
  const queryClient = useQueryClient();
  const [editor, setEditor] = useState(null); // { mode, role, reason? }
  const [deleting, setDeleting] = useState(null);
  const mine = new Set(user.permissions ?? []);

  const remove = useMutation({
    mutationFn: (role) => api.del(`/admin/roles/${role.id}`),
    onSuccess: () => {
      toast.success("Role deleted");
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
    },
  });

  /** Why this admin can't edit a role (null when they can). */
  const editBlock = (role) => {
    if (!canManage) return "You need the “Create and edit roles” permission to change roles.";
    if (role.fullAccess) return "The owner role always has full access.";
    if (role.key === user.adminRole) return "You can't edit your own role — ask another admin.";
    if (!holdsAll(mine, role.permissions)) return "This role has permissions you don't have, so you can't edit it.";
    return null;
  };

  return (
    <div data-testid="roles-panel">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          {roles.length} roles · each admin has exactly one. Changes apply to members immediately.
        </p>
        {canManage ? (
          <button type="button" className={btn.primary} onClick={() => setEditor({ mode: "create", role: null })} data-testid="roles-new">
            <Plus /> New role
          </button>
        ) : null}
      </div>

      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" data-testid="roles-list">
        {roles.map((role) => {
          const block = editBlock(role);
          const summary = summarize(role.permissions);
          const deleteBlock = role.system ? "Built-in roles can't be deleted" : role.memberCount ? "Move its members to another role first" : null;
          return (
            <li key={role.id} className={cn(surface, "flex min-w-0 flex-col p-4")} data-testid="role-card" data-role={role.key}>
              <div className="flex items-start gap-3">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", role.fullAccess ? "bg-amber-50 text-amber-600" : "bg-blue-50 text-brand")}>
                  <ShieldCheck className="size-4.5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="truncate text-[15px] font-semibold text-ink">{role.name}</h3>
                    {role.fullAccess ? <Chip tone="amber">Full access</Chip> : null}
                    {role.system ? <Chip>Built-in</Chip> : <Chip tone="violet">Custom</Chip>}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[13px] text-slate-500">{role.description || "No description."}</p>
                </div>
              </div>

              <div className="mt-3 flex-1 rounded-lg bg-slate-50/80 px-3 py-2.5 text-[12.5px] leading-relaxed text-slate-600" data-testid="role-summary">
                {role.fullAccess ? (
                  <span>Everything, including the team, roles and settings.</span>
                ) : summary.length ? (
                  summary.map((s, i) => (
                    <span key={s.area}>
                      <span className="font-medium text-slate-800">{s.area}:</span> {s.actions.join(", ")}
                      {i < summary.length - 1 ? <span className="px-1.5 text-slate-300">·</span> : null}
                    </span>
                  ))
                ) : (
                  <span>No permissions yet.</span>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                  <Users className="size-3.5" aria-hidden />
                  {role.memberCount} member{role.memberCount === 1 ? "" : "s"}
                  <span className="text-slate-300">·</span>
                  {role.permissions.length} permission{role.permissions.length === 1 ? "" : "s"}
                </span>
                <div className="flex items-center gap-0.5">
                  {block ? (
                    <button type="button" className={btn.ghost} onClick={() => setEditor({ mode: "view", role, reason: block })} title={block} data-testid="role-view">
                      <Eye /> View
                    </button>
                  ) : (
                    <button type="button" className={btn.ghost} onClick={() => setEditor({ mode: "edit", role })} data-testid="role-edit">
                      <Pencil /> Edit
                    </button>
                  )}
                  {canManage && !role.fullAccess ? (
                    <button
                      type="button"
                      className={btn.icon}
                      onClick={() =>
                        setEditor({
                          mode: "create",
                          role: { ...role, id: undefined, sourceName: role.name, name: `${role.name} copy`, permissions: role.permissions.filter((p) => mine.has(p)) },
                        })
                      }
                      title="Copy into a new role"
                      aria-label={`Copy ${role.name}`}
                      data-testid="role-copy"
                    >
                      <Copy />
                    </button>
                  ) : null}
                  {canManage && !role.system ? (
                    <button
                      type="button"
                      className={cn(btn.icon, "hover:bg-rose-50 hover:text-rose-600")}
                      onClick={() => setDeleting(role)}
                      title={deleteBlock ?? "Delete role"}
                      aria-label={`Delete ${role.name}`}
                      data-testid="role-delete"
                    >
                      <Trash2 />
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <RoleEditorDialog
        open={Boolean(editor)}
        onOpenChange={(o) => !o && setEditor(null)}
        mode={editor?.mode ?? "create"}
        role={editor?.role}
        readOnlyReason={editor?.reason}
        groups={groups}
        myPermissions={user.permissions ?? []}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete the ${deleting?.name} role?`}
        description={
          deleting?.memberCount
            ? `${deleting.memberCount} admin${deleting.memberCount === 1 ? " still has" : "s still have"} this role. Move them to another role first.`
            : "This can't be undone. Nobody has this role right now."
        }
        confirmLabel="Delete role"
        danger
        onConfirm={() => remove.mutateAsync(deleting)}
        testId="role-delete-confirm"
      />
    </div>
  );
}
