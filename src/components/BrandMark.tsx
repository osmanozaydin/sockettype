type BrandMarkProps = {
  className?: string;
  size?: "sm" | "md" | "lg";
};

/**
 * Orijinal kırpılmış wordmark (iconpack/logo).
 * Yükseklik CSS px; kaynak @2x PNG.
 */
const sizeMap = {
  sm: { h: 42, src: "/brand/sockettype-logo-h96.png", w: 127 },
  md: { h: 56, src: "/brand/sockettype-logo-h96.png", w: 170 },
  lg: { h: 68, src: "/brand/sockettype-logo-h96.png", w: 206 },
} as const;

export function BrandMark({ className = "", size = "md" }: BrandMarkProps) {
  const dims = sizeMap[size];

  return (
    <a
      href="/"
      className={`inline-flex shrink-0 items-center ${className}`}
      aria-label="SocketType"
    >
      {/* next/image yerine native img: logo kalitesi bozulmasın */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={dims.src}
        alt="SocketType"
        width={dims.w}
        height={dims.h}
        className="block h-auto max-w-none select-none"
        style={{ height: dims.h, width: "auto" }}
        draggable={false}
      />
    </a>
  );
}
