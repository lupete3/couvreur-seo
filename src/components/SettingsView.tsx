import {useState} from 'react';
import {Check, LogOut} from 'lucide-react';
import type {UserProfile} from '../types';
import {PWAInstallButton} from './PWAControls';

interface SettingsViewProps {
  profile: UserProfile | null;
  onSaveProfile: (updates: {
    displayName: string;
    agencyName: string;
    email: string;
    phone: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsView({profile, onSaveProfile, onSignOut}: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [agencyName, setAgencyName] = useState(profile?.agencyName ?? '');
  const [email, setEmail] = useState(profile?.email ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await onSaveProfile({
        displayName: displayName.trim(),
        agencyName: agencyName.trim() || 'ToitLocal Freelance',
        email: email.trim(),
        phone: phone.trim(),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Identité marque blanche (rapports clients)
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Ces informations apparaissent en haut des rapports PDF exportés pour vos couvreurs.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">
              Nom d’agence / activité freelance
            </label>
            <input
              type="text"
              value={agencyName}
              onChange={(e) => setAgencyName(e.target.value)}
              placeholder="Ex. : Studio Local BTP"
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">
              Votre nom complet
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">Email de contact</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">Téléphone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="06 00 00 00 00"
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg tabular-nums"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
              <Check className="w-4 h-4" />
              Enregistré
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#152B47] disabled:opacity-60 cursor-pointer min-h-[42px]"
          >
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>

      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Application mobile (PWA)
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Installez ToitLocal sur l’écran d’accueil de votre téléphone Android ou iPhone pour ouvrir vos QR codes et modèles SMS en un geste.
          </p>
        </div>
        <div className="max-w-xs">
          <PWAInstallButton />
        </div>
      </section>

      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 flex items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">Session</h3>
          <p className="text-xs text-[#64748B] mt-0.5">Connecté en tant que {profile?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#CBD5E1] text-sm font-medium text-[#DC2626] hover:bg-red-50 cursor-pointer min-h-[40px]"
        >
          <LogOut className="w-4 h-4" />
          Déconnexion
        </button>
      </section>
    </div>
  );
}
