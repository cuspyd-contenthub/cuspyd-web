import { Outlet } from "react-router";
import { AppShell } from "@/components/student/AppShell";

export function StudentLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
