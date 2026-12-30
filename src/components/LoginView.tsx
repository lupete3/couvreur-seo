import {useState} from 'react';
import {Check, ShieldCheck} from 'lucide-react';
import {PWAInstallButton} from './PWAControls';

interface LoginViewProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

const FEATURES = [
  'Portefeuille multi-clients dédié aux couvreurs en France',
  'Audit fiche Google Business Profile & annuaires NAP français',
  'Liens directs d’avis Google, QR codes imprimables & relances SMS/WhatsApp',
  'Assistant de réponse aux avis & Google Posts saisonniers',
];

export function LoginView({onSignIn, error}: LoginViewProps) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      await onSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col lg:grid lg:grid-cols-12">
      {/* Colonne gauche éditoriale */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-16 bg-white border-b lg:border-b-0 lg:border-r border-[#E2E8F0]">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/toitlocal_app_icon_1798617947036.jpg"
              alt="Logo ToitLocal"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border border-[#E2E8F0]"
            />
            <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
              ToitLocal
            </span>
          </div>
          <div className="sm:hidden">
            <PWAInstallButton compact />
          </div>
        </div>

        <div className="my-12 lg:my-0 max-w-xl">
          <p className="text-sm font-medium text-[#1E3A5F]">
            SEO local & réputation Google Maps · France
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#0F172A] leading-[1.12] mt-3 [text-wrap:balance]">
            Pilotez la visibilité locale de vos couvreurs sans abonnement.
          </h1>
          <p className="text-[15px] leading-relaxed text-[#475569] mt-4 max-w-lg">
            Conçu pour les freelances qui accompagnent plusieurs artisans de couverture : audits Google Maps, cohérence NAP française, collecte d’avis par QR code et rapports clients prêts à imprimer.
          </p>

          <ul className="mt-7 space-y-3">
            {FEATURES.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-[#0F172A]">
                <Check className="w-4 h-4 text-[#1E3A5F] mt-0.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-9 flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="button"
              onClick={() => void handleClick()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#152B47] disabled:opacity-60 transition-colors min-h-[44px] whitespace-nowrap cursor-pointer"
            >
              <svg className="w-4 h-4 bg-white rounded-sm p-0.5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              {loading ? 'Connexion en cours…' : 'Continuer avec Google'}
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
          </div>

          {error && (
            <p className="mt-4 text-sm text-[#DC2626]" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <ShieldCheck className="w-4 h-4 shrink-0 text-[#475569]" />
          <span>Vos clients et audits sont synchronisés de façon privée sur votre compte.</span>
        </div>
      </div>

      {/* Colonne droite visuelle */}
      <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-screen bg-[#1E3A5F] overflow-hidden">
        <img
          src="/src/assets/images/login_roofing_editorial_1798617947842.jpg"
          alt="Toitures françaises en ardoise et zinc au petit matin"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/35 to-transparent" />
        <div className="relative z-10 h-full flex flex-col justify-end p-6 sm:p-10 lg:p-14 text-white">
          <div className="max-w-md border-t border-white/25 pt-5">
            <p className="font-display text-lg font-semibold leading-snug">
              Web sur ordinateur + installable sur Android
            </p>
            <p className="text-sm text-white/85 mt-1.5 leading-relaxed">
              Préparez vos audits SEO et rapports mensuels sur grand écran, puis ouvrez le QR code d’avis ou les relances WhatsApp directement en rendez-vous chantier.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
