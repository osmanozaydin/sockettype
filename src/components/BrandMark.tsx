type BrandMarkProps = {
  className?: string;
  size?: "sm" | "md" | "lg";
  /** Sadece ikon (wordmark olmadan) */
  markOnly?: boolean;
};

const sizeMap = {
  sm: { mark: 28, text: "text-[17px]" },
  md: { mark: 34, text: "text-[20px]" },
  lg: { mark: 44, text: "text-[26px]" },
} as const;

/**
 * Koyu zemin logosu: renkli pin işareti + yazı.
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
        src="/brand/sockettype-mark-dark.png"
        alt=""
        width={dims.mark}
        height={dims.mark}
        className="block"
        style={{ width: dims.mark, height: dims.mark }}
        draggable={false}
      />
      {!markOnly && (
        <span
          className={`font-display font-bold leading-none tracking-[-0.04em] text-[var(--ink)] ${dims.text}`}
        >
          Socket<span className="text-grad">Type</span>
        </span>
      )}
    </span>
  );
}
