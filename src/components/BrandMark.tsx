type BrandMarkProps = {
  className?: string;
  size?: "sm" | "md" | "lg";
  /** Sadece ikon (wordmark olmadan) */
  markOnly?: boolean;
};

const sizeMap = {
  sm: { mark: 24, text: "text-[15px]" },
  md: { mark: 28, text: "text-[17px]" },
  lg: { mark: 40, text: "text-[22px]" },
} as const;

/**
 * Logo: grafit kare işaret + Geist yazı.
 * Link değildir; gerekiyorsa çağıran taraf <Link> ile sarar.
 */
export function BrandMark({
  className = "",
  size = "md",
  markOnly = false,
}: BrandMarkProps) {
  const dims = sizeMap[size];

  return (
    <span
      className={`inline-flex shrink-0 select-none items-center gap-2 ${className}`}
      aria-label="SocketType"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/sockettype-mark-relay.png"
        alt=""
        width={dims.mark}
        height={dims.mark}
        className="block"
        style={{ width: dims.mark, height: dims.mark }}
        draggable={false}
      />
      {!markOnly && (
        <span
          className={`font-display leading-none tracking-[-0.03em] text-[var(--ink)] ${dims.text}`}
        >
          SocketType
        </span>
      )}
    </span>
  );
}
