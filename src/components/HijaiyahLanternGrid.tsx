import { useState } from 'react';
import { Sparkles, Volume2 } from 'lucide-react';
import { HIJAIYAH_LETTERS } from '../data/hijaiyah';
import type { LetterStat } from '../db/database';
import { playArabicAudio } from '../lib/audioEngine';

interface Props {
  letterStats: LetterStat[];
}

export function HijaiyahLanternGrid({ letterStats }: Props) {
  const [selectedChar, setSelectedChar] = useState<string | null>(null);
  const statMap = new Map(letterStats.map((s) => [s.letter, s]));

  const goldCount = letterStats.filter((s) => s.lanternLevel === 3).length;
  const litCount = letterStats.filter((s) => s.lanternLevel >= 2).length;
  const selectedInfo = HIJAIYAH_LETTERS.find((h) => h.letter === selectedChar) ?? null;
  const selectedStat = selectedChar ? statMap.get(selectedChar) : undefined;

  return (
    <section className="rounded-2xl p-4 sm:p-5 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--nh-lantern)]" />
            Taman 28 Lentera Hijaiyah
          </h2>
          <p className="text-xs text-[var(--nh-muted)]">
            Ketuk huruf untuk mendengar bunyi & melihat penguasaan bentuk sambungnya.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="px-2.5 py-1 rounded-full bg-[var(--nh-brand-soft)] text-[var(--nh-brand)]">
            {litCount}/28 Menyala
          </span>
          {goldCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)]">
              ✦ {goldCount} Emas
            </span>
          )}
        </div>
      </div>

      <div dir="rtl" className="grid grid-cols-7 gap-2">
        {HIJAIYAH_LETTERS.map((item) => {
          const level = statMap.get(item.letter)?.lanternLevel ?? 0;
          const isSelected = selectedChar === item.letter;

          let toneClass =
            'bg-[var(--nh-surface-alt)] text-[var(--nh-muted)] border-[var(--nh-border)] opacity-70';
          if (level === 1) {
            toneClass = 'bg-[var(--nh-surface)] text-[var(--nh-fg)] border-[var(--nh-border)]';
          } else if (level === 2) {
            toneClass =
              'bg-[var(--nh-brand-soft)] text-[var(--nh-fg)] border-[var(--nh-brand)] font-semibold';
          } else if (level === 3) {
            toneClass =
              'bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)] border-[var(--nh-lantern)] font-bold shadow-sm';
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedChar(item.letter);
                playArabicAudio(item.audioSrc, item.letter, 1);
              }}
              className={`min-h-[48px] rounded-xl border flex flex-col items-center justify-center py-1 transition-transform active:scale-95 ${toneClass} ${
                isSelected ? 'ring-2 ring-[var(--nh-brand)] scale-105' : ''
              }`}
              title={`${item.name} — Level Lentera ${level}`}
            >
              <span lang="ar" className="font-quran text-2xl leading-none">
                {item.letter}
              </span>
              <span dir="ltr" className="text-[10px] leading-tight mt-1 opacity-80">
                {level === 3 ? '✦' : level === 2 ? '●' : level === 1 ? '○' : '·'}
              </span>
            </button>
          );
        })}
      </div>

      {selectedInfo && (
        <div className="rounded-xl p-3.5 bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-sm">
                Huruf {selectedInfo.name} ({selectedInfo.latinSound})
              </span>
              {selectedInfo.isBreaker && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)] font-medium">
                  Huruf Pemutus
                </span>
              )}
              <span className="text-xs text-[var(--nh-muted)]">
                Status:{' '}
                {selectedStat?.lanternLevel === 3
                  ? 'Berkilau Emas (Lancar Tanpa Intip)'
                  : selectedStat?.lanternLevel === 2
                    ? 'Menyala (Bisa Sambung)'
                    : selectedStat?.lanternLevel === 1
                      ? 'Redup (Baru Kenal)'
                      : 'Menunggu Unit ' + selectedInfo.unitIntroduced}
              </span>
            </div>
            <p className="text-xs text-[var(--nh-muted)]">{selectedInfo.makhrajTip}</p>
            <div dir="rtl" lang="ar" className="font-quran text-2xl flex items-center gap-4 pt-1">
              <span title="Lepas">{selectedInfo.forms.isolated}</span>
              <span title="Awal">{selectedInfo.forms.initial}</span>
              <span title="Tengah">{selectedInfo.forms.medial}</span>
              <span title="Akhir">{selectedInfo.forms.final}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => playArabicAudio(selectedInfo.audioSrc, selectedInfo.letter, 1)}
            className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] min-h-[42px]"
          >
            <Volume2 className="w-4 h-4" />
            Dengar Makhraj
          </button>
        </div>
      )}
    </section>
  );
}
