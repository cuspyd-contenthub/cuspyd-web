import { useQuery } from "@tanstack/react-query";
import { KeyRound, Users } from "lucide-react";
import { useSearchParams } from "react-router";
import { PageHeader } from "@/components/admin/PageHeader";
import { ErrorState } from "@/components/admin/QueryState";
import { MembersPanel } from "@/components/admin/roles/MembersPanel";
import { RolesPanel } from "@/components/admin/roles/RolesPanel";
import { can, roleLabel } from "@/components/admin/roles";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const TABS = [
  { value: "members", label: "Members", icon: Users },
  { value: "roles", label: "Roles", icon: KeyRound },
];

export function AdminsPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "roles" ? "roles" : "members";
  const canManageTeam = can(user, "team.manage");
  const canManageRoles = can(user, "roles.manage");

  const admins = useQuery({ queryKey: ["admin", "admins"], queryFn: async () => (await api.get("/admin/admins")).admins });
  const roles = useQuery({ queryKey: ["admin", "roles"], queryFn: () => api.get("/admin/roles") });
  const count = { members: admins.data?.length, roles: roles.data?.roles.length };

  return (
    <div data-testid="admin-admins">
      <PageHeader
        title="Team & roles"
        crumbs={[{ label: "Team" }]}
        description={
          canManageTeam || canManageRoles
            ? "Who can use this portal, and exactly what each role is allowed to see and do."
            : `Who can use this portal. You're signed in as ${roleLabel(user)}, which can view the team but not change it.`
        }
      />

      <div className="mb-5 flex gap-1 border-b border-slate-200" role="tablist" aria-label="Team sections">
        {TABS.map((t) => {
          const active = tab === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setParams(t.value === "members" ? {} : { tab: t.value }, { replace: true })}
              className={cn(
                "relative -mb-px flex h-10 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors",
                active ? "border-brand text-brand" : "border-transparent text-slate-500 hover:text-ink",
              )}
              data-testid={`team-tab-${t.value}`}
            >
              <t.icon className="size-4" aria-hidden />
              {t.label}
              {count[t.value] != null ? (
                <span className={cn("rounded-md px-1.5 text-xs tabular-nums", active ? "bg-blue-50 text-brand" : "bg-slate-100 text-slate-500")}>{count[t.value]}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {roles.error ? (
        <ErrorState error={roles.error} onRetry={roles.refetch} />
      ) : tab === "members" ? (
        <MembersPanel
          admins={admins.data}
          roles={roles.data?.roles ?? []}
          user={user}
          canManage={canManageTeam && Boolean(roles.data)}
          isLoading={admins.isLoading || roles.isLoading}
          error={admins.error}
          onRetry={admins.refetch}
        />
      ) : roles.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl border border-slate-200/80 bg-white" />
          ))}
        </div>
      ) : (
        <RolesPanel roles={roles.data.roles} groups={roles.data.permissionGroups} user={user} canManage={canManageRoles} />
      )}
    </div>
  );
}
