import L from "leaflet";
import "leaflet/dist/leaflet.css";

// leaflet-rotate global `L` bekler; bundler'da window'a bağla.
if (typeof window !== "undefined") {
  (window as unknown as { L: typeof L }).L = L;
}

export default L;
