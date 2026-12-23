import QRCode from "qrcode";
import { useMemo } from "react";

/**
 * A real, scannable QR code for `value`, drawn as SVG rects in `currentColor`
 * (no innerHTML). Includes a 1-module quiet zone around the code.
 */
export function QrCode({ value, margin = 1, className, label, ...props }) {
  const matrix = useMemo(() => {
    if (!value) return null;
    try {
      const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
      return { size: modules.size, data: modules.data };
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) return null;
  const { size, data } = matrix;
  const total = size + margin * 2;
  // One path with a unit square per dark module keeps the DOM small.
  let d = "";
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (data[row * size + col]) d += `M${col + margin} ${row + margin}h1v1h-1z`;
    }
  }
  return (
    <svg
      viewBox={`0 0 ${total} ${total}`}
      className={className}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      {...props}
    >
      <path d={d} fill="currentColor" />
    </svg>
  );
}
