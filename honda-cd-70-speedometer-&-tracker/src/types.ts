export type UnitSystem = 'kmh' | 'mph';
export type NavTab = 'cockpit' | 'trips' | 'fuel' | 'service';
export type ThemeMode = 'dark' | 'light';
export type RideMode = 'idle' | 'gps' | 'simulated';

export interface RoutePoint {
  lat: number;
  lng: number;
  speedKmh: number;
  altitude: number | null;
  heading: number | null;
  timestamp: number;
}

export interface TripRecord {
  id: string;
  title: string;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  movingSec: number;
  distanceKm: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  estFuelLiters: number;
  simulated: boolean;
  points: RoutePoint[];
  startOdometerKm: number;
  endOdometerKm: number;
}

export interface FuelEntry {
  id: string;
  date: number;
  odometerKm: number;
  liters: number;
  pricePerLiter: number;
  totalCost: number;
  fullTank: boolean;
  station: string;
  computedKmPerL?: number | null;
  distanceSincePrev?: number | null;
}

export interface ServiceItem {
  id: string;
  name: string;
  intervalKm: number;
  lastDoneOdometerKm: number;
  lastDoneDate: number | null;
  notes: string;
}

export interface ServiceLogEntry {
  id: string;
  serviceId: string;
  serviceName: string;
  date: number;
  odometerKm: number;
  cost: number;
  notes: string;
}

export interface BikeSettings {
  bikeLabel: string;
  odometerKm: number;
  tripAKm: number;
  tripBKm: number;
  tankCapacityLiters: number;
  reserveLiters: number;
  estimatedFuelInTankLiters: number;
  targetEfficiencyKmPerL: number;
  speedAlertKmh: number;
  speedAlertEnabled: boolean;
  soundAlertEnabled: boolean;
  unit: UnitSystem;
  theme: ThemeMode;
  currency: string;
  defaultFuelPrice: number;
}

export interface AppData {
  settings: BikeSettings;
  trips: TripRecord[];
  fuelEntries: FuelEntry[];
  serviceItems: ServiceItem[];
  serviceLogs: ServiceLogEntry[];
}
