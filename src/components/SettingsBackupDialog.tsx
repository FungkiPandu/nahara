import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Upload, X } from 'lucide-react';
import type { UserProfile } from '../db/database';
import { updateDisplayPreferences } from '../db/gamificationActions';
import {
  buildBackupPayload,
  exportProgressCode,
  importProgressCode,
  restoreFromJsonString,
} from '../lib/progressBackup';
import { useDialogLightDismiss } from '../lib/dialogUtils';
import type {
  ArabicFontScale,
  ColorSchemePreference,
  ThemePalette,
} from '../types/curriculum';

interface Props {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
}

export function SettingsBackupDialog({ open, onClose, profile }: Props) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [copiedCode, setCopiedCode] = useState(false);
  const [pasteCode, setPasteCode] = useState('');
  const [backupNotice, setBackupNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useDialogLightDismiss(dialogRef);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setBackupNotice(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleCopyTransferCode = async () => {
    try {
      const code = await exportProgressCode();
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setBackupNotice({
        type: 'ok',
        text: 'Kode Pindah Browser berhasil disalin! Tempelkan di browser lain atau simpan di catatan WhatsApp Anda.',
      });
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      const code = await exportProgressCode();
      setPasteCode(code);
      setBackupNotice({
        type: 'ok',
        text: 'Kode Pindah Browser ditampilkan di kotak bawah — silakan salin teksnya.',
      });
    }
  };

  const handleRestoreCode = async () => {
    if (!pasteCode.trim()) return;
    try {
      const res = await importProgressCode(pasteCode);
      setPasteCode('');
      setBackupNotice({
        type: 'ok',
        text: `Alhamdulillah! Progres berhasil dipulihkan (${res.restoredLessons} unit lulus, ${res.restoredLanterns} lentera menyala).`,
      });
    } catch (err) {
      setBackupNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memulihkan kode.',
      });
    }
  };

  const handleDownloadJson = async () => {
    const payload = await buildBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nahara-cadangan-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice({
      type: 'ok',
      text: 'File cadangan berhasil diunduh ke perangkat Anda.',
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await restoreFromJsonString(text);
      setBackupNotice({
        type: 'ok',
        text: `Cadangan berhasil dimuat (${res.restoredLessons} unit lulus, ${res.restoredLanterns} lentera menyala).`,
      });
    } catch (err) {
      setBackupNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'File cadangan tidak valid.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const palettes: Array<{ id: ThemePalette; title: string; desc: string }> = [
    { id: 'zamrud', title: 'Mushaf Zamrud', desc: 'Kertas gading teduh & hijau zamrud' },
    { id: 'oasis', title: 'Oasis Modern', desc: 'Sejuk bersih & biru langit fokus' },
    { id: 'zaitun', title: 'Pasir & Zaitun', desc: 'Hangat membumi & hijau zaitun' },
  ];

  const scales: Array<{ id: ArabicFontScale; label: string }> = [
    { id: 'normal', label: 'Normal' },
    { id: 'large', label: 'Besar' },
    { id: 'elderly', label: 'Ekstra Besar (Ramah Lansia)' },
  ];

  const schemes: Array<{ id: ColorSchemePreference; label: string }> = [
    { id: 'system', label: 'Otomatis Perangkat' },
    { id: 'light', label: 'Mode Siang' },
    { id: 'dark', label: 'Mode Malam' },
  ];

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="pengaturan-nahara-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      className="w-[min(94vw,36rem)] max-h-[88dvh] rounded-2xl p-0 m-auto shadow-2xl overflow-hidden"
    >
      <div className="flex flex-col max-h-[88dvh]">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--nh-border)]">
          <h1 id="pengaturan-nahara-title" className="text-lg font-bold">
            Kenyamanan Tampilan & Cadangan Progres
          </h1>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Tutup Pengaturan"
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--nh-border)] flex items-center justify-center hover:bg-[var(--nh-surface-alt)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-6">
          {/* Ukuran Huruf Arab */}
          <div className="space-y-2.5">
            <label className="text-sm font-bold block">Ukuran Tulisan Al-Qur'an</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {scales.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => updateDisplayPreferences({ arabicFontScale: sc.id })}
                  className={`min-h-[46px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                    profile.arabicFontScale === sc.id
                      ? 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] border-[var(--nh-brand)]'
                      : 'bg-[var(--nh-surface)] border-[var(--nh-border)]'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
            <div className="rounded-xl p-3 bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] text-center">
              <span dir="rtl" lang="ar" className="font-quran arabic-word-text block">
                مَٰلِكِ • نُوحِيهَا
              </span>
            </div>
          </div>

          {/* 3 Pilihan Tema */}
          <div className="space-y-2.5">
            <label className="text-sm font-bold block">Nuansa Warna Aplikasi</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {palettes.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateDisplayPreferences({ palette: p.id })}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    profile.palette === p.id
                      ? 'border-[var(--nh-brand)] bg-[var(--nh-brand-soft)]'
                      : 'border-[var(--nh-border)] bg-[var(--nh-surface)]'
                  }`}
                >
                  <div className="text-xs font-bold">{p.title}</div>
                  <div className="text-[11px] text-[var(--nh-muted)] mt-0.5">{p.desc}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              {schemes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => updateDisplayPreferences({ colorScheme: s.id })}
                  className={`min-h-[42px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                    profile.colorScheme === s.id
                      ? 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] border-[var(--nh-brand)]'
                      : 'bg-[var(--nh-surface)] border-[var(--nh-border)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Target Istiqomah Harian */}
          <div className="space-y-2">
            <label className="text-sm font-bold block">Target Latihan Istiqomah Harian</label>
            <div className="grid grid-cols-3 gap-2">
              {([3, 5, 10] as const).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => updateDisplayPreferences({ dailyGoalMinutes: mins })}
                  className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                    profile.dailyGoalMinutes === mins
                      ? 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] border-[var(--nh-brand)]'
                      : 'bg-[var(--nh-surface)] border-[var(--nh-border)]'
                  }`}
                >
                  {mins} Menit / Hari
                </button>
              ))}
            </div>
          </div>

          {/* Kode Pindah Browser & Backup */}
          <div className="space-y-3 pt-2 border-t border-[var(--nh-border)]">
            <div>
              <h2 className="text-sm font-bold">Simpan atau Pindahkan Progres Belajar</h2>
              <p className="text-xs text-[var(--nh-muted)] mt-0.5">
                Progres otomatis tersimpan di browser ini. Jika ingin pindah ke HP lain, laptop, atau ikon layar utama iPhone, salin kode di bawah ini:
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyTransferCode}
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedCode ? 'Kode Tersalin!' : 'Salin Kode Pindah Browser'}
              </button>

              <button
                type="button"
                onClick={handleDownloadJson}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface)] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                Unduh File
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface)] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Upload className="w-4 h-4" />
                Muat File
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={pasteCode}
                onChange={(e) => setPasteCode(e.target.value)}
                placeholder="Tempel Kode Pindah Browser (NAHARA1:...) di sini"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] text-xs"
              />
              <button
                type="button"
                onClick={handleRestoreCode}
                disabled={!pasteCode.trim()}
                className="px-3.5 py-2 rounded-xl border border-[var(--nh-brand)] text-[var(--nh-brand)] text-xs font-bold disabled:opacity-40"
              >
                Pulihkan
              </button>
            </div>

            {backupNotice && (
              <div
                className={`p-3 rounded-xl text-xs font-medium border ${
                  backupNotice.type === 'ok'
                    ? 'bg-[var(--nh-brand-soft)] text-[var(--nh-fg)] border-[var(--nh-brand)]'
                    : 'bg-red-500/10 text-red-600 dark:text-red-300 border-red-500/40'
                }`}
              >
                {backupNotice.text}
              </div>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
