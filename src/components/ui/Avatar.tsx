type Props = {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
};

const GRADS = [
  "linear-gradient(140deg,#ff5c93,#ff9f5a)",
  "linear-gradient(140deg,#3d8bff,#1fd8b0)",
  "linear-gradient(140deg,#8b7bff,#3d8bff)",
  "linear-gradient(140deg,#1fd8b0,#b6ff6a)",
  "linear-gradient(140deg,#ffb547,#ff5c93)",
];

function pick(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return GRADS[h % GRADS.length];
}

export function Avatar({ name, src, size = 40, className = "" }: Props) {
  const initial = name.trim().charAt(0).toLocaleUpperCase("tr-TR") || "?";
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full font-bold text-[#0b0610] ${className}`}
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
