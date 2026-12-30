import {useEffect, useMemo, useState} from 'react';
import QRCode from 'qrcode';
import {Check, Copy, Download, ExternalLink, Mail, MessageCircle, MessageSquare, Printer} from 'lucide-react';
import type {RooferClient} from '../types';
import {buildGoogleReviewUrl, buildReviewTemplates} from '../lib/roofingPresets';

interface CollectSectionProps {
  client: RooferClient;
  onEditClient: () => void;
}

export function CollectSection({client, onEditClient}: CollectSectionProps) {
  const reviewUrl = useMemo(() => buildGoogleReviewUrl(client.placeId), [client.placeId]);
  const templates = useMemo(() => buildReviewTemplates(client), [client]);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!reviewUrl) {
      setQrDataUrl('');
      setQrSvg('');
      return;
    }

    let cancelled = false;
    void QRCode.toDataURL(reviewUrl, {
      width: 512,
      margin: 2,
      color: {dark: '#0F172A', light: '#FFFFFF'},
    }).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });

    void QRCode.toString(reviewUrl, {
      type: 'svg',
      margin: 2,
      color: {dark: '#0F172A', light: '#FFFFFF'},
    }).then((svg) => {
      if (!cancelled) setQrSvg(svg);
    });

    return () => {
      cancelled = true;
    };
  }, [reviewUrl]);

  const copyText = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const downloadPng = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `qr-avis-${client.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
  };

  const downloadSvg = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], {type: 'image/svg+xml;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qr-avis-${client.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const smsHref = `sms:?&body=${encodeURIComponent(templates.sms)}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(templates.whatsapp)}`;
  const mailHref = `mailto:?subject=${encodeURIComponent(templates.emailSubject)}&body=${encodeURIComponent(templates.emailBody)}`;

  if (!reviewUrl) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center">
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
          Place ID Google manquant
        </h3>
        <p className="text-sm text-[#475569] mt-2 max-w-md mx-auto">
          Associez la fiche Google Maps de <strong>{client.name}</strong> (via la recherche intégrée) pour générer automatiquement son lien direct d’avis et son QR code imprimable.
        </p>
        <button
          type="button"
          onClick={onEditClient}
          className="mt-5 px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#152B47] cursor-pointer min-h-[44px]"
        >
          Associer la fiche Google Maps
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Colonne QR Code imprimable */}
      <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-6 text-center print-full">
        <p className="text-xs font-medium text-[#1E3A5F]">Carte QR code prête pour devis & camions</p>
        <h3 className="font-display text-xl font-bold text-[#0F172A] mt-1">{client.name}</h3>
        <p className="text-xs text-[#64748B] mt-0.5">
          Scannez pour laisser un avis Google sur notre intervention à {client.city}
        </p>

        <div className="my-5 inline-flex items-center justify-center p-3 bg-white border border-[#E2E8F0] rounded-xl">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code avis Google pour ${client.name}`}
              className="w-52 h-52 object-contain"
            />
          ) : (
            <div className="w-52 h-52 bg-[#F1F5F9] rounded-lg animate-pulse" />
          )}
        </div>

        <div className="flex flex-wrap justify-center gap-2 no-print">
          <button
            type="button"
            onClick={downloadPng}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#152B47] cursor-pointer min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" />
            PNG
          </button>
          <button
            type="button"
            onClick={downloadSvg}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-[#0F172A] text-xs font-medium hover:bg-[#F1F5F9] cursor-pointer min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" />
            SVG (print)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-[#0F172A] text-xs font-medium hover:bg-[#F1F5F9] cursor-pointer min-h-[40px]"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimer
          </button>
        </div>
      </section>

      {/* Colonne lien direct + relances SMS/WhatsApp/Email */}
      <div className="lg:col-span-7 space-y-5 no-print">
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">
            Lien direct d’avis Google
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Ouvre directement la fenêtre « Écrire un avis » sur téléphone ou ordinateur.
          </p>
          <div className="mt-3 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={reviewUrl}
              className="flex-1 px-3 py-2.5 text-xs font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg text-[#0F172A]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void copyText('link', reviewUrl)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#152B47] cursor-pointer whitespace-nowrap min-h-[42px]"
              >
                {copiedKey === 'link' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedKey === 'link' ? 'Copié' : 'Copier'}
              </button>
              <a
                href={reviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center px-3 py-2.5 rounded-lg border border-[#CBD5E1] text-[#1E3A5F] hover:bg-[#F1F5F9] min-h-[42px]"
                aria-label="Tester le lien Google"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        </section>

        {/* Modèle SMS */}
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#0F172A] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#1E3A5F]" />
              Message SMS (après fin de chantier)
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void copyText('sms', templates.sms)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-medium hover:bg-[#F1F5F9] cursor-pointer"
              >
                {copiedKey === 'sms' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'sms' ? 'Copié' : 'Copier'}
              </button>
              <a
                href={smsHref}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EEF3F8] text-[#1E3A5F] text-xs font-semibold hover:bg-[#DCE7F2]"
              >
                Ouvrir SMS
              </a>
            </div>
          </div>
          <p className="text-sm text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 leading-relaxed">
            {templates.sms}
          </p>
        </section>

        {/* Modèle WhatsApp */}
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#0F172A] flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#16A34A]" />
              Message WhatsApp
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void copyText('wa', templates.whatsapp)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-medium hover:bg-[#F1F5F9] cursor-pointer"
              >
                {copiedKey === 'wa' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'wa' ? 'Copié' : 'Copier'}
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EEF3F8] text-[#1E3A5F] text-xs font-semibold hover:bg-[#DCE7F2]"
              >
                WhatsApp
              </a>
            </div>
          </div>
          <p className="text-sm text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 whitespace-pre-line leading-relaxed">
            {templates.whatsapp}
          </p>
        </section>

        {/* Modèle Email */}
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#0F172A] flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#1E3A5F]" />
              Email de suivi post-chantier
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void copyText('email', `${templates.emailSubject}\n\n${templates.emailBody}`)
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-medium hover:bg-[#F1F5F9] cursor-pointer"
              >
                {copiedKey === 'email' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'email' ? 'Copié' : 'Copier'}
              </button>
              <a
                href={mailHref}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EEF3F8] text-[#1E3A5F] text-xs font-semibold hover:bg-[#DCE7F2]"
              >
                Ouvrir email
              </a>
            </div>
          </div>
          <div className="text-sm text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 space-y-2 leading-relaxed">
            <p className="text-xs font-medium text-[#0F172A]">Objet : {templates.emailSubject}</p>
            <p className="whitespace-pre-line">{templates.emailBody}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
