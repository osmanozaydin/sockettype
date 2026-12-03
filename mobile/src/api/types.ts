export type StationSocketSummary = {
  id: number;
};

export type StationSummary = {
  id: number;
  lat: number;
  lng: number;
  green: string;
  brand: string;
  title: string;
  sockets: StationSocketSummary[];
  available: boolean;
};

export type StationDetail = {
  id: number;
  title: string;
  address: string;
  lat: number;
  lng: number;
  phone: string | null;
  reportUrl: string | null;
  reservationUrl: string | null;
  operatortitle: string;
  serviceType: string;
  green: string;
  brand: string;
  smart: string;
  sockets: Array<{
    id: number;
    type: string;
    subType: string;
    socketNumber: string;
    price: number;
    power: number;
    availability: Array<{ status: string }>;
  }>;
  paymentTypes: Array<{ name: string }>;
};

export type AuthUser = {
  id: string;
  email: string;
  name: string;
};

export type StationsResponse = {
  count: number;
  total: number;
  brands: string[];
  stations: StationSummary[];
  source: string;
  fetchedAt: number;
};
