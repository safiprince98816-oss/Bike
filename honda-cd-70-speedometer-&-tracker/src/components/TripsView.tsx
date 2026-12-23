import { useState } from 'react';
import { Download, Play, Trash2, MapPin, Edit3, Check, X } from 'lucide-react';
import { TripRecord, UnitSystem } from '../types';
import {
  convertDistance,
  convertSpeed,
  distanceUnitLabel,
  formatDateTime,
  formatDuration,
  speedUnitLabel,
} from '../utils/geo';
import { exportTripGpx, exportTripsCsv } from '../utils/export';
import { RouteTrace } from './RouteTrace';
import { SpeedChart } from './SpeedChart';

interface TripsViewProps {
  trips: TripRecord[];
  unit: UnitSystem;
  onDeleteTrip: (id: string) => void;
  onRenameTrip: (id: string, title: string) => void;
  onStartSimulatedRide: () => void;
}

export function TripsView({
  trips,
  unit,
  onDeleteTrip,
  onRenameTrip,
  onStartSimulatedRide,
}: TripsViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(trips[0]?.id ?? null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const selectedTrip = trips.find((t) => t.id === selectedId) ?? trips[0] ?? null;

  const totalDistanceKm = trips.reduce((acc, t) => acc + t.distanceKm, 0);
  const totalDurationSec = trips.reduce((acc, t) => acc + t.durationSec, 0);
  const peakSpeedKmh = trips.reduce((acc, t) => Math.max(acc, t.maxSpeedKmh), 0);
  const totalEstFuel = trips.reduce((acc, t) => acc + t.estFuelLiters, 0);

  const handleSaveRename = (id: string) => {
    const trimmed = draftTitle.trim();
    if (trimmed) onRenameTrip(id, trimmed);
    setEditingId(null);
  };

  if (trips.length === 0) {
    return (
      <section className="max-w-3xl mx-auto py-14 text-center px-4">
        <div className="mx-auto w-12 h-12 rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] flex items-center justify-center mb-5 text-[#667085] dark:text-[#8B93A1]">
          <MapPin className="w-5 h-5" />
        </div>
        <h2 className="font-display text-3xl font-bold tracking-tight text-[#111318] dark:text-[#F5F7FA]">
          No recorded rides yet
        </h2>
        <p className="mt-2 text-sm text-[#475467] dark:text-[#8B93A1] max-w-md mx-auto leading-relaxed">
          Start a live GPS ride from the cockpit, or run a short simulated ride to preview route tracing, speed profiles, and GPX exports.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onStartSimulatedRide}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D91F26] hover:bg-[#BE1A20] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Try test ride
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4E7EC] dark:border-[#1E222B] pb-5">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#111318] dark:text-[#F5F7FA]">
            Ride log
          </h2>
          <p className="mt-1 text-sm text-[#667085] dark:text-[#8B93A1]">
            {trips.length} {trips.length === 1 ? 'trip' : 'trips'} recorded locally on this device
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportTripsCsv(trips)}
          className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] bg-white dark:bg-[#14171D] text-sm font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* 4-column summary KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4">
          <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Total distance</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#111318] dark:text-[#F5F7FA]">
            {convertDistance(totalDistanceKm, unit).toFixed(1)}{' '}
            <span className="text-base font-sans font-medium text-[#667085] dark:text-[#8B93A1]">
              {distanceUnitLabel(unit)}
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4">
          <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Total saddle time</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#111318] dark:text-[#F5F7FA]">
            {formatDuration(totalDurationSec)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4">
          <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Top recorded speed</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#111318] dark:text-[#F5F7FA]">
            {Math.round(convertSpeed(peakSpeedKmh, unit))}{' '}
            <span className="text-base font-sans font-medium text-[#667085] dark:text-[#8B93A1]">
              {speedUnitLabel(unit)}
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4">
          <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Est. fuel used</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#111318] dark:text-[#F5F7FA]">
            {totalEstFuel.toFixed(2)}{' '}
            <span className="text-base font-sans font-medium text-[#667085] dark:text-[#8B93A1]">
              L
            </span>
          </p>
        </div>
      </div>

      {/* Two-column layout: List + Selected Replay Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Rides list */}
        <div className="lg:col-span-5 rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] overflow-hidden">
          <div className="divide-y divide-[#E4E7EC] dark:divide-[#1E222B]">
            {trips.map((trip) => {
              const isSelected = selectedTrip?.id === trip.id;
              return (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(trip.id);
                    setConfirmDeleteId(null);
                  }}
                  className={`w-full text-left px-4 py-4 transition-colors min-h-[68px] ${
                    isSelected
                      ? 'bg-[#F2F4F7] dark:bg-[#1A1E27]'
                      : 'hover:bg-[#F9FAFB] dark:hover:bg-[#151820]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#111318] dark:text-[#F5F7FA] truncate">
                        {trip.title}
                      </p>
                      <p className="mt-1 text-xs text-[#667085] dark:text-[#8B93A1] flex flex-wrap items-center gap-x-1.5">
                        <span>{formatDateTime(trip.startedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{formatDuration(trip.durationSec)}</span>
                        {trip.simulated && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#B57B00] dark:text-[#E5A00D]">Simulated</span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-num text-sm font-semibold text-[#111318] dark:text-[#F5F7FA]">
                        {convertDistance(trip.distanceKm, unit).toFixed(2)} {distanceUnitLabel(unit)}
                      </p>
                      <p className="mt-0.5 font-mono-num text-xs text-[#667085] dark:text-[#8B93A1]">
                        {Math.round(convertSpeed(trip.avgSpeedKmh, unit))} avg
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Trip Detail */}
        {selectedTrip && (
          <div className="lg:col-span-7 rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                {editingId === selectedTrip.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveRename(selectedTrip.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="min-h-[40px] flex-1 max-w-xs rounded-lg border border-[#D0D5DD] dark:border-[#343B48] bg-white dark:bg-[#0D0F13] px-3 text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveRename(selectedTrip.id)}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-[#D91F26] text-white"
                      aria-label="Save title"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#D0D5DD] dark:border-[#343B48] text-[#475467] dark:text-[#8B93A1]"
                      aria-label="Cancel rename"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-2xl font-bold text-[#111318] dark:text-[#F5F7FA] truncate">
                      {selectedTrip.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(selectedTrip.id);
                        setDraftTitle(selectedTrip.title);
                      }}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-[#667085] hover:text-[#111318] dark:text-[#8B93A1] dark:hover:text-white transition-colors"
                      aria-label="Rename trip"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>
                )}
                <p className="mt-1 text-xs text-[#667085] dark:text-[#8B93A1]">
                  {formatDateTime(selectedTrip.startedAt)} · Odometer{' '}
                  <span className="font-mono-num">
                    {convertDistance(selectedTrip.startOdometerKm, unit).toFixed(1)} →{' '}
                    {convertDistance(selectedTrip.endOdometerKm, unit).toFixed(1)}{' '}
                    {distanceUnitLabel(unit)}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => exportTripGpx(selectedTrip)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] text-xs font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27] transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  GPX
                </button>
                {confirmDeleteId === selectedTrip.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteTrip(selectedTrip.id);
                      setConfirmDeleteId(null);
                      setSelectedId(null);
                    }}
                    className="min-h-[40px] px-3 py-2 rounded-lg bg-[#D91F26] text-white text-xs font-medium whitespace-nowrap"
                  >
                    Confirm delete
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedTrip.id)}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] text-[#667085] hover:text-[#D91F26] hover:border-[#D91F26]/50 transition-colors"
                    aria-label="Delete trip"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Key stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 pb-2 border-y border-[#E4E7EC] dark:border-[#1E222B]">
              <div>
                <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Distance</p>
                <p className="mt-0.5 font-mono-num text-base font-semibold text-[#111318] dark:text-[#F5F7FA]">
                  {convertDistance(selectedTrip.distanceKm, unit).toFixed(2)} {distanceUnitLabel(unit)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Moving time</p>
                <p className="mt-0.5 font-mono-num text-base font-semibold text-[#111318] dark:text-[#F5F7FA]">
                  {formatDuration(selectedTrip.movingSec)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Avg / Max</p>
                <p className="mt-0.5 font-mono-num text-base font-semibold text-[#111318] dark:text-[#F5F7FA]">
                  {Math.round(convertSpeed(selectedTrip.avgSpeedKmh, unit))} /{' '}
                  {Math.round(convertSpeed(selectedTrip.maxSpeedKmh, unit))}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Est. fuel</p>
                <p className="mt-0.5 font-mono-num text-base font-semibold text-[#111318] dark:text-[#F5F7FA]">
                  {selectedTrip.estFuelLiters.toFixed(2)} L
                </p>
              </div>
            </div>

            <RouteTrace
              points={selectedTrip.points}
              unit={unit}
              heightClass="h-56"
              emptyMessage="No GPS coordinates recorded for this trip."
            />

            <SpeedChart points={selectedTrip.points} unit={unit} />
          </div>
        )}
      </div>
    </div>
  );
}
