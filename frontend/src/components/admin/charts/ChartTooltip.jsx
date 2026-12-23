/** Floating readout for charts: value first (strong), label second. Positioned in the chart box's pixel space. */
export function ChartTooltip({ x, y, width, value, label }) {
  const left = Math.min(Math.max(x, 70), width - 70);
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl bg-ink px-3 py-2 text-center shadow-lg"
      style={{ left, top: Math.max(y - 10, 34) }}
      role="status"
      data-testid="chart-tooltip"
    >
      <p className="tabular-nums text-sm font-bold whitespace-nowrap text-white">{value}</p>
      <p className="text-[11px] whitespace-nowrap text-aqua">{label}</p>
    </div>
  );
}
