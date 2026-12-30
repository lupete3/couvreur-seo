import {useState} from 'react';
import {Download, WifiOff, X} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

export function PWAInstallButton({compact = false}: {compact?: boolean}) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-2 text-xs font-medium min-h-[40px]' : 'px-3.5 py-2 text-sm font-medium w-full'
        }`}
      >
        <Download className="w-4 h-4 text-[#1E3A5F]" />
        Installer sur Android
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 py-2 text-xs font-medium min-h-[40px]' : 'px-3.5 py-2 text-sm font-medium w-full'
          }`}
        >
          <Download className="w-4 h-4 text-[#1E3A5F]" />
          Installer l’app
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white border border-[#E2E8F0] p-6">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-base font-semibold text-[#0F172A]">
                  Installer sur iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fermer"
                  className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-[#475569] list-decimal list-inside">
                <li>Touchez le bouton <strong>Partager</strong> dans Safari.</li>
                <li>Faites défiler et choisissez <strong>Sur l’écran d’accueil</strong>.</li>
                <li>Validez en touchant <strong>Ajouter</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#1E3A5F] py-2.5 text-sm font-medium text-white hover:bg-[#152B47] cursor-pointer"
              >
                Compris
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-4 right-4 sm:right-auto z-50 inline-flex items-center gap-2 rounded-lg bg-[#D97706] px-3.5 py-2 text-xs font-medium text-white shadow-md no-print">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Mode hors-ligne — consultation des données en cache.</span>
    </div>
  );
}
