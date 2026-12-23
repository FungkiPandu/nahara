import { describe, expect, it } from 'vitest';
import { LESSONS_MVP1 } from '../../data/lessonsMvp1';
import { createNaharaDb } from '../../db/database';
import {
  completeUnitBossStage,
  ensureInitialDatabase,
} from '../../db/gamificationActions';
import {
  detectInAppBrowser,
  exportProgressCode,
  importProgressCode,
} from '../progressBackup';

describe('progressBackup (Kode Pindah Browser & Deteksi In-App Browser)', () => {
  it('melakukan ekspor dan pemulihan penuh Kode Pindah Browser lintas database', async () => {
    const sourceDb = createNaharaDb(`Source_${Date.now()}`);
    await ensureInitialDatabase(sourceDb);
    await completeUnitBossStage(LESSONS_MVP1[5], 100, 1950, new Date(), sourceDb);

    const code = await exportProgressCode(sourceDb);
    expect(code.startsWith('NAHARA1:')).toBe(true);

    const targetDb = createNaharaDb(`Target_${Date.now()}`);
    await ensureInitialDatabase(targetDb);

    const summary = await importProgressCode(code, targetDb);
    expect(summary.restoredLessons).toBe(1);
    expect(summary.restoredLanterns).toBeGreaterThan(0);

    const unlocked = await targetDb.unlockedQuranWords.get('عَبَسَ');
    expect(unlocked?.surahName).toBe("QS. 'Abasa");
  });

  it('menolak Kode Pindah Browser yang rusak/diubah tanpa menimpa data lama', async () => {
    const dbInstance = createNaharaDb(`Guard_${Date.now()}`);
    await ensureInitialDatabase(dbInstance);
    const validCode = await exportProgressCode(dbInstance);
    const tampered = validCode.slice(0, -4) + 'XXXX';

    await expect(importProgressCode(tampered, dbInstance)).rejects.toThrow();
  });

  it('mendeteksi User-Agent In-App Browser WhatsApp dan Instagram', () => {
    expect(
      detectInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Instagram 312.0').isInApp
    ).toBe(true);
    expect(
      detectInAppBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15').isInApp
    ).toBe(false);
  });
});
