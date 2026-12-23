import { AnalyticsDashboard } from "@/components/admin/analytics/AnalyticsDashboard";
import { OperationalDashboard } from "@/components/admin/analytics/OperationalDashboard";
import { can } from "@/components/admin/roles";
import { useAuth } from "@/lib/auth";

/** Management analytics for roles with analytics.view; the operational overview otherwise. */
export function DashboardPage() {
  const { user } = useAuth();
  return can(user, "analytics.view") ? <AnalyticsDashboard /> : <OperationalDashboard />;
}
