import { AppData, BikeSettings, ServiceItem } from '../types';

const STORAGE_KEY = 'honda_cd70_tracker_v1';

export const DEFAULT_SETTINGS: BikeSettings = {
  bikeLabel: 'Honda CD 70',
  odometerKm: 0,
  tripAKm: 0,
  tripBKm: 0,
  tankCapacityLiters: 8.5,
  reserveLiters: 1.0,
  estimatedFuelInTankLiters: 6.2,
  targetEfficiencyKmPerL: 60,
  speedAlertKmh: 75,
  speedAlertEnabled: true,
  soundAlertEnabled: false,
  unit: 'kmh',
  theme: 'dark',
  currency: 'Rs',
  defaultFuelPrice: 260,
};

export function createDefaultServiceItems(baseOdometerKm = 0): ServiceItem[] {
  return [
    {
      id: 'srv-oil',
      name: 'Engine oil change',
      intervalKm: 1000,
      lastDoneOdometerKm: baseOdometerKm,
      lastDoneDate: null,
      notes: 'Recommended 0.7L SAE 20W-50 4T motorcycle oil.',
    },
    {
      id: 'srv-chain',
      name: 'Chain lube and tension',
      intervalKm: 500,
      lastDoneOdometerKm: baseOdometerKm,
      lastDoneDate: null,
      notes: 'Check 15-25mm slack and lubricate rollers.',
    },
    {
      id: 'srv-tune',
      name: 'Tuning and air filter',
      intervalKm: 2500,
      lastDoneOdometerKm: baseOdometerKm,
      lastDoneDate: null,
      notes: 'Clean foam filter, check carburetor idle and tappet clearance.',
    },
    {
      id: 'srv-tires',
      name: 'Tire pressure and tread',
      intervalKm: 1500,
      lastDoneOdometerKm: baseOdometerKm,
      lastDoneDate: null,
      notes: 'Front 25 PSI, rear 28-32 PSI depending on pillion load.',
    },
    {
      id: 'srv-plug',
      name: 'Spark plug service',
      intervalKm: 4000,
      lastDoneOdometerKm: baseOdometerKm,
      lastDoneDate: null,
      notes: 'Inspect gap (0.6-0.7mm) and electrode color.',
    },
    {
      id: 'srv-brakes',
      name: 'Brake shoes and cables',
      intervalKm: 5000,
      lastDoneOdometerKm: baseOdometerKm,
      lastDoneDate: null,
      notes: 'Inspect front/rear drum wear indicators and lube clutch/throttle cables.',
    },
  ];
}

export function getInitialData(): AppData {
  return {
    settings: { ...DEFAULT_SETTINGS },
    trips: [],
    fuelEntries: [],
    serviceItems: createDefaultServiceItems(0),
    serviceLogs: [],
  };
}

export function loadAppData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getInitialData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
      trips: Array.isArray(parsed.trips) ? parsed.trips : [],
      fuelEntries: Array.isArray(parsed.fuelEntries) ? parsed.fuelEntries : [],
      serviceItems:
        Array.isArray(parsed.serviceItems) && parsed.serviceItems.length > 0
          ? parsed.serviceItems
          : createDefaultServiceItems(parsed.settings?.odometerKm ?? 0),
      serviceLogs: Array.isArray(parsed.serviceLogs) ? parsed.serviceLogs : [],
    };
  } catch {
    return getInitialData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Handle storage quota gracefully
  }
}
