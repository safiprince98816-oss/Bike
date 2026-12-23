import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Fuel,
  Gauge,
  History,
  Maximize2,
  Minimize2,
  Moon,
  Play,
  SlidersHorizontal,
  Square,
  Sun,
  Wrench,
  Compass,
  FlipHorizontal2,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import {
  AppData,
  BikeSettings,
  FuelEntry,
  NavTab,
  RideMode,
  RoutePoint,
  ServiceItem,
  TripRecord,
} from './types';
import {
  bearingDegrees,
  cardinalDirection,
  computeFuelMetrics,
  convertDistance,
  convertSpeed,
  distanceUnitLabel,
  formatDuration,
  haversineDistanceKm,
  playSpeedAlertBeep,
  speedUnitLabel,
} from './utils/geo';
import { loadAppData, saveAppData } from './utils/storage';
import { SpeedometerDial } from './components/SpeedometerDial';
import { RouteTrace } from './components/RouteTrace';
import { SpeedChart } from './components/SpeedChart';
import { TripsView } from './components/TripsView';
import { FuelView } from './components/FuelView';
import { ServiceView } from './components/ServiceView';
import { SettingsModal } from './components/SettingsModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useOnlineStatus } from './hooks/useOnlineStatus';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof Gauge }[] = [
  { id: 'cockpit', label: 'Cockpit', icon: Gauge },
  { id: 'trips', label: 'Trips', icon: History },
  { id: 'fuel', label: 'Fuel', icon: Fuel },
  { id: 'service', label: 'Service', icon: Wrench },
];

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<NavTab>('cockpit');
  const [activeTripSlot, setActiveTripSlot] = useState<'A' | 'B'>('A');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hudMode, setHudMode] = useState(false);
  const [mirrorHud, setMirrorHud] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsAccuracyM, setGpsAccuracyM] = useState<number | null>(null);
  const isOnline = useOnlineStatus();

  // Active ride telemetry state
  const [rideMode, setRideMode] = useState<RideMode>('idle');
  const [currentSpeedKmh, setCurrentSpeedKmh] = useState(0);
  const [rideDistanceKm, setRideDistanceKm] = useState(0);
  const [rideMaxSpeedKmh, setRideMaxSpeedKmh] = useState(0);
  const [rideElapsedSec, setRideElapsedSec] = useState(0);
  const [rideMovingSec, setRideMovingSec] = useState(0);
  const [altitudeM, setAltitudeM] = useState<number | null>(null);
  const [headingDeg, setHeadingDeg] = useState<number | null>(null);
  const [livePoints, setLivePoints] = useState<RoutePoint[]>([]);
  const [lastSavedNotice, setLastSavedNotice] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const simTimerRef = useRef<number | null>(null);
  const elapsedTimerRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  // Mutable refs for accurate ride accumulation without stale closures
  const rideStartedAtRef = useRef<number>(0);
  const rideStartOdoRef = useRef<number>(0);
  const rideDistRef = useRef<number>(0);
  const rideMaxRef = useRef<number>(0);
  const rideMovingSecRef = useRef<number>(0);
  const rideSpeedRef = useRef<number>(0);
  const livePointsRef = useRef<RoutePoint[]>([]);
  const lastAlertTsRef = useRef<number>(0);
  const simStateRef = useRef({
    tick: 0,
    lat: 31.5612,
    lng: 74.3218,
    heading: 38,
    speedKmh: 0,
  });

  const { settings } = data;

  // Apply Tailwind v4 `.dark` class to root HTML element
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Persist app state to localStorage
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Auto-dismiss transient ride saved notice
  useEffect(() => {
    if (!lastSavedNotice) return;
    const t = window.setTimeout(() => setLastSavedNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [lastSavedNotice]);

  // Fuel economy metrics for live range & fuel consumption estimate
  const fuelSummary = useMemo(() => computeFuelMetrics(data.fuelEntries), [data.fuelEntries]);
  const effectiveKmPerL = fuelSummary.averageKmPerL ?? settings.targetEfficiencyKmPerL;
  const liveEstFuelUsed = rideDistanceKm / Math.max(10, effectiveKmPerL);
  const remainingTankLiters = Math.max(0, settings.estimatedFuelInTankLiters - liveEstFuelUsed);
  const isReserveFuel = remainingTankLiters <= settings.reserveLiters;
  const estRangeKm = remainingTankLiters * effectiveKmPerL;

  // Maintenance badge count (subtle inline indicator on Service tab)
  const overdueServiceCount = useMemo(
    () =>
      data.serviceItems.filter(
        (item) => settings.odometerKm - item.lastDoneOdometerKm >= item.intervalKm
      ).length,
    [data.serviceItems, settings.odometerKm]
  );

  // Overspeed audio chime with 4s cooldown
  useEffect(() => {
    if (
      rideMode !== 'idle' &&
      settings.speedAlertEnabled &&
      settings.soundAlertEnabled &&
      currentSpeedKmh >= settings.speedAlertKmh &&
      currentSpeedKmh > 5
    ) {
      const now = Date.now();
      if (now - lastAlertTsRef.current > 4000) {
        lastAlertTsRef.current = now;
        playSpeedAlertBeep();
      }
    }
  }, [currentSpeedKmh, rideMode, settings.speedAlertEnabled, settings.speedAlertKmh, settings.soundAlertEnabled]);

  const updateSettings = useCallback((patch: Partial<BikeSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const clearTimers = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (simTimerRef.current !== null) {
      window.clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    if (elapsedTimerRef.current !== null) {
      window.clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      wakeLockRef.current?.release().catch(() => undefined);
    };
  }, [clearTimers]);

  const pushSample = useCallback(
    (point: RoutePoint, accuracy: number | null = null) => {
      const prevPoints = livePointsRef.current;
      let deltaKm = 0;
      let computedHeading = point.heading;

      if (prevPoints.length > 0) {
        const last = prevPoints[prevPoints.length - 1];
        const rawDist = haversineDistanceKm(last.lat, last.lng, point.lat, point.lng);
        // Filter out micro GPS drift jumps under ~3m when stationary
        if (rawDist >= 0.003 && rawDist < 2.0) {
          deltaKm = rawDist;
          if (computedHeading === null || Number.isNaN(computedHeading)) {
            computedHeading = bearingDegrees(last.lat, last.lng, point.lat, point.lng);
          }
        }
      }

      const speedKmh = Math.max(0, point.speedKmh);
      rideSpeedRef.current = speedKmh;
      rideDistRef.current += deltaKm;
      if (speedKmh > rideMaxRef.current) rideMaxRef.current = speedKmh;

      const updatedPoint: RoutePoint = {
        ...point,
        speedKmh,
        heading: computedHeading,
      };
      const nextPoints = [...prevPoints, updatedPoint];
      // Keep points reasonably capped in memory for ultra-long rides
      livePointsRef.current = nextPoints.length > 2500 ? nextPoints.slice(-2500) : nextPoints;

      setCurrentSpeedKmh(speedKmh);
      setRideDistanceKm(rideDistRef.current);
      setRideMaxSpeedKmh(rideMaxRef.current);
      setAltitudeM(point.altitude);
      setHeadingDeg(computedHeading);
      setGpsAccuracyM(accuracy);
      setLivePoints(livePointsRef.current);
    },
    []
  );

  const startElapsedClock = useCallback(() => {
    if (elapsedTimerRef.current !== null) window.clearInterval(elapsedTimerRef.current);
    elapsedTimerRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - rideStartedAtRef.current) / 1000);
      setRideElapsedSec(elapsed);
      if (rideSpeedRef.current >= 2) {
        rideMovingSecRef.current += 1;
        setRideMovingSec(rideMovingSecRef.current);
      }
    }, 1000);
  }, []);

  const resetLiveMetrics = useCallback(() => {
    rideStartedAtRef.current = Date.now();
    rideStartOdoRef.current = settings.odometerKm;
    rideDistRef.current = 0;
    rideMaxRef.current = 0;
    rideMovingSecRef.current = 0;
    rideSpeedRef.current = 0;
    livePointsRef.current = [];
    setCurrentSpeedKmh(0);
    setRideDistanceKm(0);
    setRideMaxSpeedKmh(0);
    setRideElapsedSec(0);
    setRideMovingSec(0);
    setAltitudeM(null);
    setHeadingDeg(null);
    setLivePoints([]);
    setGpsError(null);
  }, [settings.odometerKm]);

  const startGpsRide = useCallback(() => {
    clearTimers();
    resetLiveMetrics();
    setActiveTab('cockpit');

    if (!('geolocation' in navigator)) {
      setGpsError('Geolocation is not supported by this browser. Try Test Ride instead.');
      setRideMode('idle');
      return;
    }

    setRideMode('gps');
    startElapsedClock();

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, speed, altitude, heading, accuracy } = pos.coords;
        if (accuracy && accuracy > 120) {
          setGpsAccuracyM(accuracy);
          return;
        }
        let speedKmh = 0;
        if (typeof speed === 'number' && !Number.isNaN(speed) && speed >= 0) {
          speedKmh = speed * 3.6;
        } else if (livePointsRef.current.length > 0) {
          const prev = livePointsRef.current[livePointsRef.current.length - 1];
          const dtSec = (pos.timestamp - prev.timestamp) / 1000;
          if (dtSec > 0.5) {
            const dKm = haversineDistanceKm(prev.lat, prev.lng, latitude, longitude);
            const rawKmh = (dKm / dtSec) * 3600;
            speedKmh = rawKmh > 130 ? 0 : rawKmh;
          }
        }
        setGpsError(null);
        pushSample(
          {
            lat: latitude,
            lng: longitude,
            speedKmh,
            altitude: altitude ?? null,
            heading: heading ?? null,
            timestamp: pos.timestamp || Date.now(),
          },
          accuracy ?? null
        );
      },
      (err) => {
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'Location access denied. Allow GPS in your browser or use Test Ride.'
            : 'Unable to acquire GPS fix. Move outdoors or use Test Ride.'
        );
      },
      {
        enableHighAccuracy: true,
        maximumAge: 1000,
        timeout: 10000,
      }
    );
  }, [clearTimers, pushSample, resetLiveMetrics, startElapsedClock]);

  const startSimulatedRide = useCallback(() => {
    clearTimers();
    resetLiveMetrics();
    setActiveTab('cockpit');
    setRideMode('simulated');
    startElapsedClock();

    simStateRef.current = {
      tick: 0,
      lat: 31.5612,
      lng: 74.3218,
      heading: 38,
      speedKmh: 0,
    };

    const seedPoint: RoutePoint = {
      lat: simStateRef.current.lat,
      lng: simStateRef.current.lng,
      speedKmh: 0,
      altitude: 217,
      heading: simStateRef.current.heading,
      timestamp: Date.now(),
    };
    pushSample(seedPoint, 4);

    simTimerRef.current = window.setInterval(() => {
      const s = simStateRef.current;
      s.tick += 1;

      // Realistic CD 70 commute profile: accelerate smoothly, cruise 50-68 km/h, brief slowdown, gentle turns
      let targetSpeed = 52;
      const phase = s.tick % 60;
      if (phase < 10) targetSpeed = 12 + phase * 4.5; // 1st-3rd gear pull
      else if (phase < 28) targetSpeed = 58 + Math.sin(phase * 0.4) * 7; // steady cruising
      else if (phase < 36) targetSpeed = 79 + Math.sin(phase * 0.7) * 5; // highway overtake (triggers alert!)
      else if (phase < 46) targetSpeed = 42 + Math.cos(phase * 0.5) * 6; // city corner
      else if (phase < 53) targetSpeed = 18; // traffic slowdown
      else targetSpeed = 0; // traffic stop

      s.speedKmh += (targetSpeed - s.speedKmh) * 0.35;
      if (s.speedKmh < 0.8) s.speedKmh = 0;

      // Curving road heading
      const turnRate = phase >= 36 && phase < 46 ? 11 : Math.sin(s.tick * 0.12) * 3.5;
      s.heading = (s.heading + turnRate + 360) % 360;

      const stepDtHours = 0.5 / 3600;
      const stepKm = s.speedKmh * stepDtHours;
      const rad = (s.heading * Math.PI) / 180;
      const dLat = (stepKm / 111.32) * Math.cos(rad);
      const dLng = (stepKm / (111.32 * Math.cos((s.lat * Math.PI) / 180))) * Math.sin(rad);

      s.lat += dLat;
      s.lng += dLng;

      pushSample(
        {
          lat: s.lat,
          lng: s.lng,
          speedKmh: s.speedKmh,
          altitude: 217 + Math.sin(s.tick * 0.08) * 6,
          heading: s.heading,
          timestamp: Date.now(),
        },
        4
      );
    }, 500);
  }, [clearTimers, pushSample, resetLiveMetrics, startElapsedClock]);

  const stopAndSaveRide = useCallback(() => {
    const modeAtStop = rideMode;
    clearTimers();

    const durationSec = Math.max(1, Math.floor((Date.now() - rideStartedAtRef.current) / 1000));
    const distKm = rideDistRef.current;
    const maxKmh = rideMaxRef.current;
    const movingSec = Math.max(1, rideMovingSecRef.current);
    const avgKmh = distKm > 0 ? (distKm / (movingSec / 3600)) : 0;
    const estFuel = distKm / Math.max(10, effectiveKmPerL);
    const points = livePointsRef.current;

    setRideMode('idle');
    setCurrentSpeedKmh(0);

    if (distKm >= 0.01 || points.length >= 4) {
      const startOdo = rideStartOdoRef.current;
      const endOdo = startOdo + distKm;
      const labelTime = new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(rideStartedAtRef.current));

      const newTrip: TripRecord = {
        id: `trip-${Date.now()}`,
        title: `${modeAtStop === 'simulated' ? 'Test ride' : 'Ride'} · ${labelTime}`,
        startedAt: rideStartedAtRef.current,
        endedAt: Date.now(),
        durationSec,
        movingSec: rideMovingSecRef.current,
        distanceKm: distKm,
        maxSpeedKmh: maxKmh,
        avgSpeedKmh: Math.min(avgKmh, maxKmh > 0 ? maxKmh : avgKmh),
        estFuelLiters: estFuel,
        simulated: modeAtStop === 'simulated',
        points,
        startOdometerKm: startOdo,
        endOdometerKm: endOdo,
      };

      setData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          odometerKm: prev.settings.odometerKm + distKm,
          tripAKm: prev.settings.tripAKm + distKm,
          tripBKm: prev.settings.tripBKm + distKm,
          estimatedFuelInTankLiters: Math.max(
            0,
            prev.settings.estimatedFuelInTankLiters - estFuel
          ),
        },
        trips: [newTrip, ...prev.trips],
      }));

      setLastSavedNotice(
        `Saved ${convertDistance(distKm, settings.unit).toFixed(2)} ${distanceUnitLabel(
          settings.unit
        )} to Trips.`
      );
    } else {
      setLastSavedNotice('Ride stopped (too short to save).');
    }
  }, [clearTimers, effectiveKmPerL, rideMode, settings.unit]);

  const toggleWakeLock = useCallback(async () => {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) return;
    if (wakeLockActive && wakeLockRef.current) {
      await wakeLockRef.current.release().catch(() => undefined);
      wakeLockRef.current = null;
      setWakeLockActive(false);
      return;
    }
    try {
      const sentinel = await nav.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
    } catch {
      setWakeLockActive(false);
    }
  }, [wakeLockActive]);

  const handleAddFuelEntry = useCallback(
    (entry: Omit<FuelEntry, 'id' | 'computedKmPerL' | 'distanceSincePrev'>) => {
      const newEntry: FuelEntry = {
        ...entry,
        id: `fuel-${Date.now()}`,
      };
      setData((prev) => {
        const nextTank = entry.fullTank
          ? prev.settings.tankCapacityLiters
          : Math.min(
              prev.settings.tankCapacityLiters,
              prev.settings.estimatedFuelInTankLiters + entry.liters
            );
        return {
          ...prev,
          settings: {
            ...prev.settings,
            odometerKm: Math.max(prev.settings.odometerKm, entry.odometerKm),
            estimatedFuelInTankLiters: nextTank,
            defaultFuelPrice: entry.pricePerLiter,
          },
          fuelEntries: [newEntry, ...prev.fuelEntries],
        };
      });
    },
    []
  );

  const handleDeleteFuelEntry = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      fuelEntries: prev.fuelEntries.filter((e) => e.id !== id),
    }));
  }, []);

  const handleCompleteService = useCallback(
    (itemId: string, cost: number, notes: string) => {
      setData((prev) => {
        const target = prev.serviceItems.find((i) => i.id === itemId);
        if (!target) return prev;
        const now = Date.now();
        return {
          ...prev,
          serviceItems: prev.serviceItems.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  lastDoneOdometerKm: prev.settings.odometerKm,
                  lastDoneDate: now,
                }
              : item
          ),
          serviceLogs: [
            {
              id: `slog-${now}`,
              serviceId: target.id,
              serviceName: target.name,
              date: now,
              odometerKm: prev.settings.odometerKm,
              cost,
              notes,
            },
            ...prev.serviceLogs,
          ],
        };
      });
    },
    []
  );

  const handleAddServiceItem = useCallback((name: string, intervalKm: number, notes: string) => {
    setData((prev) => {
      const newItem: ServiceItem = {
        id: `srv-${Date.now()}`,
        name,
        intervalKm,
        lastDoneOdometerKm: prev.settings.odometerKm,
        lastDoneDate: null,
        notes,
      };
      return {
        ...prev,
        serviceItems: [...prev.serviceItems, newItem],
      };
    });
  }, []);

  const handleDeleteServiceItem = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      serviceItems: prev.serviceItems.filter((item) => item.id !== id),
    }));
  }, []);

  const liveAvgSpeedKmh =
    rideMovingSec > 0 && rideDistanceKm > 0
      ? Math.min(rideMaxSpeedKmh || 999, rideDistanceKm / (rideMovingSec / 3600))
      : 0;

  const displayedOdometer = settings.odometerKm + rideDistanceKm;
  const displayedTripKm =
    (activeTripSlot === 'A' ? settings.tripAKm : settings.tripBKm) + rideDistanceKm;

  // Fullscreen handlebar HUD view
  if (hudMode) {
    return (
      <div className="min-h-screen bg-[#07080A] text-[#F5F7FA] flex flex-col justify-between p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="text-sm font-medium text-[#9AA3B2]">
            {settings.bikeLabel}
            {rideMode !== 'idle' && (
              <>
                <span aria-hidden="true"> · </span>
                <span className={rideMode === 'simulated' ? 'text-[#E5A00D]' : 'text-[#2E9E5B]'}>
                  {rideMode === 'simulated' ? 'Simulated ride' : 'GPS active'}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMirrorHud((m) => !m)}
              className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                mirrorHud
                  ? 'border-[#D91F26] bg-[#D91F26]/15 text-white'
                  : 'border-[#2C323E] text-[#9AA3B2] hover:text-white'
              }`}
            >
              <FlipHorizontal2 className="w-4 h-4" />
              Mirror
            </button>
            <button
              type="button"
              onClick={() => {
                setHudMode(false);
                setMirrorHud(false);
              }}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2C323E] text-xs font-medium text-[#F5F7FA] hover:bg-[#171B22] whitespace-nowrap"
            >
              <Minimize2 className="w-4 h-4" />
              Exit
            </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center py-4">
          <SpeedometerDial
            speedKmh={currentSpeedKmh}
            maxSpeedRecordedKmh={rideMaxSpeedKmh}
            odometerKm={displayedOdometer}
            tripKm={displayedTripKm}
            activeTripSlot={activeTripSlot}
            onToggleTripSlot={() => setActiveTripSlot((s) => (s === 'A' ? 'B' : 'A'))}
            unit={settings.unit}
            rideMode={rideMode}
            speedAlertKmh={settings.speedAlertKmh}
            speedAlertEnabled={settings.speedAlertEnabled}
            isReserveFuel={isReserveFuel}
            mirror={mirrorHud}
          />
        </div>

        <div className="max-w-xl w-full mx-auto grid grid-cols-3 gap-4 border-t border-[#1E222B] pt-4 text-center">
          <div>
            <p className="text-xs text-[#8B93A1]">Distance</p>
            <p className="font-mono-num text-xl font-semibold">
              {convertDistance(rideDistanceKm, settings.unit).toFixed(2)}{' '}
              {distanceUnitLabel(settings.unit)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#8B93A1]">Time</p>
            <p className="font-mono-num text-xl font-semibold">
              {formatDuration(rideElapsedSec)}
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={rideMode === 'idle' ? startGpsRide : stopAndSaveRide}
              className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors ${
                rideMode === 'idle'
                  ? 'bg-[#D91F26] hover:bg-[#BE1A20] text-white'
                  : 'border border-[#D91F26] text-[#FF8A8E] hover:bg-[#D91F26]/10'
              }`}
            >
              {rideMode === 'idle' ? (
                <>
                  <Play className="w-4 h-4 fill-current" /> Start
                </>
              ) : (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" /> Stop
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#111318] dark:bg-[#090A0C] dark:text-[#F5F7FA]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-[#E4E7EC] dark:border-[#1B1F27] bg-[#F6F7F9]/90 dark:bg-[#090A0C]/90 backdrop-blur-md">
        <div className="max-w-7xl h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('cockpit')}
            className="font-display text-2xl font-bold tracking-[0.06em] text-[#111318] dark:text-[#F5F7FA] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D91F26] rounded"
          >
            Honda CD 70
          </button>

          {/* Zone 2: 4 clean single-line text nav links (desktop) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D91F26] rounded ${
                    isActive
                      ? 'text-[#111318] dark:text-[#F5F7FA]'
                      : 'text-[#667085] dark:text-[#8B93A1] hover:text-[#111318] dark:hover:text-[#F5F7FA]'
                  }`}
                >
                  {item.label}
                  {item.id === 'service' && overdueServiceCount > 0 && (
                    <span className="ml-1.5 font-mono-num text-[11px] font-semibold text-[#D91F26]">
                      {overdueServiceCount}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#D91F26]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA action */}
          <div className="flex items-center shrink-0">
            {rideMode === 'idle' ? (
              <button
                type="button"
                onClick={startGpsRide}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D91F26] hover:bg-[#BE1A20] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#D91F26]"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Start ride
              </button>
            ) : (
              <button
                type="button"
                onClick={stopAndSaveRide}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D91F26] bg-[#D91F26]/10 hover:bg-[#D91F26]/20 text-[#D91F26] dark:text-[#FF7875] text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop ride
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-12">
        {/* Inline transient saved notice / offline notice / GPS error */}
        {!isOnline && (
          <div className="mb-5 rounded-lg border border-[#E5A00D]/40 bg-[#E5A00D]/10 px-4 py-2.5 text-xs font-medium text-[#8C5E00] dark:text-[#F4C453] flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>Offline mode — GPS, trips, fuel, and service data continue saving locally.</span>
          </div>
        )}

        {lastSavedNotice && (
          <div className="mb-5 rounded-lg border border-[#E4E7EC] dark:border-[#2A303B] bg-white dark:bg-[#14171D] px-4 py-2.5 text-sm text-[#111318] dark:text-[#F5F7FA] flex items-center justify-between gap-4">
            <span>{lastSavedNotice}</span>
            <button
              type="button"
              onClick={() => setActiveTab('trips')}
              className="text-xs font-semibold text-[#D91F26] hover:underline whitespace-nowrap"
            >
              View trips
            </button>
          </div>
        )}

        {gpsError && (
          <div className="mb-5 rounded-lg border border-[#D91F26]/35 bg-[#D91F26]/5 dark:bg-[#D91F26]/10 px-4 py-3 text-sm text-[#B42318] dark:text-[#FF8A8E] flex flex-wrap items-center justify-between gap-3">
            <span>{gpsError}</span>
            <button
              type="button"
              onClick={startSimulatedRide}
              className="text-xs font-semibold text-[#D91F26] dark:text-white underline underline-offset-2 whitespace-nowrap"
            >
              Run test ride instead
            </button>
          </div>
        )}

        {activeTab === 'cockpit' && (
          <div className="space-y-6">
            {/* Compact Workspace Toolbar below Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#667085] dark:text-[#8B93A1]">
                <span className="font-medium text-[#111318] dark:text-[#F5F7FA]">
                  {settings.bikeLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {rideMode === 'gps'
                    ? gpsAccuracyM !== null
                      ? `GPS lock (±${Math.round(gpsAccuracyM)}m)`
                      : 'Acquiring GPS signal'
                    : rideMode === 'simulated'
                    ? 'Simulated ride'
                    : 'Ready to ride'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Unit Segmented Control */}
                <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EAECF0] dark:bg-[#171A21]">
                  <button
                    type="button"
                    onClick={() => updateSettings({ unit: 'kmh' })}
                    className={`min-h-[36px] px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      settings.unit === 'kmh'
                        ? 'bg-white dark:bg-[#262B35] text-[#111318] dark:text-white shadow-sm'
                        : 'text-[#667085] dark:text-[#8B93A1] hover:text-[#111318] dark:hover:text-white'
                    }`}
                  >
                    km/h
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings({ unit: 'mph' })}
                    className={`min-h-[36px] px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      settings.unit === 'mph'
                        ? 'bg-white dark:bg-[#262B35] text-[#111318] dark:text-white shadow-sm'
                        : 'text-[#667085] dark:text-[#8B93A1] hover:text-[#111318] dark:hover:text-white'
                    }`}
                  >
                    mph
                  </button>
                </div>

                {rideMode === 'idle' && (
                  <button
                    type="button"
                    onClick={startSimulatedRide}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] bg-white dark:bg-[#14171D] text-xs font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27] transition-colors whitespace-nowrap"
                  >
                    Test ride
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleWakeLock}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                    wakeLockActive
                      ? 'border-[#D91F26] bg-[#D91F26]/10 text-[#D91F26] dark:text-[#FF8A8E]'
                      : 'border-[#D0D5DD] dark:border-[#2C323E] bg-white dark:bg-[#14171D] text-[#475467] dark:text-[#9AA3B2] hover:text-[#111318] dark:hover:text-white'
                  }`}
                  title="Keep screen awake on handlebar mount"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{wakeLockActive ? 'Awake on' : 'Keep awake'}</span>
                </button>

                <PWAInstallButton variant="toolbar" />

                <button
                  type="button"
                  onClick={() => setHudMode(true)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] bg-white dark:bg-[#14171D] text-xs font-medium text-[#475467] dark:text-[#9AA3B2] hover:text-[#111318] dark:hover:text-white transition-colors whitespace-nowrap"
                  title="Expand full-screen handlebar speedometer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Full dial</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
                  }
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] bg-white dark:bg-[#14171D] text-[#475467] dark:text-[#9AA3B2] hover:text-[#111318] dark:hover:text-white transition-colors"
                  aria-label={
                    settings.theme === 'dark' ? 'Switch to daylight theme' : 'Switch to night theme'
                  }
                  title={
                    settings.theme === 'dark' ? 'Daylight high-contrast mode' : 'Night cockpit mode'
                  }
                >
                  {settings.theme === 'dark' ? (
                    <Sun className="w-4 h-4" />
                  ) : (
                    <Moon className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] bg-white dark:bg-[#14171D] text-[#475467] dark:text-[#9AA3B2] hover:text-[#111318] dark:hover:text-white transition-colors"
                  aria-label="Open settings"
                  title="Bike & gauge settings"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Hero Split: Speedometer Anchor + Live Route Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Primary Focal Anchor: Analog Honda CD 70 Speedometer */}
              <div className="lg:col-span-6 rounded-2xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-5 sm:p-7 flex flex-col justify-center">
                <SpeedometerDial
                  speedKmh={currentSpeedKmh}
                  maxSpeedRecordedKmh={rideMaxSpeedKmh}
                  odometerKm={displayedOdometer}
                  tripKm={displayedTripKm}
                  activeTripSlot={activeTripSlot}
                  onToggleTripSlot={() => setActiveTripSlot((s) => (s === 'A' ? 'B' : 'A'))}
                  unit={settings.unit}
                  rideMode={rideMode}
                  speedAlertKmh={settings.speedAlertKmh}
                  speedAlertEnabled={settings.speedAlertEnabled}
                  isReserveFuel={isReserveFuel}
                />
              </div>

              {/* Live Route & Elevation Panel */}
              <div className="lg:col-span-6 rounded-2xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-5 sm:p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#111318] dark:text-[#F5F7FA]">
                      Live route trace
                    </h2>
                    <p className="text-xs text-[#667085] dark:text-[#8B93A1]">
                      Heading {cardinalDirection(headingDeg)}
                      {headingDeg !== null ? ` (${Math.round(headingDeg)}°)` : ''}
                      {altitudeM !== null ? ` · Alt ${Math.round(altitudeM)}m` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono-num text-[#667085] dark:text-[#8B93A1]">
                    <Compass className="w-4 h-4" />
                    <span>{livePoints.length} pts</span>
                  </div>
                </div>

                <RouteTrace points={livePoints} unit={settings.unit} heightClass="h-64" />

                <SpeedChart points={livePoints} unit={settings.unit} />
              </div>
            </div>

            {/* Full-width 4-column Live Telemetry Strip below split */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4 sm:p-5">
                <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Ride distance</p>
                <p className="mt-1 font-display text-3xl sm:text-4xl font-bold tabular-nums text-[#111318] dark:text-[#F5F7FA]">
                  {convertDistance(rideDistanceKm, settings.unit).toFixed(2)}{' '}
                  <span className="text-base font-sans font-medium text-[#667085] dark:text-[#8B93A1]">
                    {distanceUnitLabel(settings.unit)}
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4 sm:p-5">
                <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Avg / Max speed</p>
                <p className="mt-1 font-display text-3xl sm:text-4xl font-bold tabular-nums text-[#111318] dark:text-[#F5F7FA]">
                  {Math.round(convertSpeed(liveAvgSpeedKmh, settings.unit))}
                  <span className="mx-1 text-[#98A2B3] dark:text-[#4E5766]">/</span>
                  {Math.round(convertSpeed(rideMaxSpeedKmh, settings.unit))}{' '}
                  <span className="text-base font-sans font-medium text-[#667085] dark:text-[#8B93A1]">
                    {speedUnitLabel(settings.unit)}
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4 sm:p-5">
                <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Elapsed time</p>
                <p className="mt-1 font-display text-3xl sm:text-4xl font-bold tabular-nums text-[#111318] dark:text-[#F5F7FA]">
                  {formatDuration(rideElapsedSec)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4 sm:p-5">
                <p className="text-xs text-[#667085] dark:text-[#8B93A1]">
                  {isReserveFuel ? 'Est. range (Reserve)' : 'Est. tank range'}
                </p>
                <p
                  className={`mt-1 font-display text-3xl sm:text-4xl font-bold tabular-nums ${
                    isReserveFuel
                      ? 'text-[#B57B00] dark:text-[#E5A00D]'
                      : 'text-[#111318] dark:text-[#F5F7FA]'
                  }`}
                >
                  {Math.round(convertDistance(estRangeKm, settings.unit))}{' '}
                  <span className="text-base font-sans font-medium text-[#667085] dark:text-[#8B93A1]">
                    {distanceUnitLabel(settings.unit)}
                  </span>
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'trips' && (
          <TripsView
            trips={data.trips}
            unit={settings.unit}
            onDeleteTrip={(id) =>
              setData((prev) => ({
                ...prev,
                trips: prev.trips.filter((t) => t.id !== id),
              }))
            }
            onRenameTrip={(id, title) =>
              setData((prev) => ({
                ...prev,
                trips: prev.trips.map((t) => (t.id === id ? { ...t, title } : t)),
              }))
            }
            onStartSimulatedRide={startSimulatedRide}
          />
        )}

        {activeTab === 'fuel' && (
          <FuelView
            entries={data.fuelEntries}
            settings={settings}
            onAddEntry={handleAddFuelEntry}
            onDeleteEntry={handleDeleteFuelEntry}
            onSetTankFull={() =>
              updateSettings({ estimatedFuelInTankLiters: settings.tankCapacityLiters })
            }
          />
        )}

        {activeTab === 'service' && (
          <ServiceView
            serviceItems={data.serviceItems}
            serviceLogs={data.serviceLogs}
            settings={settings}
            onCompleteService={handleCompleteService}
            onAddServiceItem={handleAddServiceItem}
            onDeleteServiceItem={handleDeleteServiceItem}
          />
        )}
      </main>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#E4E7EC] dark:border-[#1B1F27] bg-white/95 dark:bg-[#0D0F13]/95 backdrop-blur-md pb-safe"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-[#D91F26]'
                    : 'text-[#667085] dark:text-[#8B93A1]'
                }`}
              >
                <span className="relative">
                  <Icon className="w-5 h-5" />
                  {item.id === 'service' && overdueServiceCount > 0 && (
                    <span className="absolute -top-1 -right-2 text-[9px] font-mono-num font-bold text-[#D91F26]">
                      {overdueServiceCount}
                    </span>
                  )}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        appData={data}
        onUpdateSettings={updateSettings}
        onResetTrip={(slot) =>
          updateSettings(slot === 'A' ? { tripAKm: 0 } : { tripBKm: 0 })
        }
        onImportBackup={(imported) => {
          setData(imported);
          setSettingsOpen(false);
        }}
      />
    </div>
  );
}
