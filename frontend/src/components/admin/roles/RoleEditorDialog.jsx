import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2, LoaderCircle, Lock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { btn } from "@/components/admin/buttons";
import { fieldErrors } from "@/components/admin/FormDialog";
import { FormField, inputClass } from "@/components/admin/FormField";
import { Chip } from "@/components/admin/StatusBadge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { allKeys, labelMap, requiresOf, togglePermission } from "./permissionModel";

const CANT_GRANT = "You can't grant what you don't have";

/**
 * Create / edit / view a role with a permission matrix.
 * Props: open, onOpenChange, mode ("create" | "edit" | "view"), role? (existing or a copy's
 * starting values), groups (permissionGroups from the API), myPermissions (the current admin's).
 */
export function RoleEditorDialog({ open, onOpenChange, mode, role, groups, myPermissions, readOnlyReason }) {
  const queryClient = useQueryClient();
  const keys = useMemo(() => allKeys(groups), [groups]);
  const labels = useMemo(() => labelMap(groups), [groups]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState([]);
  const [localErr, setLocalErr] = useState({});
  const readOnly = mode === "view" || role?.fullAccess;
  const mine = new Set(myPermissions);

  useEffect(() => {
    if (!open) return;
    setName(role?.name ?? "");
    setDescription(role?.description ?? "");
    setSelected(role?.fullAccess ? keys : (role?.permissions ?? []));
    setLocalErr({});
  }, [open, role, keys]);

  const focusName = () => setTimeout(() => document.getElementById("role-name")?.focus(), 0);
  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), description: description.trim(), permissions: selected };
      return mode === "edit" ? api.patch(`/admin/roles/${role.id}`, body) : api.post("/admin/roles", body);
    },
    onSuccess: () => {
      toast.success(mode === "edit" ? "Role saved. Members get the new access right away." : "Role created");
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      onOpenChange(false);
    },
    onError: (err) => {
      if (err?.body?.fields?.name) focusName();
    },
  });
  useEffect(() => {
    if (open) save.reset();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const errs = { ...fieldErrors(save.error), ...localErr };
  const generalError = save.error && !Object.keys(fieldErrors(save.error)).length ? errorMessage(save.error) : null;
  const set = new Set(selected);

  const toggle = (key, on) => setSelected((s) => togglePermission(s, key, on, keys));
  const toggleGroup = (group, on) =>
    setSelected((s) => group.permissions.filter((p) => mine.has(p.key)).reduce((acc, p) => togglePermission(acc, p.key, on, keys), s));

  const submit = (e) => {
    e.preventDefault();
    if (readOnly) return;
    const le = {};
    if (!name.trim()) le.name = "Give the role a name";
    if (!selected.length) le.permissions = "Pick at least one permission";
    setLocalErr(le);
    if (le.name) focusName();
    if (!Object.keys(le).length) save.mutate();
  };

  const title = mode === "create" ? (role ? `Copy of ${role.sourceName}` : "New role") : role?.name;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92svh] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-3xl" data-testid="role-editor">
        <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader className="border-b border-slate-100 px-5 pt-5 pb-4 pr-12 sm:px-6">
            <DialogTitle className="flex flex-wrap items-center gap-2 font-heading text-lg font-semibold text-ink">
              {mode === "create" ? title : mode === "edit" ? `Edit ${role?.name}` : role?.name}
              {role?.fullAccess ? <Chip tone="amber">Full access</Chip> : null}
              {mode !== "create" && role?.system ? <Chip>Built-in</Chip> : null}
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600">
              {role?.fullAccess
                ? "The owner role always has every permission. It can't be changed."
                : readOnly
                  ? (readOnlyReason ?? "You can see this role but not change it.")
                  : "Choose exactly what people with this role can see and do. The server enforces every permission."}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
            <div className="grid gap-4 sm:grid-cols-[1fr_1.4fr]">
              <FormField label="Name" htmlFor="role-name" error={errs.name}>
                <Input
                  id="role-name"
                  className={inputClass}
                  value={name}
                  maxLength={60}
                  disabled={readOnly}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Counsellor"
                  aria-invalid={Boolean(errs.name)}
                  data-testid="role-name-input"
                />
              </FormField>
              <FormField label="Description" htmlFor="role-description" error={errs.description}>
                <Input
                  id="role-description"
                  className={inputClass}
                  value={description}
                  maxLength={300}
                  disabled={readOnly}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What this role is for"
                  data-testid="role-description-input"
                />
              </FormField>
            </div>

            <div className="mt-5 flex items-baseline justify-between gap-3">
              <h3 className="text-[13px] font-semibold text-ink">Permissions</h3>
              <span className="text-xs text-slate-500 tabular-nums" data-testid="role-permission-count">
                {selected.length} of {keys.length} selected
              </span>
            </div>
            {errs.permissions ? (
              <p className="mt-1 text-xs font-medium text-rose-600" role="alert">
                {errs.permissions}
              </p>
            ) : null}

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {groups.map((group) => {
                const on = group.permissions.filter((p) => set.has(p.key)).length;
                const grantable = group.permissions.filter((p) => mine.has(p.key));
                const allOn = grantable.length > 0 && grantable.every((p) => set.has(p.key));
                const gid = `role-group-${group.label.toLowerCase()}`;
                return (
                  <fieldset key={group.label} className="min-w-0 rounded-xl border border-slate-200/80 bg-white" data-testid={gid}>
                    <legend className="sr-only">{group.label}</legend>
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-2 rounded-t-xl">
                      <span className="text-[13px] font-semibold text-ink">
                        {group.label} <span className="ml-1 font-normal text-slate-500 tabular-nums">{on}/{group.permissions.length}</span>
                      </span>
                      <label className={cn("flex items-center gap-1.5 text-xs font-medium text-slate-600", readOnly || !grantable.length ? "opacity-50" : "cursor-pointer")}>
                        <input
                          type="checkbox"
                          className="size-3.5 accent-[#197CD6]"
                          checked={allOn}
                          ref={(el) => el && (el.indeterminate = on > 0 && !allOn)}
                          disabled={readOnly || !grantable.length}
                          onChange={(e) => toggleGroup(group, e.target.checked)}
                          data-testid={`${gid}-all`}
                        />
                        All
                      </label>
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {group.permissions.map((p) => {
                        const held = mine.has(p.key);
                        const disabled = readOnly || !held;
                        const needs = disabled ? [] : requiresOf(p.key, keys).filter((k) => !set.has(k));
                        const id = `perm-${p.key.replace(".", "-")}`;
                        return (
                          <li key={p.key}>
                            <label
                              htmlFor={id}
                              title={!readOnly && !held ? CANT_GRANT : undefined}
                              className={cn(
                                "flex items-start gap-2.5 px-3 py-2 text-sm",
                                disabled ? "cursor-not-allowed" : "cursor-pointer hover:bg-slate-50",
                              )}
                            >
                              <input
                                id={id}
                                type="checkbox"
                                checked={set.has(p.key)}
                                disabled={disabled}
                                onChange={(e) => toggle(p.key, e.target.checked)}
                                className="mt-0.5 size-4 shrink-0 accent-[#197CD6]"
                                data-testid={id}
                              />
                              <span className="min-w-0 flex-1">
                                <span className={cn("block", !readOnly && !held ? "text-slate-400" : "text-slate-800")}>{p.label}</span>
                                {needs.length ? (
                                  <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                                    <Link2 className="size-3" aria-hidden /> Also turns on {needs.map((k) => labels[k]?.toLowerCase()).join(", ")}
                                  </span>
                                ) : null}
                              </span>
                              {!readOnly && !held ? <Lock className="mt-0.5 size-3.5 shrink-0 text-slate-300" aria-label={CANT_GRANT} /> : null}
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </fieldset>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-6">
            {generalError ? (
              <p className="rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 sm:mr-auto" role="alert" data-testid="role-editor-error">
                {generalError}
              </p>
            ) : null}
            <button type="button" className={btn.secondary} onClick={() => onOpenChange(false)} data-testid="role-editor-cancel">
              {readOnly ? "Close" : "Cancel"}
            </button>
            {readOnly ? null : (
              <button type="submit" className={btn.primary} disabled={save.isPending} data-testid="role-editor-save">
                {save.isPending ? <LoaderCircle className="animate-spin" /> : null}
                {mode === "edit" ? "Save changes" : "Create role"}
              </button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
