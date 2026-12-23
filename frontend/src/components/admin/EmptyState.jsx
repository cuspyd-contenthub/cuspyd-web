import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

/** Friendly empty state: icon, title, one line of guidance, optional action. */
export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)} data-testid="empty-state">
      <span className="relative grid size-12 place-items-center rounded-xl border border-slate-200 bg-white text-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
        <span aria-hidden className="absolute -inset-2 -z-10 rounded-2xl bg-gradient-to-b from-blue-50 to-transparent" />
        <Icon className="size-5" />
      </span>
      <p className="mt-4 text-sm font-semibold text-ink">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
