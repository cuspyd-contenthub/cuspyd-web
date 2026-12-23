import { useState } from "react";
import { AXIS_TEXT, BRAND, GRID, columnPath, longDay, niceTicks, shortDay, useWidth } from "./chartUtils";
import { ChartTooltip } from "./ChartTooltip";

const PAD = { top: 12, right: 12, bottom: 26, left: 44 };

/**
 * Daily series as columns ("bar") or an area line ("area"), single brand series.
 * Props: data [{ day: "YYYY-MM-DD", value }], kind, height, formatValue(v) for tooltip,
 * formatTick(v) for the y axis, label (accessible name), testId.
 * Hover/focus shows a tooltip; arrow keys move between days when focused.
 */
export function TimeSeriesChart({ data, kind = "bar", height = 220, formatValue = String, formatTick = String, label, testId }) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState(null);
  const n = data.length;
  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(max, 4);
  const top = ticks[ticks.length - 1] || 1;
  const band = plotW / Math.max(n, 1);
  const xMid = (i) => PAD.left + band * i + band / 2;
  const yOf = (v) => PAD.top + plotH - (v / top) * plotH;
  const barW = Math.min(24, Math.max(2, band - 2));
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 64))));

  const pick = (clientX, rect) => {
    const i = Math.floor((clientX - rect.left - PAD.left) / band);
    setActive(i >= 0 && i < n ? i : null);
  };

  const line = data.map((d, i) => `${i ? "L" : "M"}${xMid(i)},${yOf(d.value)}`).join("");
  const area = n ? `${line}L${xMid(n - 1)},${PAD.top + plotH}L${xMid(0)},${PAD.top + plotH}Z` : "";
  const cur = active != null ? data[active] : null;

  return (
    <div ref={ref} className="relative w-full" data-testid={testId}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={label}
        tabIndex={0}
        className="block rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActive(null)}
        onFocus={() => setActive((a) => a ?? n - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? n) - 1));
          if (e.key === "ArrowRight") setActive((a) => Math.min(n - 1, (a ?? -1) + 1));
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={yOf(t)} y2={yOf(t)} stroke={GRID} strokeWidth={1} />
            <text x={PAD.left - 8} y={yOf(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={AXIS_TEXT} className="tabular-nums">
              {formatTick(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          i % labelEvery === (n - 1) % labelEvery ? (
            <text
              key={d.day}
              x={xMid(i) + 24 > width ? width - 2 : xMid(i)}
              y={height - 8}
              textAnchor={xMid(i) + 24 > width ? "end" : "middle"}
              fontSize={11}
              fill={AXIS_TEXT}
            >
              {shortDay(d.day)}
            </text>
          ) : null,
        )}
        {kind === "bar"
          ? data.map((d, i) => (
              <path
                key={d.day}
                d={columnPath(xMid(i) - barW / 2, yOf(d.value), barW, PAD.top + plotH - yOf(d.value))}
                fill={BRAND}
                opacity={active == null || active === i ? 1 : 0.45}
              />
            ))
          : (
            <>
              <path d={area} fill={BRAND} opacity={0.1} />
              <path d={line} fill="none" stroke={BRAND} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            </>
          )}
        {cur ? (
          <>
            {kind === "area" ? (
              <>
                <line x1={xMid(active)} x2={xMid(active)} y1={PAD.top} y2={PAD.top + plotH} stroke="#94A3B8" strokeWidth={1} />
                <circle cx={xMid(active)} cy={yOf(cur.value)} r={5} fill={BRAND} stroke="#fff" strokeWidth={2} />
              </>
            ) : null}
          </>
        ) : null}
      </svg>
      {cur ? <ChartTooltip x={xMid(active)} y={yOf(cur.value)} width={width} value={formatValue(cur.value)} label={longDay(cur.day)} /> : null}
    </div>
  );
}
