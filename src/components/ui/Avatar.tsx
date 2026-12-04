type Props = {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
};

const GRADS = ["#2f6fe0", "#12925c", "#6a4fe0", "#cc3f6c", "#b7770f", "#50565f"];

function pick(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return GRADS[h % GRADS.length];
}

export function Avatar({ name, src, size = 40, className = "" }: Props) {
  const initial = name.trim().charAt(0).toLocaleUpperCase("tr-TR") || "?";
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full font-medium text-white ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.4, background: pick(name) }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        initial
      )}
    </span>
  );
}
