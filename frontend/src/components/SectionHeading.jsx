import { Reveal } from "@/components/Reveal";
import { cn } from "@/lib/utils";

export function SectionHeading({
  overline,
  title,
  accent,
  sub,
  align = "center",
  dark = false,
}) {
  return (
    <Reveal
      className={cn(
        "max-w-2xl",
        align === "center" ? "mx-auto text-center" : "text-left",
      )}
    >
      <p
        className={cn(
          "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em]",
          dark ? "bg-white/10 text-aqua" : "bg-coral-soft text-pop",
        )}
      >
        {overline}
      </p>
      <h2
        className={cn(
          "mt-4 font-heading text-3xl font-extrabold leading-[1.1] tracking-tight text-balance sm:text-4xl lg:text-5xl",
          dark ? "text-white" : "text-ink",
        )}
      >
        {title}
        {accent ? (
          <span
            className={cn(dark ? "text-glow" : "text-gradient animate-shine")}
          >
            {" "}
            {accent}
          </span>
        ) : null}
      </h2>
      {sub ? (
        <p
          className={cn(
            "mt-4 text-base leading-relaxed sm:text-lg",
            dark ? "text-blue-100/80" : "text-slate-600",
          )}
        >
          {sub}
        </p>
      ) : null}
    </Reveal>
  );
}
