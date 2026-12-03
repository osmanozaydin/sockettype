type BrandMarkProps = {
  className?: string;
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  tagline?: string;
};

const sizeClass = {
  sm: "text-lg",
  md: "text-xl lg:text-2xl",
  lg: "text-2xl",
} as const;

export function BrandMark({
  className = "",
  size = "md",
  showTagline = false,
  tagline = "Türkiye şarj istasyonları",
}: BrandMarkProps) {
  return (
    <div className={`min-w-0 ${className}`}>
      <p
        className={`font-[family-name:var(--font-display)] font-bold leading-none tracking-tight text-[var(--ink)] ${sizeClass[size]}`}
      >
        Socket<span className="text-[var(--accent)]">Type</span>
      </p>
      {showTagline && (
        <p className="mt-0.5 hidden text-xs text-[var(--muted)] xl:block">
          {tagline}
        </p>
      )}
    </div>
  );
}
