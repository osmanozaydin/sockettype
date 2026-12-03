export type VehicleCatalogItem = {
  id: string;
  brand: string;
  model: string;
  variant: string;
  wltpKm: number;
  batteryKwh?: number;
};

/**
 * Türkiye'de satılan / yaygın elektrikli araçlar.
 * WLTP değerleri üretici kombineli menzil verilerine dayanır (yaklaşık).
 */
const RAW: Array<Omit<VehicleCatalogItem, "id">> = [
  // Togg
  { brand: "Togg", model: "T10X", variant: "V1 RWD", wltpKm: 523, batteryKwh: 88.5 },
  { brand: "Togg", model: "T10X", variant: "V2 RWD", wltpKm: 523, batteryKwh: 88.5 },
  { brand: "Togg", model: "T10X", variant: "V2 AWD", wltpKm: 473, batteryKwh: 88.5 },
  { brand: "Togg", model: "T10F", variant: "V1 RWD", wltpKm: 600, batteryKwh: 88.5 },
  { brand: "Togg", model: "T10F", variant: "V2 AWD", wltpKm: 550, batteryKwh: 88.5 },

  // Tesla
  { brand: "Tesla", model: "Model 3", variant: "RWD", wltpKm: 513, batteryKwh: 60 },
  { brand: "Tesla", model: "Model 3", variant: "Long Range AWD", wltpKm: 629, batteryKwh: 75 },
  { brand: "Tesla", model: "Model 3", variant: "Performance", wltpKm: 528, batteryKwh: 75 },
  { brand: "Tesla", model: "Model Y", variant: "RWD", wltpKm: 430, batteryKwh: 60 },
  { brand: "Tesla", model: "Model Y", variant: "Long Range AWD", wltpKm: 533, batteryKwh: 75 },
  { brand: "Tesla", model: "Model Y", variant: "Performance", wltpKm: 514, batteryKwh: 75 },
  { brand: "Tesla", model: "Model S", variant: "Long Range", wltpKm: 634, batteryKwh: 100 },
  { brand: "Tesla", model: "Model S", variant: "Plaid", wltpKm: 600, batteryKwh: 100 },
  { brand: "Tesla", model: "Model X", variant: "Long Range", wltpKm: 576, batteryKwh: 100 },
  { brand: "Tesla", model: "Model X", variant: "Plaid", wltpKm: 543, batteryKwh: 100 },

  // BYD
  { brand: "BYD", model: "Atto 3", variant: "Comfort", wltpKm: 420, batteryKwh: 60.5 },
  { brand: "BYD", model: "Atto 3", variant: "Design", wltpKm: 420, batteryKwh: 60.5 },
  { brand: "BYD", model: "Dolphin", variant: "Comfort", wltpKm: 427, batteryKwh: 60.5 },
  { brand: "BYD", model: "Seal", variant: "Design RWD", wltpKm: 570, batteryKwh: 82.5 },
  { brand: "BYD", model: "Seal", variant: "Excellence AWD", wltpKm: 520, batteryKwh: 82.5 },
  { brand: "BYD", model: "Seal U", variant: "Comfort", wltpKm: 500, batteryKwh: 71.8 },
  { brand: "BYD", model: "Seal U", variant: "Design", wltpKm: 500, batteryKwh: 87 },
  { brand: "BYD", model: "Sealion 7", variant: "Comfort", wltpKm: 502, batteryKwh: 82.5 },
  { brand: "BYD", model: "Sealion 7", variant: "Excellence AWD", wltpKm: 456, batteryKwh: 91.3 },
  { brand: "BYD", model: "Han", variant: "AWD", wltpKm: 521, batteryKwh: 85.4 },
  { brand: "BYD", model: "Tang", variant: "AWD", wltpKm: 400, batteryKwh: 86.4 },

  // MG
  { brand: "MG", model: "MG4", variant: "Standard", wltpKm: 350, batteryKwh: 51 },
  { brand: "MG", model: "MG4", variant: "Comfort", wltpKm: 450, batteryKwh: 64 },
  { brand: "MG", model: "MG4", variant: "Luxury", wltpKm: 435, batteryKwh: 64 },
  { brand: "MG", model: "MG4", variant: "XPower", wltpKm: 385, batteryKwh: 64 },
  { brand: "MG", model: "ZS EV", variant: "Standard", wltpKm: 320, batteryKwh: 49 },
  { brand: "MG", model: "ZS EV", variant: "Long Range", wltpKm: 440, batteryKwh: 72 },
  { brand: "MG", model: "Marvel R", variant: "Luxury", wltpKm: 402, batteryKwh: 70 },
  { brand: "MG", model: "Cyberster", variant: "GT Twin Motor", wltpKm: 443, batteryKwh: 77 },

  // Hyundai
  { brand: "Hyundai", model: "Ioniq 5", variant: "58 kWh RWD", wltpKm: 384, batteryKwh: 58 },
  { brand: "Hyundai", model: "Ioniq 5", variant: "84 kWh RWD", wltpKm: 507, batteryKwh: 84 },
  { brand: "Hyundai", model: "Ioniq 5", variant: "84 kWh AWD", wltpKm: 454, batteryKwh: 84 },
  { brand: "Hyundai", model: "Ioniq 6", variant: "77 kWh RWD", wltpKm: 614, batteryKwh: 77.4 },
  { brand: "Hyundai", model: "Ioniq 6", variant: "77 kWh AWD", wltpKm: 519, batteryKwh: 77.4 },
  { brand: "Hyundai", model: "Kona Electric", variant: "48 kWh", wltpKm: 305, batteryKwh: 48.6 },
  { brand: "Hyundai", model: "Kona Electric", variant: "65 kWh", wltpKm: 454, batteryKwh: 65.4 },

  // Kia
  { brand: "Kia", model: "EV6", variant: "RWD", wltpKm: 528, batteryKwh: 77.4 },
  { brand: "Kia", model: "EV6", variant: "AWD", wltpKm: 484, batteryKwh: 77.4 },
  { brand: "Kia", model: "EV6", variant: "GT", wltpKm: 424, batteryKwh: 77.4 },
  { brand: "Kia", model: "EV9", variant: "RWD", wltpKm: 541, batteryKwh: 99.8 },
  { brand: "Kia", model: "EV9", variant: "AWD", wltpKm: 505, batteryKwh: 99.8 },
  { brand: "Kia", model: "Niro EV", variant: "Standard", wltpKm: 460, batteryKwh: 64.8 },
  { brand: "Kia", model: "EV3", variant: "Standard Range", wltpKm: 410, batteryKwh: 58.3 },
  { brand: "Kia", model: "EV3", variant: "Long Range", wltpKm: 605, batteryKwh: 81.4 },

  // Renault
  { brand: "Renault", model: "Megane E-Tech", variant: "EV40", wltpKm: 300, batteryKwh: 40 },
  { brand: "Renault", model: "Megane E-Tech", variant: "EV60", wltpKm: 450, batteryKwh: 60 },
  { brand: "Renault", model: "Scenic E-Tech", variant: "EV60", wltpKm: 420, batteryKwh: 60 },
  { brand: "Renault", model: "Scenic E-Tech", variant: "EV87", wltpKm: 610, batteryKwh: 87 },
  { brand: "Renault", model: "Zoe", variant: "R135", wltpKm: 395, batteryKwh: 52 },
  { brand: "Renault", model: "5 E-Tech", variant: "40 kWh", wltpKm: 300, batteryKwh: 40 },
  { brand: "Renault", model: "5 E-Tech", variant: "52 kWh", wltpKm: 410, batteryKwh: 52 },

  // Dacia
  { brand: "Dacia", model: "Spring", variant: "Electric 45", wltpKm: 220, batteryKwh: 26.8 },
  { brand: "Dacia", model: "Spring", variant: "Electric 65", wltpKm: 220, batteryKwh: 26.8 },

  // Volkswagen
  { brand: "Volkswagen", model: "ID.3", variant: "Pure", wltpKm: 388, batteryKwh: 52 },
  { brand: "Volkswagen", model: "ID.3", variant: "Pro", wltpKm: 429, batteryKwh: 58 },
  { brand: "Volkswagen", model: "ID.3", variant: "Pro S", wltpKm: 559, batteryKwh: 77 },
  { brand: "Volkswagen", model: "ID.4", variant: "Pure", wltpKm: 361, batteryKwh: 52 },
  { brand: "Volkswagen", model: "ID.4", variant: "Pro", wltpKm: 531, batteryKwh: 77 },
  { brand: "Volkswagen", model: "ID.4", variant: "GTX", wltpKm: 500, batteryKwh: 77 },
  { brand: "Volkswagen", model: "ID.7", variant: "Pro", wltpKm: 615, batteryKwh: 77 },
  { brand: "Volkswagen", model: "ID.7", variant: "Pro S", wltpKm: 709, batteryKwh: 86 },
  { brand: "Volkswagen", model: "ID.Buzz", variant: "Pro", wltpKm: 423, batteryKwh: 77 },

  // Skoda / Cupra / Seat
  { brand: "Skoda", model: "Enyaq", variant: "60", wltpKm: 400, batteryKwh: 62 },
  { brand: "Skoda", model: "Enyaq", variant: "85", wltpKm: 565, batteryKwh: 82 },
  { brand: "Skoda", model: "Enyaq", variant: "85x", wltpKm: 530, batteryKwh: 82 },
  { brand: "Skoda", model: "Enyaq Coupé", variant: "85", wltpKm: 570, batteryKwh: 82 },
  { brand: "Cupra", model: "Born", variant: "58 kWh", wltpKm: 425, batteryKwh: 58 },
  { brand: "Cupra", model: "Born", variant: "77 kWh", wltpKm: 548, batteryKwh: 77 },
  { brand: "Cupra", model: "Tavascan", variant: "Endurance", wltpKm: 550, batteryKwh: 77 },
  { brand: "Cupra", model: "Tavascan", variant: "VZx", wltpKm: 520, batteryKwh: 77 },

  // Peugeot / Citroen / Opel / Fiat / DS
  { brand: "Peugeot", model: "e-208", variant: "51 kWh", wltpKm: 400, batteryKwh: 51 },
  { brand: "Peugeot", model: "e-2008", variant: "54 kWh", wltpKm: 406, batteryKwh: 54 },
  { brand: "Peugeot", model: "e-3008", variant: "Long Range", wltpKm: 700, batteryKwh: 98 },
  { brand: "Peugeot", model: "e-5008", variant: "Long Range", wltpKm: 660, batteryKwh: 98 },
  { brand: "Citroen", model: "ë-C3", variant: "Standard", wltpKm: 320, batteryKwh: 44 },
  { brand: "Citroen", model: "ë-C4", variant: "Standard", wltpKm: 360, batteryKwh: 50 },
  { brand: "Opel", model: "Corsa Electric", variant: "51 kWh", wltpKm: 405, batteryKwh: 51 },
  { brand: "Opel", model: "Mokka Electric", variant: "54 kWh", wltpKm: 406, batteryKwh: 54 },
  { brand: "Opel", model: "Astra Electric", variant: "54 kWh", wltpKm: 418, batteryKwh: 54 },
  { brand: "Fiat", model: "500e", variant: "42 kWh", wltpKm: 320, batteryKwh: 42 },
  { brand: "Fiat", model: "600e", variant: "54 kWh", wltpKm: 400, batteryKwh: 54 },
  { brand: "DS", model: "3 E-Tense", variant: "54 kWh", wltpKm: 395, batteryKwh: 54 },
  { brand: "Jeep", model: "Avenger Electric", variant: "54 kWh", wltpKm: 400, batteryKwh: 54 },
  { brand: "Alfa Romeo", model: "Junior Elettrica", variant: "54 kWh", wltpKm: 400, batteryKwh: 54 },

  // BMW
  { brand: "BMW", model: "iX1", variant: "eDrive20", wltpKm: 440, batteryKwh: 64.8 },
  { brand: "BMW", model: "iX1", variant: "xDrive30", wltpKm: 417, batteryKwh: 64.8 },
  { brand: "BMW", model: "iX2", variant: "xDrive30", wltpKm: 417, batteryKwh: 64.8 },
  { brand: "BMW", model: "i4", variant: "eDrive35", wltpKm: 483, batteryKwh: 70.2 },
  { brand: "BMW", model: "i4", variant: "eDrive40", wltpKm: 590, batteryKwh: 83.9 },
  { brand: "BMW", model: "i4", variant: "M50", wltpKm: 520, batteryKwh: 83.9 },
  { brand: "BMW", model: "i5", variant: "eDrive40", wltpKm: 582, batteryKwh: 81.2 },
  { brand: "BMW", model: "i5", variant: "M60 xDrive", wltpKm: 516, batteryKwh: 81.2 },
  { brand: "BMW", model: "iX3", variant: "Impressive", wltpKm: 461, batteryKwh: 80 },
  { brand: "BMW", model: "iX", variant: "xDrive40", wltpKm: 425, batteryKwh: 76.6 },
  { brand: "BMW", model: "iX", variant: "xDrive50", wltpKm: 630, batteryKwh: 111.5 },
  { brand: "BMW", model: "i7", variant: "xDrive60", wltpKm: 625, batteryKwh: 101.7 },

  // Mercedes
  { brand: "Mercedes-Benz", model: "EQA", variant: "250+", wltpKm: 560, batteryKwh: 70.5 },
  { brand: "Mercedes-Benz", model: "EQB", variant: "250+", wltpKm: 534, batteryKwh: 70.5 },
  { brand: "Mercedes-Benz", model: "EQE", variant: "350+", wltpKm: 648, batteryKwh: 90.6 },
  { brand: "Mercedes-Benz", model: "EQE SUV", variant: "350+", wltpKm: 590, batteryKwh: 90.6 },
  { brand: "Mercedes-Benz", model: "EQS", variant: "450+", wltpKm: 723, batteryKwh: 107.8 },
  { brand: "Mercedes-Benz", model: "EQS SUV", variant: "450+", wltpKm: 660, batteryKwh: 107.8 },
  { brand: "Mercedes-Benz", model: "EQV", variant: "300", wltpKm: 363, batteryKwh: 90 },

  // Audi
  { brand: "Audi", model: "Q4 e-tron", variant: "45", wltpKm: 562, batteryKwh: 82 },
  { brand: "Audi", model: "Q4 e-tron", variant: "55 quattro", wltpKm: 531, batteryKwh: 82 },
  { brand: "Audi", model: "Q6 e-tron", variant: "quattro", wltpKm: 625, batteryKwh: 100 },
  { brand: "Audi", model: "Q8 e-tron", variant: "55 quattro", wltpKm: 582, batteryKwh: 106 },
  { brand: "Audi", model: "e-tron GT", variant: "quattro", wltpKm: 488, batteryKwh: 93.4 },
  { brand: "Audi", model: "RS e-tron GT", variant: "Performance", wltpKm: 472, batteryKwh: 93.4 },

  // Volvo / Polestar / Mini
  { brand: "Volvo", model: "EX30", variant: "Single Motor", wltpKm: 344, batteryKwh: 51 },
  { brand: "Volvo", model: "EX30", variant: "Single Motor Extended", wltpKm: 480, batteryKwh: 69 },
  { brand: "Volvo", model: "EX30", variant: "Twin Motor Performance", wltpKm: 460, batteryKwh: 69 },
  { brand: "Volvo", model: "EX40", variant: "Single Motor", wltpKm: 500, batteryKwh: 82 },
  { brand: "Volvo", model: "EX40", variant: "Twin Motor", wltpKm: 500, batteryKwh: 82 },
  { brand: "Volvo", model: "EC40", variant: "Single Motor", wltpKm: 500, batteryKwh: 82 },
  { brand: "Volvo", model: "EX90", variant: "Twin Motor", wltpKm: 614, batteryKwh: 111 },
  { brand: "Polestar", model: "2", variant: "Long Range Single Motor", wltpKm: 655, batteryKwh: 82 },
  { brand: "Polestar", model: "2", variant: "Long Range Dual Motor", wltpKm: 592, batteryKwh: 82 },
  { brand: "Polestar", model: "4", variant: "Long Range Single Motor", wltpKm: 620, batteryKwh: 100 },
  { brand: "Mini", model: "Cooper SE", variant: "E", wltpKm: 402, batteryKwh: 54.2 },
  { brand: "Mini", model: "Countryman SE", variant: "ALL4", wltpKm: 433, batteryKwh: 66.5 },
  { brand: "Smart", model: "#1", variant: "Pro+", wltpKm: 440, batteryKwh: 66 },
  { brand: "Smart", model: "#1", variant: "Brabus", wltpKm: 400, batteryKwh: 66 },
  { brand: "Smart", model: "#3", variant: "Pro+", wltpKm: 455, batteryKwh: 66 },

  // Porsche / Ford / Nissan / Toyota / Honda / Subaru
  { brand: "Porsche", model: "Taycan", variant: "RWD", wltpKm: 590, batteryKwh: 89 },
  { brand: "Porsche", model: "Taycan", variant: "4S", wltpKm: 540, batteryKwh: 89 },
  { brand: "Porsche", model: "Macan Electric", variant: "RWD", wltpKm: 641, batteryKwh: 100 },
  { brand: "Porsche", model: "Macan Electric", variant: "4", wltpKm: 613, batteryKwh: 100 },
  { brand: "Ford", model: "Mustang Mach-E", variant: "RWD Extended", wltpKm: 600, batteryKwh: 91 },
  { brand: "Ford", model: "Mustang Mach-E", variant: "AWD Extended", wltpKm: 550, batteryKwh: 91 },
  { brand: "Ford", model: "Explorer EV", variant: "Extended Range", wltpKm: 602, batteryKwh: 82 },
  { brand: "Nissan", model: "Leaf", variant: "62 kWh", wltpKm: 385, batteryKwh: 62 },
  { brand: "Nissan", model: "Ariya", variant: "87 kWh", wltpKm: 533, batteryKwh: 87 },
  { brand: "Toyota", model: "bZ4X", variant: "FWD", wltpKm: 500, batteryKwh: 71.4 },
  { brand: "Toyota", model: "bZ4X", variant: "AWD", wltpKm: 460, batteryKwh: 71.4 },
  { brand: "Honda", model: "e:Ny1", variant: "Advance", wltpKm: 412, batteryKwh: 68.8 },
  { brand: "Subaru", model: "Solterra", variant: "AWD", wltpKm: 416, batteryKwh: 71.4 },

  // Çin / diğer TR pazarı
  { brand: "XPENG", model: "G6", variant: "RWD Standard", wltpKm: 435, batteryKwh: 66 },
  { brand: "XPENG", model: "G6", variant: "RWD Long Range", wltpKm: 570, batteryKwh: 87.5 },
  { brand: "XPENG", model: "G9", variant: "RWD Long Range", wltpKm: 570, batteryKwh: 98 },
  { brand: "Zeekr", model: "001", variant: "Long Range RWD", wltpKm: 620, batteryKwh: 100 },
  { brand: "Zeekr", model: "X", variant: "Long Range RWD", wltpKm: 470, batteryKwh: 66 },
  { brand: "Zeekr", model: "7X", variant: "Long Range RWD", wltpKm: 615, batteryKwh: 100 },
  { brand: "Leapmotor", model: "T03", variant: "Standard", wltpKm: 265, batteryKwh: 37.3 },
  { brand: "Leapmotor", model: "C10", variant: "Long Range", wltpKm: 420, batteryKwh: 69.9 },
  { brand: "Skywell", model: "ET5", variant: "Luxury", wltpKm: 400, batteryKwh: 72 },
  { brand: "Seres", model: "3", variant: "Standard", wltpKm: 330, batteryKwh: 52 },
  { brand: "Hongqi", model: "E-HS9", variant: "Flagship", wltpKm: 465, batteryKwh: 99 },
  { brand: "Lotus", model: "Eletre", variant: "RWD", wltpKm: 600, batteryKwh: 112 },
  { brand: "Lotus", model: "Eletre", variant: "R+", wltpKm: 550, batteryKwh: 112 },
  { brand: "Omoda", model: "E5", variant: "Luxury", wltpKm: 430, batteryKwh: 61 },
  { brand: "Maxus", model: "MIFA 9", variant: "Luxury", wltpKm: 440, batteryKwh: 90 },
];

function slugify(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const VEHICLE_CATALOG: VehicleCatalogItem[] = RAW.map((item) => ({
  ...item,
  id: slugify(`${item.brand}-${item.model}-${item.variant}`),
}));

export function getCatalogBrands() {
  return Array.from(new Set(VEHICLE_CATALOG.map((v) => v.brand))).sort((a, b) =>
    a.localeCompare(b, "tr"),
  );
}

export function getCatalogModels(brand: string) {
  return Array.from(
    new Set(
      VEHICLE_CATALOG.filter((v) => v.brand === brand).map((v) => v.model),
    ),
  ).sort((a, b) => a.localeCompare(b, "tr"));
}

export function getCatalogVariants(brand: string, model: string) {
  return VEHICLE_CATALOG.filter((v) => v.brand === brand && v.model === model).sort(
    (a, b) => a.variant.localeCompare(b.variant, "tr"),
  );
}

export function findCatalogItem(id: string) {
  return VEHICLE_CATALOG.find((v) => v.id === id) ?? null;
}
