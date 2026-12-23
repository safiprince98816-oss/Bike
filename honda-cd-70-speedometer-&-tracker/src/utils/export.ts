import { AppData, FuelEntry, TripRecord } from '../types';

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTripGpx(trip: TripRecord): void {
  const safeName = trip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cd70-ride';
  const trkpts = trip.points
    .map(
      (p) =>
        `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}">${
          p.altitude !== null ? `<ele>${p.altitude.toFixed(1)}</ele>` : ''
        }<time>${new Date(p.timestamp).toISOString()}</time></trkpt>`
    )
    .join('\n');

  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Honda CD 70 Speedometer & Tracker" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${trip.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</name>
    <time>${new Date(trip.startedAt).toISOString()}</time>
  </metadata>
  <trk>
    <name>${trip.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;

  triggerDownload(`${safeName}.gpx`, gpx, 'application/gpx+xml');
}

export function exportTripsCsv(trips: TripRecord[]): void {
  const header = [
    'Title',
    'Started',
    'Duration (s)',
    'Moving (s)',
    'Distance (km)',
    'Avg Speed (km/h)',
    'Max Speed (km/h)',
    'Est Fuel (L)',
    'Source',
  ];
  const rows = trips.map((t) =>
    [
      t.title,
      new Date(t.startedAt).toISOString(),
      Math.round(t.durationSec),
      Math.round(t.movingSec),
      t.distanceKm.toFixed(3),
      t.avgSpeedKmh.toFixed(1),
      t.maxSpeedKmh.toFixed(1),
      t.estFuelLiters.toFixed(3),
      t.simulated ? 'Simulated' : 'GPS',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  triggerDownload('cd70-trips.csv', [header.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
}

export function exportFuelCsv(entries: FuelEntry[], currency: string): void {
  const header = [
    'Date',
    'Odometer (km)',
    'Liters',
    `Price per Liter (${currency})`,
    `Total Cost (${currency})`,
    'Full Tank',
    'Mileage (km/L)',
    'Station',
  ];
  const rows = entries.map((e) =>
    [
      new Date(e.date).toISOString(),
      e.odometerKm.toFixed(1),
      e.liters.toFixed(2),
      e.pricePerLiter.toFixed(2),
      e.totalCost.toFixed(2),
      e.fullTank ? 'Yes' : 'No',
      e.computedKmPerL ? e.computedKmPerL.toFixed(2) : '',
      e.station,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  triggerDownload('cd70-fuel-log.csv', [header.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
}

export function exportBackupJson(data: AppData): void {
  triggerDownload('cd70-tracker-backup.json', JSON.stringify(data, null, 2), 'application/json');
}
