import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Download,
  Flame,
  Settings,
  Wifi,
  WifiOff,
  AlertTriangle,
} from 'lucide-react';
import { HijaiyahSheetDialog } from './components/HijaiyahSheetDialog';
import { LearningPath } from './components/LearningPath';
import { LessonSession } from './components/LessonSession';
import { RescueQuestModal } from './components/RescueQuestModal';
import { SettingsBackupDialog } from './components/SettingsBackupDialog';
import { db } from './db/database';
import {
  createDefaultProfile,
  ensureInitialDatabase,
  getWeakLettersForRescue,
  updateDisplayPreferences,
} from './db/gamificationActions';
import { detectInAppBrowser, requestPersistentStorage } from './lib/progressBackup';
import type { LessonUnit } from './types/curriculum';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [activeSession, setActiveSession] = useState<{
    unit: LessonUnit;
    startAtBoss: boolean;
  } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rescueOpen, setRescueOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissedInAppWarning, setDismissedInAppWarning] = useState(false);

  const inAppInfo = detectInAppBrowser();

  useEffect(() => {
    ensureInitialDatabase().catch(() => {});
    requestPersistentStorage().catch(() => {});

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const progressList = useLiveQuery(() => db.lessonProgress.toArray(), [], []);
  const letterStats = useLiveQuery(() => db.letterStats.toArray(), [], []);
  const unlockedWords = useLiveQuery(
    () => db.unlockedQuranWords.orderBy('unlockedAt').reverse().toArray(),
    [],
    []
  );
  const profile =
    useLiveQuery(() => db.userProfile.get('profile')) ?? createDefaultProfile();

  useEffect(() => {
    updateDisplayPreferences({
      palette: profile.palette,
      arabicFontScale: profile.arabicFontScale,
      colorScheme: profile.colorScheme,
    }).catch(() => {});
  }, [profile.arabicFontScale, profile.colorScheme, profile.palette]);

  const weakLetters = getWeakLettersForRescue(letterStats, 4);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Peringatan In-App Browser (WhatsApp/Instagram/TikTok) agar progres tidak terisolasi */}
      {inAppInfo.isInApp && !dismissedInAppWarning && (
        <div className="bg-[var(--nh-lantern-soft)] border-b border-[var(--nh-lantern)] px-4 py-2.5 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[var(--nh-lantern)] shrink-0" />
            <span>
              Anda membuka Nahara di dalam browser <strong>{inAppInfo.sourceName}</strong>. Buka di <strong>Chrome atau Safari utama</strong> agar progres belajar tersimpan permanen.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedInAppWarning(true)}
            className="font-bold underline shrink-0"
          >
            Mengerti
          </button>
        </div>
      )}

      {/* Header Utama Nahara */}
      <header className="sticky top-0 z-30 border-b border-[var(--nh-border)] bg-[var(--nh-surface)]/95 backdrop-blur-xs">
        <div className="max-w-3xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveSession(null)}
            className="flex items-center gap-2.5 text-left"
          >
            <img src="/favicon.svg" alt="Ikon Nahara" className="w-9 h-9 rounded-xl shadow-xs" />
            <div>
              <div className="font-extrabold text-base leading-tight tracking-tight">
                Nahara
              </div>
              <div className="text-[11px] text-[var(--nh-muted)] flex items-center gap-1">
                {isOnline ? (
                  <>
                    <Wifi className="w-3 h-3 text-[var(--nh-brand)]" />
                    <span>Siap Offline</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3 text-[var(--nh-lantern)]" />
                    <span>Mode Offline Aktif</span>
                  </>
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="min-h-[42px] px-3 py-1.5 rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Pasang Aplikasi</span>
              </button>
            )}

            <div
              title={`Istiqomah ${profile.streakDays} hari beruntun (${profile.monthlyActiveDates.length} hari aktif)`}
              className="min-h-[42px] px-3 rounded-xl bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] inline-flex items-center gap-1.5 text-xs font-bold"
            >
              <Flame className="w-4 h-4 text-[var(--nh-lantern)]" />
              <span>{profile.streakDays}</span>
              <span className="hidden sm:inline text-[var(--nh-muted)] font-normal">hari</span>
            </div>

            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label="Buka Kamus 28 Huruf Hijaiyah"
              className="min-h-[42px] px-3 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] inline-flex items-center gap-1.5 text-xs font-semibold hover:border-[var(--nh-brand)]"
            >
              <BookOpen className="w-4 h-4 text-[var(--nh-brand)]" />
              <span className="hidden sm:inline">28 Huruf</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Buka Pengaturan Tampilan dan Cadangan"
              className="min-w-[42px] min-h-[42px] px-2.5 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] inline-flex items-center justify-center hover:border-[var(--nh-brand)]"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Konten Utama */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-5">
        {activeSession ? (
          <LessonSession
            key={`${activeSession.unit.id}-${activeSession.startAtBoss ? 'boss' : 'full'}`}
            unit={activeSession.unit}
            initialStep={activeSession.startAtBoss ? 4 : 0}
            onOpenHijaiyahSheet={() => setSheetOpen(true)}
            onExit={() => setActiveSession(null)}
          />
        ) : (
          <LearningPath
            progressList={progressList}
            letterStats={letterStats}
            unlockedWords={unlockedWords}
            profile={profile}
            onStartUnit={(unit, startAtBoss = false) =>
              setActiveSession({ unit, startAtBoss })
            }
            onStartRescueQuest={() => setRescueOpen(true)}
          />
        )}
      </main>

      <footer className="max-w-3xl w-full mx-auto px-4 py-4 text-center text-xs text-[var(--nh-muted)]">
        Nahara • Belajar Al-Qur'an Mengalir Lancar Tanpa Terbata-bata • Dapat Diakses Offline
      </footer>

      <HijaiyahSheetDialog open={sheetOpen} onClose={() => setSheetOpen(false)} />
      <SettingsBackupDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={profile}
      />
      {rescueOpen && (
        <RescueQuestModal
          weakLetters={weakLetters}
          onClose={() => setRescueOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
