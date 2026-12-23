import { FormEvent, useState } from 'react';
import { Check, Plus, Trash2, Wrench } from 'lucide-react';
import { BikeSettings, ServiceItem, ServiceLogEntry } from '../types';
import { formatShortDate } from '../utils/geo';

interface ServiceViewProps {
  serviceItems: ServiceItem[];
  serviceLogs: ServiceLogEntry[];
  settings: BikeSettings;
  onCompleteService: (itemId: string, cost: number, notes: string) => void;
  onAddServiceItem: (name: string, intervalKm: number, notes: string) => void;
  onDeleteServiceItem: (id: string) => void;
}

export function ServiceView({
  serviceItems,
  serviceLogs,
  settings,
  onCompleteService,
  onAddServiceItem,
  onDeleteServiceItem,
}: ServiceViewProps) {
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [logCost, setLogCost] = useState('');
  const [logNotes, setLogNotes] = useState('');

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newInterval, setNewInterval] = useState('1000');
  const [newNotes, setNewNotes] = useState('');

  const statuses = serviceItems.map((item) => {
    const drivenSince = Math.max(0, settings.odometerKm - item.lastDoneOdometerKm);
    const remainingKm = item.intervalKm - drivenSince;
    const progressPct = Math.max(0, Math.min(100, (drivenSince / Math.max(1, item.intervalKm)) * 100));
    const state: 'overdue' | 'due_soon' | 'ok' =
      remainingKm <= 0 ? 'overdue' : remainingKm <= Math.min(200, item.intervalKm * 0.2) ? 'due_soon' : 'ok';
    return { item, drivenSince, remainingKm, progressPct, state };
  });

  const overdueCount = statuses.filter((s) => s.state === 'overdue').length;
  const dueSoonCount = statuses.filter((s) => s.state === 'due_soon').length;

  const handleConfirmComplete = (e: FormEvent, itemId: string) => {
    e.preventDefault();
    const cost = parseFloat(logCost) || 0;
    onCompleteService(itemId, cost, logNotes.trim());
    setCompletingId(null);
    setLogCost('');
    setLogNotes('');
  };

  const handleAddItem = (e: FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    const interval = parseInt(newInterval, 10);
    if (!name || Number.isNaN(interval) || interval < 100) return;
    onAddServiceItem(name, interval, newNotes.trim());
    setNewName('');
    setNewInterval('1000');
    setNewNotes('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4E7EC] dark:border-[#1E222B] pb-5">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#111318] dark:text-[#F5F7FA]">
            Maintenance schedule
          </h2>
          <p className="mt-1 text-sm text-[#667085] dark:text-[#8B93A1]">
            Odometer <span className="font-mono-num">{settings.odometerKm.toFixed(1)} km</span>
            {overdueCount > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-[#D91F26] font-medium">{overdueCount} overdue</span>
              </>
            )}
            {dueSoonCount > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-[#B57B00] dark:text-[#E5A00D] font-medium">
                  {dueSoonCount} due soon
                </span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] bg-white dark:bg-[#14171D] text-sm font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add task
        </button>
      </div>

      {/* Optional Add Task Panel */}
      {showAddForm && (
        <form
          onSubmit={handleAddItem}
          className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
        >
          <label className="sm:col-span-4 block">
            <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
              Service task
            </span>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Clutch plate check"
              className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
              required
            />
          </label>
          <label className="sm:col-span-2 block">
            <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
              Interval (km)
            </span>
            <input
              type="number"
              min="100"
              step="100"
              value={newInterval}
              onChange={(e) => setNewInterval(e.target.value)}
              className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 font-mono-num text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
              required
            />
          </label>
          <label className="sm:col-span-4 block">
            <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
              Notes (optional)
            </span>
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Recommended oil or mechanic note"
              className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
            />
          </label>
          <div className="sm:col-span-2 flex gap-2">
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-lg bg-[#D91F26] hover:bg-[#BE1A20] text-white text-sm font-medium transition-colors"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {/* Service Interval Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {statuses.map(({ item, drivenSince, remainingKm, progressPct, state }) => {
          const isCompleting = completingId === item.id;
          return (
            <div
              key={item.id}
              className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-[#111318] dark:text-[#F5F7FA]">
                      {item.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#667085] dark:text-[#8B93A1]">
                      Every <span className="font-mono-num">{item.intervalKm.toLocaleString()} km</span>
                      {item.lastDoneDate && (
                        <>
                          <span aria-hidden="true"> · </span>
                          Last {formatShortDate(item.lastDoneDate)}
                        </>
                      )}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      state === 'overdue'
                        ? 'text-[#D91F26]'
                        : state === 'due_soon'
                        ? 'text-[#B57B00] dark:text-[#E5A00D]'
                        : 'text-[#2E9E5B]'
                    }`}
                  >
                    {state === 'overdue'
                      ? `Overdue ${Math.abs(Math.round(remainingKm))} km`
                      : state === 'due_soon'
                      ? `Due in ${Math.round(remainingKm)} km`
                      : `${Math.round(remainingKm)} km left`}
                  </span>
                </div>

                {item.notes && (
                  <p className="mt-2.5 text-xs text-[#475467] dark:text-[#9AA3B2] leading-relaxed">
                    {item.notes}
                  </p>
                )}

                <div className="mt-4">
                  <div className="h-2 w-full rounded-full bg-[#EAECF0] dark:bg-[#1E222B] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        state === 'overdue'
                          ? 'bg-[#D91F26]'
                          : state === 'due_soon'
                          ? 'bg-[#E5A00D]'
                          : 'bg-[#2E9E5B]'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono-num text-[#667085] dark:text-[#8B93A1]">
                    <span>{Math.round(drivenSince)} km driven</span>
                    <span>Next at {Math.round(item.lastDoneOdometerKm + item.intervalKm)} km</span>
                  </div>
                </div>
              </div>

              {isCompleting ? (
                <form
                  onSubmit={(e) => handleConfirmComplete(e, item.id)}
                  className="pt-3 border-t border-[#E4E7EC] dark:border-[#1E222B] space-y-2.5"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={logCost}
                      onChange={(e) => setLogCost(e.target.value)}
                      placeholder={`Cost (${settings.currency})`}
                      className="min-h-[40px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 font-mono-num text-xs text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
                    />
                    <input
                      type="text"
                      value={logNotes}
                      onChange={(e) => setLogNotes(e.target.value)}
                      placeholder="Workshop / note"
                      className="min-h-[40px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 text-xs text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setCompletingId(null)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#475467] dark:text-[#9AA3B2] hover:text-[#111318] dark:hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D91F26] text-white text-xs font-medium"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Confirm done
                    </button>
                  </div>
                </form>
              ) : (
                <div className="pt-3 border-t border-[#E4E7EC] dark:border-[#1E222B] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => onDeleteServiceItem(item.id)}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-[#667085] hover:text-[#D91F26] transition-colors"
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCompletingId(item.id);
                      setLogCost('');
                      setLogNotes('');
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] text-xs font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27] transition-colors whitespace-nowrap"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Mark done
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Service History Log */}
      <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E4E7EC] dark:border-[#1E222B]">
          <h3 className="text-sm font-semibold text-[#111318] dark:text-[#F5F7FA]">
            Completed service log
          </h3>
        </div>
        {serviceLogs.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-[#667085] dark:text-[#8B93A1]">
            No completed services recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E4E7EC] dark:divide-[#1E222B]">
            {serviceLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-medium text-[#111318] dark:text-[#F5F7FA]">
                    {log.serviceName}
                  </p>
                  <p className="text-xs text-[#667085] dark:text-[#8B93A1]">
                    {formatShortDate(log.date)} ·{' '}
                    <span className="font-mono-num">{log.odometerKm.toFixed(1)} km</span>
                    {log.notes ? ` · ${log.notes}` : ''}
                  </p>
                </div>
                <span className="font-mono-num font-semibold text-[#111318] dark:text-[#F5F7FA]">
                  {log.cost > 0 ? `${settings.currency} ${Math.round(log.cost).toLocaleString()}` : 'Logged'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
