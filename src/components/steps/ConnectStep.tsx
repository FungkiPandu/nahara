import { useState } from 'react';
import { ArrowRight, Eye, Layers, Sparkles, Volume2 } from 'lucide-react';
import { HIJAIYAH_BY_CHAR } from '../../data/hijaiyah';
import { buildConnectedSegments } from '../../lib/arabicConnector';
import { playArabicAudio, type PlaybackSpeed } from '../../lib/audioEngine';
import type { LessonUnit } from '../../types/curriculum';

interface Props {
  unit: LessonUnit;
  onNext: () => void;
}

const SEG_COLORS = [
  'var(--nh-seg-1)',
  'var(--nh-seg-2)',
  'var(--nh-seg-3)',
  'var(--nh-seg-4)',
];

export function ConnectStep({ unit, onNext }: Props) {
  const [wordIdx, setWordIdx] = useState(0);
  const [showIsolated, setShowIsolated] = useState(false);
  const [colorCoded, setColorCoded] = useState(true);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  const word = unit.words[wordIdx] ?? unit.words[0];
  const segments = buildConnectedSegments(word.parts);

  return (
    <div className="space-y-4">
      {/* Aturan Aksi Lisan Unit */}
      <div className="rounded-2xl p-4 border border-[var(--nh-brand)] bg-[var(--nh-brand-soft)] space-y-1">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--nh-brand)]">
          Kunci Kelancaran Unit {unit.unitNumber}
        </div>
        <p className="text-sm font-bold">{unit.actionRule}</p>
        {unit.technicalNote && (
          <p className="text-xs text-[var(--nh-muted)]">Info pendamping: {unit.technicalNote}</p>
        )}
      </div>

      {/* Pengenalan Huruf Baru (jika ada di Modul 1A) */}
      {unit.newLetters.length > 0 && (
        <div className="rounded-2xl p-4 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-3">
          <div className="text-xs font-bold text-[var(--nh-muted)]">
            Ketuk huruf baru unit ini untuk mendengar contoh bunyi makhrajnya:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {unit.newLetters.map((ch) => {
              const info = HIJAIYAH_BY_CHAR.get(ch);
              if (!info) return null;
              return (
                <button
                  key={info.id}
                  type="button"
                  onClick={() => playArabicAudio(info.audioSrc, info.letter, speed)}
                  className="p-3 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] hover:border-[var(--nh-brand)] text-left flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">
                        {info.name} ({info.latinSound})
                      </span>
                      {info.isBreaker && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)] font-bold">
                          Pemutus
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--nh-muted)] line-clamp-2">{info.makhrajTip}</p>
                    <div
                      dir="rtl"
                      lang="ar"
                      className="font-quran text-xl flex items-center gap-3 text-[var(--nh-brand)]"
                    >
                      <span>{info.forms.initial}</span>
                      <span>{info.forms.medial}</span>
                      <span>{info.forms.final}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-center shrink-0 pl-2">
                    <span lang="ar" className="font-quran text-4xl leading-none">
                      {info.letter}
                    </span>
                    <Volume2 className="w-4 h-4 text-[var(--nh-brand)] mt-2" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Catatan Bentuk Spesial Mushaf (Unit 8 & Unit 11) */}
      {unit.specialForms && unit.specialForms.length > 0 && (
        <div className="rounded-2xl p-4 border border-[var(--nh-lantern)] bg-[var(--nh-lantern-soft)] space-y-2.5">
          <div className="text-xs font-bold flex items-center gap-1.5 text-[var(--nh-lantern)]">
            <Sparkles className="w-4 h-4" />
            Bentuk Spesial di Mushaf Al-Qur'an (Penting Diketahui)
          </div>
          <div className="grid grid-cols-1 gap-2">
            {unit.specialForms.map((sf) => (
              <div
                key={sf.name}
                className="rounded-xl p-3 bg-[var(--nh-surface)] border border-[var(--nh-border)] flex items-center gap-3"
              >
                <span
                  dir="rtl"
                  lang="ar"
                  className="font-quran text-3xl px-2.5 py-1 rounded-lg bg-[var(--nh-surface-alt)] text-[var(--nh-brand)] shrink-0"
                >
                  {sf.symbol}
                </span>
                <div>
                  <div className="text-xs font-bold">{sf.name}</div>
                  <p className="text-xs text-[var(--nh-muted)]">{sf.explanation}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Panggung Visualisasi Sambung Kata */}
      <div className="rounded-2xl p-5 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {unit.words.map((w, idx) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setWordIdx(idx)}
                className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-semibold border ${
                  idx === wordIdx
                    ? 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] border-[var(--nh-brand)]'
                    : 'bg-[var(--nh-surface-alt)] border-[var(--nh-border)]'
                }`}
              >
                Kata {idx + 1}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 0.75 : 1))}
            className="min-h-[38px] px-3 py-1 rounded-xl text-xs font-semibold border border-[var(--nh-border)] bg-[var(--nh-surface-alt)]"
          >
            Kecepatan: {speed === 1 ? '1.0x Normal' : '0.75x Perlahan'}
          </button>
        </div>

        {/* Display Arab Utama */}
        <div className="rounded-2xl py-6 px-4 bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] flex flex-col items-center justify-center min-h-[156px]">
          {showIsolated ? (
            <div dir="rtl" className="flex flex-wrap items-center justify-center gap-3">
              {segments.map((seg, i) => (
                <div
                  key={seg.index}
                  className="px-4 py-2 rounded-xl bg-[var(--nh-surface)] border border-[var(--nh-border)] flex flex-col items-center"
                >
                  <span
                    lang="ar"
                    className="font-quran arabic-tile-text"
                    style={{ color: colorCoded ? SEG_COLORS[i % SEG_COLORS.length] : 'var(--nh-fg)' }}
                  >
                    {seg.isolatedForm}
                  </span>
                  <span dir="ltr" className="text-xs font-semibold text-[var(--nh-muted)]">
                    {seg.latin} ({seg.beats} ketuk)
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div dir="rtl" lang="ar" className="font-quran arabic-word-text select-none">
                {segments.map((seg, i) => (
                  <span
                    key={seg.index}
                    style={{
                      color: colorCoded ? SEG_COLORS[i % SEG_COLORS.length] : 'var(--nh-fg)',
                    }}
                  >
                    {seg.connectedSpan}
                  </span>
                ))}
              </div>
              {/* Indikator Ketukan 1 vs 2 Harakat */}
              <div dir="rtl" className="flex items-center gap-3">
                {segments.map((seg, i) => (
                  <span
                    key={seg.index}
                    className={`h-2 rounded-full transition-all ${
                      seg.beats === 2 ? 'w-10' : 'w-2.5'
                    }`}
                    style={{
                      backgroundColor: colorCoded
                        ? SEG_COLORS[i % SEG_COLORS.length]
                        : 'var(--nh-brand)',
                    }}
                    title={`${seg.latin}: ${seg.beats} ketukan`}
                  />
                ))}
              </div>
              <span className="text-xs font-medium text-[var(--nh-muted)]">
                Bunyi: <strong className="text-[var(--nh-fg)]">{word.latinFull}</strong>
              </span>
            </div>
          )}
        </div>

        {word.tip && (
          <p className="text-xs text-center text-[var(--nh-muted)] px-2">{word.tip}</p>
        )}

        {/* Perbandingan Panjang-Pendek jika ada (Unit 11) */}
        {word.contrastWith && (
          <div className="rounded-xl p-3.5 border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold">Bandingkan Bedanya Panjang vs Pendek:</div>
              <p className="text-xs text-[var(--nh-muted)]">{word.contrastWith.note}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                playArabicAudio(
                  word.contrastWith?.audioSrc,
                  word.contrastWith?.arabic ?? '',
                  speed
                )
              }
              className="shrink-0 min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--nh-brand)] text-[var(--nh-brand)] text-xs font-bold inline-flex items-center gap-2"
            >
              <Volume2 className="w-4 h-4" />
              Dengar {word.contrastWith.arabic} ({word.contrastWith.latinFull})
            </button>
          </div>
        )}

        {/* Tombol Kontrol Visual */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => playArabicAudio(word.audioSrc, word.arabic, speed)}
            className="min-h-[46px] px-4 py-2 rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] text-xs font-bold inline-flex items-center gap-2 shadow-xs active:scale-95"
          >
            <Volume2 className="w-4 h-4" />
            Dengar Contoh Bacaan
          </button>

          <button
            type="button"
            onClick={() => setShowIsolated((v) => !v)}
            className="min-h-[46px] px-3.5 py-2 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Layers className="w-4 h-4" />
            {showIsolated ? 'Gabung Kata Sambung' : 'Urai Huruf Lepas'}
          </button>

          <button
            type="button"
            onClick={() => setColorCoded((v) => !v)}
            className="min-h-[46px] px-3.5 py-2 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Eye className="w-4 h-4" />
            Warna Batas: {colorCoded ? 'Aktif' : 'Polos Mushaf'}
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={onNext}
        className="w-full min-h-[50px] rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm"
      >
        Lanjut ke Latihan Baca Mandiri (Tap-to-Peek)
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}
