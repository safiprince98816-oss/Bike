import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'toolbar' | 'settings';
}

export function PWAInstallButton({ variant = 'toolbar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <span className="text-xs font-medium text-[#2E9E5B]">
          Installed on this device
        </span>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'settings'
            ? 'min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D91F26] hover:bg-[#BE1A20] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0'
            : 'min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] bg-white dark:bg-[#14171D] text-xs font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27] transition-colors whitespace-nowrap shrink-0'
        }
        title="Install app for offline use on your phone"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{variant === 'settings' ? 'Install app' : 'Install'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install app instructions"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl border border-[#E4E7EC] dark:border-[#262B35] bg-white dark:bg-[#111318] p-6 space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-2xl font-bold text-[#111318] dark:text-[#F5F7FA]">
                Install for offline riding
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-[#667085] hover:text-[#111318] dark:text-[#8B93A1] dark:hover:text-white"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-[#344054] dark:text-[#C4CBD6] leading-relaxed list-decimal list-inside">
                <li>Open this page in <strong>Safari</strong> on your iPhone or iPad.</li>
                <li>
                  Tap the <strong>Share</strong>{' '}
                  <Share className="inline w-3.5 h-3.5 -mt-0.5 text-[#D91F26]" /> button in the toolbar.
                </li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm text-[#344054] dark:text-[#C4CBD6] leading-relaxed">
                <div>
                  <p className="font-semibold text-[#111318] dark:text-[#F5F7FA]">Android (Chrome)</p>
                  <p className="mt-0.5 text-xs text-[#667085] dark:text-[#8B93A1]">
                    Open the shared app link in Chrome, tap the menu icon (⋮), then choose <strong>Add to Home screen</strong> or <strong>Install app</strong>.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#111318] dark:text-[#F5F7FA]">iPhone / iPad (Safari)</p>
                  <p className="mt-0.5 text-xs text-[#667085] dark:text-[#8B93A1]">
                    Open the shared app link in Safari, tap <strong>Share</strong>, then tap <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              </div>
            )}

            <p className="text-xs text-[#667085] dark:text-[#8B93A1] pt-2 border-t border-[#E4E7EC] dark:border-[#1E222B]">
              Once installed, GPS speed tracking, trips, fuel logs, and maintenance records work without mobile data.
            </p>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-lg bg-[#D91F26] hover:bg-[#BE1A20] text-white text-sm font-medium transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
