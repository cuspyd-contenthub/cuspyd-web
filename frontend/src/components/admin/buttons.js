/**
 * Class strings for admin buttons, for <Button className={btn.primary}> or a <Link>.
 * Rounded rectangles, 36px tall (32px for ghost/sm variants).
 */
const base =
  "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-brand/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4";

export const btn = {
  primary: `${base} h-9 bg-brand px-3.5 text-white shadow-[0_1px_2px_rgba(25,124,214,0.35),inset_0_1px_0_rgba(255,255,255,0.15)] hover:bg-[#156BBB]`,
  secondary: `${base} h-9 border border-slate-200 bg-white px-3.5 text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:bg-slate-50 hover:text-ink`,
  danger: `${base} h-9 bg-rose-600 px-3.5 text-white shadow-[0_1px_2px_rgba(225,29,72,0.3)] hover:bg-rose-700`,
  dangerGhost: `${base} h-8 px-2.5 text-[13px] text-rose-600 hover:bg-rose-50 [&_svg]:size-3.5`,
  ghost: `${base} h-8 px-2.5 text-[13px] text-slate-600 hover:bg-slate-100 hover:text-ink [&_svg]:size-3.5`,
  icon: `${base} size-8 text-slate-500 hover:bg-slate-100 hover:text-ink`,
};
