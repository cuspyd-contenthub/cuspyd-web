import { cn } from "@/lib/utils";
import { divider, sectionTitle, surface } from "./styles";

/** White admin card. Props: title?, description?, actions?, className, bodyClassName, children. */
export function Card({ title, description, actions, className, bodyClassName, children, ...props }) {
  return (
    <section className={cn("min-w-0", surface, className)} {...props}>
      {title || actions ? (
        <header className={cn("flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5", divider)}>
          <div className="min-w-0">
            {title ? <h2 className={sectionTitle}>{title}</h2> : null}
            {description ? <p className="mt-0.5 text-[13px] text-slate-500">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}
