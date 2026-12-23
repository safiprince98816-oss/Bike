import { ChangeEvent, useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { AppData, BikeSettings } from '../types';
import { exportBackupJson } from '../utils/export';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: BikeSettings;
  appData: AppData;
  onUpdateSettings: (patch: Partial<BikeSettings>) => void;
  onResetTrip: (slot: 'A' | 'B') => void;
  onImportBackup: (data: AppData) => void;
}

export function SettingsModal({
  open,
  onClose,
  settings,
  appData,
  onUpdateSettings,
  onResetTrip,
  onImportBackup,
}: SettingsModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  if (!open) return null;

  const handleImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (parsed && parsed.settings && Array.isArray(parsed.trips)) {
          onImportBackup(parsed);
          setImportStatus('Backup restored.');
        } else {
          setImportStatus('Invalid backup file format.');
        }
      } catch {
        setImportStatus('Could not read JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bike and gauge settings"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[#E4E7EC] dark:border-[#262B35] bg-white dark:bg-[#111318] p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E4E7EC] dark:border-[#1E222B]">
          <h2 className="font-display text-2xl font-bold text-[#111318] dark:text-[#F5F7FA]">
            Bike &amp; gauge settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#667085] hover:text-[#111318] dark:text-[#8B93A1] dark:hover:text-white"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
              Bike label
            </span>
            <input
              type="text"
              value={settings.bikeLabel}
              onChange={(e) => onUpdateSettings({ bikeLabel: e.target.value })}
              className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
                Current odometer (km)
              </span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={settings.odometerKm}
                onChange={(e) =>
                  onUpdateSettings({ odometerKm: Math.max(0, parseFloat(e.target.value) || 0) })
                }
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 font-mono-num text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
                Target mileage (km/L)
              </span>
              <input
                type="number"
                step="1"
                min="20"
                max="120"
                value={settings.targetEfficiencyKmPerL}
                onChange={(e) =>
                  onUpdateSettings({
                    targetEfficiencyKmPerL: Math.max(20, parseFloat(e.target.value) || 60),
                  })
                }
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 font-mono-num text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
                Tank capacity (L)
              </span>
              <input
                type="number"
                step="0.1"
                min="1"
                value={settings.tankCapacityLiters}
                onChange={(e) =>
                  onUpdateSettings({
                    tankCapacityLiters: Math.max(1, parseFloat(e.target.value) || 8.5),
                  })
                }
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 font-mono-num text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
                Reserve fuel (L)
              </span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={settings.reserveLiters}
                onChange={(e) =>
                  onUpdateSettings({
                    reserveLiters: Math.max(0, parseFloat(e.target.value) || 1.0),
                  })
                }
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 font-mono-num text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
                Currency symbol
              </span>
              <input
                type="text"
                maxLength={5}
                value={settings.currency}
                onChange={(e) => onUpdateSettings({ currency: e.target.value || 'Rs' })}
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
                Default fuel price / L
              </span>
              <input
                type="number"
                step="1"
                min="0"
                value={settings.defaultFuelPrice}
                onChange={(e) =>
                  onUpdateSettings({ defaultFuelPrice: Math.max(0, parseFloat(e.target.value) || 0) })
                }
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 font-mono-num text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
              />
            </label>
          </div>

          {/* Speed Alert */}
          <div className="pt-3 border-t border-[#E4E7EC] dark:border-[#1E222B] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#111318] dark:text-[#F5F7FA]">
                Speed alert threshold
              </span>
              <span className="font-mono-num text-sm font-semibold text-[#D91F26]">
                {settings.speedAlertKmh} km/h
              </span>
            </div>
            <input
              type="range"
              min="30"
              max="110"
              step="5"
              value={settings.speedAlertKmh}
              onChange={(e) => onUpdateSettings({ speedAlertKmh: Number(e.target.value) })}
              className="w-full accent-[#D91F26]"
            />
            <div className="flex flex-wrap gap-5">
              <label className="flex items-center gap-2 text-sm text-[#344054] dark:text-[#C4CBD6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.speedAlertEnabled}
                  onChange={(e) => onUpdateSettings({ speedAlertEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#D91F26]"
                />
                Show dial warning
              </label>
              <label className="flex items-center gap-2 text-sm text-[#344054] dark:text-[#C4CBD6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.soundAlertEnabled}
                  onChange={(e) => onUpdateSettings({ soundAlertEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#D91F26]"
                />
                Play alert chime
              </label>
            </div>
          </div>

          {/* Trip meters reset */}
          <div className="pt-3 border-t border-[#E4E7EC] dark:border-[#1E222B] flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-[#475467] dark:text-[#9AA3B2]">Reset trip meters</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onResetTrip('A')}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] text-xs font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Trip A ({settings.tripAKm.toFixed(1)})
              </button>
              <button
                type="button"
                onClick={() => onResetTrip('B')}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] text-xs font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Trip B ({settings.tripBKm.toFixed(1)})
              </button>
            </div>
          </div>

          {/* Install on phone */}
          <div className="pt-3 border-t border-[#E4E7EC] dark:border-[#1E222B] flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-[#111318] dark:text-[#F5F7FA]">
                Install for offline use
              </p>
              <p className="text-xs text-[#667085] dark:text-[#8B93A1]">
                Save to your phone home screen for full offline GPS riding
              </p>
            </div>
            <PWAInstallButton variant="settings" />
          </div>

          {/* Backup & restore */}
          <div className="pt-3 border-t border-[#E4E7EC] dark:border-[#1E222B] flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-[#475467] dark:text-[#9AA3B2]">Local data backup</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => exportBackupJson(appData)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] text-xs font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27]"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] text-xs font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27]"
              >
                <Upload className="w-3.5 h-3.5" />
                Import
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                onChange={handleImport}
                className="hidden"
              />
            </div>
            {importStatus && (
              <p className="w-full text-right text-xs text-[#667085] dark:text-[#8B93A1]">
                {importStatus}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
