import { FuelEntry, UnitSystem } from '../types';

const EARTH_RADIUS_KM = 6371;
const KM_TO_MI = 0.621371;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function bearingDegrees(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const y = Math.sin(toRadians(lng2 - lng1)) * Math.cos(toRadians(lat2));
  const x =
    Math.cos(toRadians(lat1)) * Math.sin(toRadians(lat2)) -
    Math.sin(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.cos(toRadians(lng2 - lng1));
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return (deg + 360) % 360;
}

export function cardinalDirection(deg: number | null): string {
  if (deg === null || Number.isNaN(deg)) return '--';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

export function convertSpeed(kmh: number, unit: UnitSystem): number {
  return unit === 'mph' ? kmh * KM_TO_MI : kmh;
}

export function convertDistance(km: number, unit: UnitSystem): number {
  return unit === 'mph' ? km * KM_TO_MI : km;
}

export function speedUnitLabel(unit: UnitSystem): string {
  return unit === 'mph' ? 'mph' : 'km/h';
}

export function distanceUnitLabel(unit: UnitSystem): string {
  return unit === 'mph' ? 'mi' : 'km';
}

/**
 * Estimates the typical Honda CD 70 (4-speed constant mesh) gear from road speed.
 */
export function estimateCd70Gear(speedKmh: number): string {
  if (speedKmh < 2.5) return 'N';
  if (speedKmh < 20) return '1';
  if (speedKmh < 38) return '2';
  if (speedKmh < 54) return '3';
  return '4';
}

export function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDateTime(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ts));
}

export function formatShortDate(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(ts));
}

/**
 * Computes tank-to-tank mileage (km/L) across sorted fuel entries.
 * Only assigns a reliable km/L between consecutive full-tank fills,
 * accumulating any partial fills in between.
 */
export function computeFuelMetrics(entries: FuelEntry[]): {
  enriched: FuelEntry[];
  averageKmPerL: number | null;
  totalSpent: number;
  totalLiters: number;
  avgCostPerKm: number | null;
} {
  const asc = [...entries].sort((a, b) => a.odometerKm - b.odometerKm || a.date - b.date);
  let lastFullOdo: number | null = null;
  let pendingLiters = 0;

  const computedAsc = asc.map((entry) => {
    let computedKmPerL: number | null = null;
    let distanceSincePrev: number | null = null;

    if (lastFullOdo !== null) {
      pendingLiters += entry.liters;
      if (entry.fullTank && entry.odometerKm > lastFullOdo && pendingLiters > 0) {
        distanceSincePrev = entry.odometerKm - lastFullOdo;
        computedKmPerL = distanceSincePrev / pendingLiters;
        lastFullOdo = entry.odometerKm;
        pendingLiters = 0;
      }
    } else if (entry.fullTank) {
      lastFullOdo = entry.odometerKm;
      pendingLiters = 0;
    }

    return {
      ...entry,
      computedKmPerL,
      distanceSincePrev,
    };
  });

  const validSamples = computedAsc.filter(
    (e) => typeof e.computedKmPerL === 'number' && Number.isFinite(e.computedKmPerL) && e.computedKmPerL > 5 && e.computedKmPerL < 140
  );

  const totalSampleDist = validSamples.reduce((acc, e) => acc + (e.distanceSincePrev ?? 0), 0);
  const totalSampleLiters = validSamples.reduce(
    (acc, e) => acc + (e.distanceSincePrev && e.computedKmPerL ? e.distanceSincePrev / e.computedKmPerL : 0),
    0
  );

  const averageKmPerL = totalSampleLiters > 0 ? totalSampleDist / totalSampleLiters : null;
  const totalSpent = entries.reduce((acc, e) => acc + e.totalCost, 0);
  const totalLiters = entries.reduce((acc, e) => acc + e.liters, 0);

  let avgCostPerKm: number | null = null;
  if (asc.length >= 2) {
    const minOdo = asc[0].odometerKm;
    const maxOdo = asc[asc.length - 1].odometerKm;
    const dist = maxOdo - minOdo;
    if (dist > 0) {
      // Exclude the very first fill cost when estimating cost per km over the tracked span
      const spanCost = asc.slice(1).reduce((acc, e) => acc + e.totalCost, 0);
      avgCostPerKm = spanCost / dist;
    }
  }

  return {
    enriched: computedAsc.sort((a, b) => b.date - a.date || b.odometerKm - a.odometerKm),
    averageKmPerL,
    totalSpent,
    totalLiters,
    avgCostPerKm,
  };
}

let audioCtx: AudioContext | null = null;

export function playSpeedAlertBeep(): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => undefined);
    }
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(660, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  } catch {
    // Ignore audio errors in restricted browsers
  }
}
