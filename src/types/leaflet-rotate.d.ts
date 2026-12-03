import "leaflet";

declare module "leaflet" {
  interface MapOptions {
    rotate?: boolean;
    bearing?: number;
    rotateControl?: boolean | { position?: ControlPosition; closeOnZeroBearing?: boolean };
    shiftKeyRotate?: boolean;
    touchRotate?: boolean;
    touchGestures?: boolean;
    compassBearing?: boolean;
  }

  interface Map {
    setBearing(theta: number): this;
    getBearing(): number;
    _rotate?: boolean;
  }

  interface MarkerOptions {
    rotation?: number;
    rotateWithView?: boolean;
    scale?: number;
  }

  namespace control {
    function rotate(options?: {
      position?: ControlPosition;
      closeOnZeroBearing?: boolean;
    }): Control;
  }
}

declare module "leaflet-rotate";
