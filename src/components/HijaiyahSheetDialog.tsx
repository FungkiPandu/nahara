import { useEffect, useRef, useState } from 'react';
import { Volume2, X } from 'lucide-react';
import { HIJAIYAH_LETTERS } from '../data/hijaiyah';
import { playArabicAudio, type PlaybackSpeed } from '../lib/audioEngine';
import { useDialogLightDismiss } from '../lib/dialogUtils';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function HijaiyahSheetDialog({ open, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [filter, setFilter] = useState<'all' | 'breakers'>('all');
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  useDialogLightDismiss(dialogRef);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const items =
    filter === 'breakers' ? HIJAIYAH_LETTERS.filter((h) => h.isBreaker) : HIJAIYAH_LETTERS;

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="kamus-hijaiyah-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      className="w-[min(94vw,44rem)] max-h-[86dvh] rounded-2xl p-0 m-auto shadow-2xl overflow-hidden"
    >
      <div className="flex flex-col max-h-[86dvh]">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--nh-border)] bg-[var(--nh-surface)]">
          <div>
            <h1 id="kamus-hijaiyah-title" className="text-lg font-bold">
              Kamus Saku 28 Huruf Hijaiyah
            </h1>
            <p className="text-xs text-[var(--nh-muted)]">
              Bentuk Lepas • Awal • Tengah • Akhir beserta cara keluar suara (makhraj)
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Tutup Kamus Huruf"
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--nh-border)] flex items-center justify-center hover:bg-[var(--nh-surface-alt)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-[var(--nh-border)] bg-[var(--nh-surface-alt)] text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                filter === 'all'
                  ? 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)]'
                  : 'bg-[var(--nh-surface)] border border-[var(--nh-border)]'
              }`}
            >
              Semua (28)
            </button>
            <button
              type="button"
              onClick={() => setFilter('breakers')}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                filter === 'breakers'
                  ? 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)]'
                  : 'bg-[var(--nh-surface)] border border-[var(--nh-border)]'
              }`}
            >
              6 Huruf Pemutus
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 0.75 : 1))}
            className="px-3 py-1.5 rounded-lg font-semibold bg-[var(--nh-surface)] border border-[var(--nh-border)]"
          >
            Kecepatan Suara: {speed === 1 ? '1.0x Normal' : '0.75x Perlahan'}
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-3">
          {items.map((h) => (
            <div
              key={h.id}
              className="rounded-xl p-3.5 border border-[var(--nh-border)] bg-[var(--nh-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm">
                    {h.name} ({h.latinSound})
                  </span>
                  {h.isBreaker && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)] font-semibold">
                      Pemutus Kiri
                    </span>
                  )}
                  <span className="text-xs text-[var(--nh-muted)]">Unit {h.unitIntroduced}</span>
                </div>
                <p className="text-xs text-[var(--nh-muted)]">{h.makhrajTip}</p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3">
                <div
                  dir="rtl"
                  lang="ar"
                  className="grid grid-cols-4 gap-2 text-center bg-[var(--nh-surface-alt)] px-3 py-1.5 rounded-xl border border-[var(--nh-border)]"
                >
                  <div>
                    <span className="font-quran arabic-sheet-text block leading-tight">
                      {h.forms.isolated}
                    </span>
                    <span dir="ltr" className="text-[10px] text-[var(--nh-muted)] block">
                      Lepas
                    </span>
                  </div>
                  <div>
                    <span className="font-quran arabic-sheet-text block leading-tight">
                      {h.forms.initial}
                    </span>
                    <span dir="ltr" className="text-[10px] text-[var(--nh-muted)] block">
                      Awal
                    </span>
                  </div>
                  <div>
                    <span className="font-quran arabic-sheet-text block leading-tight">
                      {h.forms.medial}
                    </span>
                    <span dir="ltr" className="text-[10px] text-[var(--nh-muted)] block">
                      Tengah
                    </span>
                  </div>
                  <div>
                    <span className="font-quran arabic-sheet-text block leading-tight">
                      {h.forms.final}
                    </span>
                    <span dir="ltr" className="text-[10px] text-[var(--nh-muted)] block">
                      Akhir
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => playArabicAudio(h.audioSrc, h.letter, speed)}
                  aria-label={`Dengar huruf ${h.name}`}
                  className="min-w-[46px] min-h-[46px] rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] flex items-center justify-center shrink-0 active:scale-95"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </dialog>
  );
}
