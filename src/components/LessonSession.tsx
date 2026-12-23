import { useState } from 'react';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { stopActiveAudio } from '../lib/audioEngine';
import type { LessonUnit } from '../types/curriculum';
import { BossStageStep } from './steps/BossStageStep';
import { ConnectStep } from './steps/ConnectStep';
import { QuizStep } from './steps/QuizStep';
import { RhythmDrillStep } from './steps/RhythmDrillStep';
import { TapToPeekStep } from './steps/TapToPeekStep';

interface Props {
  unit: LessonUnit;
  initialStep?: number;
  onOpenHijaiyahSheet: () => void;
  onExit: () => void;
}

const STEP_LABELS = [
  '1. Bentuk Sambung',
  '2. Baca Mandiri',
  '3. Ritme & Suara',
  '4. Pemantapan',
  '5. Boss Stage',
];

export function LessonSession({
  unit,
  initialStep = 0,
  onOpenHijaiyahSheet,
  onExit,
}: Props) {
  const [step, setStep] = useState(initialStep);

  const goStep = (next: number) => {
    stopActiveAudio();
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-4">
      {/* Navigasi Sesi Belajar */}
      <div className="rounded-2xl p-4 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              stopActiveAudio();
              onExit();
            }}
            className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            Peta Belajar
          </button>

          <div className="text-center min-w-0">
            <div className="text-[11px] font-bold text-[var(--nh-brand)]">
              Unit {unit.unitNumber} • {unit.moduleCode}
            </div>
            <h1 className="text-sm sm:text-base font-bold truncate">{unit.title}</h1>
          </div>

          {step < 4 ? (
            <button
              type="button"
              onClick={onOpenHijaiyahSheet}
              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-[var(--nh-brand)]" />
              <span className="hidden sm:inline">Kamus Huruf</span>
            </button>
          ) : (
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)]">
              Tanpa Bantuan
            </span>
          )}
        </div>

        {/* Bar Tahapan 1..5 */}
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-0.5">
          {STEP_LABELS.map((label, idx) => {
            const active = idx === step;
            const passed = idx < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => goStep(idx)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)]'
                    : passed
                      ? 'bg-[var(--nh-brand-soft)] text-[var(--nh-brand)]'
                      : 'bg-[var(--nh-surface-alt)] text-[var(--nh-muted)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {step === 0 && <ConnectStep unit={unit} onNext={() => goStep(1)} />}
      {step === 1 && <TapToPeekStep unit={unit} onNext={() => goStep(2)} />}
      {step === 2 && <RhythmDrillStep unit={unit} onNext={() => goStep(3)} />}
      {step === 3 && <QuizStep unit={unit} onNext={() => goStep(4)} />}
      {step === 4 && (
        <BossStageStep
          unit={unit}
          onFinishUnit={() => {
            stopActiveAudio();
            onExit();
          }}
        />
      )}
    </div>
  );
}
