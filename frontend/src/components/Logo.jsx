const LOGO_SRC = "/media/cuspyd-logo-source.jpg";

const LOGO_IMG_WIDTH = 1280;

const LOGO_IMG_HEIGHT = 720;

const LOGO_CROP = {
  x: 257,
  y: 259,
  w: 709,
  h: 139,
};

const LOGO_FILLS = {
  color:
    "linear-gradient(90deg, #68B0C8 0%, #4A82B8 9%, #20387A 18.5%, #273A7F 19.5%, #273A7F 100%)",
  white: "linear-gradient(90deg, #A9DDF0 0%, #FFFFFF 19%, #FFFFFF 100%)",
};

// Renders the wordmark by masking a gradient fill with the cropped logo image.
export function Logo({ height = 26, variant = "color", className }) {
  const scale = height / LOGO_CROP.h;
  const maskStyle = {
    WebkitMaskImage: `url("${LOGO_SRC}")`,
    maskImage: `url("${LOGO_SRC}")`,
    maskMode: "luminance",
    WebkitMaskSize: `${LOGO_IMG_WIDTH * scale}px ${LOGO_IMG_HEIGHT * scale}px`,
    maskSize: `${LOGO_IMG_WIDTH * scale}px ${LOGO_IMG_HEIGHT * scale}px`,
    WebkitMaskPosition: `${-LOGO_CROP.x * scale}px ${-LOGO_CROP.y * scale}px`,
    maskPosition: `${-LOGO_CROP.x * scale}px ${-LOGO_CROP.y * scale}px`,
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    background: LOGO_FILLS[variant],
  };
  return (
    <span
      role="img"
      aria-label="Cuspyd"
      data-testid={`cuspyd-logo-${variant}`}
      className={className}
      style={{
        display: "inline-block",
        width: LOGO_CROP.w * scale,
        height,
        ...maskStyle,
      }}
    />
  );
}
