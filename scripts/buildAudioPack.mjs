import { mkdirSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const ROOT = process.cwd();
const LETTERS_DIR = join(ROOT, 'public/audio/letters');
const DRILLS_DIR = join(ROOT, 'public/audio/drills');
const QURAN_DIR = join(ROOT, 'public/audio/quran');
const TMP_DIR = join(ROOT, '.tmp_audio_build');

[LETTERS_DIR, DRILLS_DIR, QURAN_DIR, TMP_DIR].forEach((d) => mkdirSync(d, { recursive: true }));

const LETTERS = [
  { file: 'alif', text: 'أَلِفْ' },
  { file: 'ba', text: 'بَا' },
  { file: 'ta', text: 'تَا' },
  { file: 'tsa', text: 'ثَا' },
  { file: 'jim', text: 'جِيمْ' },
  { file: 'ha', text: 'حَا' },
  { file: 'kha', text: 'خَا' },
  { file: 'dal', text: 'دَالْ' },
  { file: 'dzal', text: 'ذَالْ' },
  { file: 'ra', text: 'رَا' },
  { file: 'zai', text: 'زَايْ' },
  { file: 'sin', text: 'سِينْ' },
  { file: 'syin', text: 'شِينْ' },
  { file: 'shad', text: 'صَادْ' },
  { file: 'dhad', text: 'ضَادْ' },
  { file: 'tha', text: 'طَا' },
  { file: 'zha', text: 'ظَا' },
  { file: 'ain', text: 'عَيْنْ' },
  { file: 'ghain', text: 'غَيْنْ' },
  { file: 'fa', text: 'فَا' },
  { file: 'qaf', text: 'قَافْ' },
  { file: 'kaf', text: 'كَافْ' },
  { file: 'lam', text: 'لَامْ' },
  { file: 'mim', text: 'مِيمْ' },
  { file: 'nun', text: 'نُونْ' },
  { file: 'waw', text: 'وَاوْ' },
  { file: 'ha_besar', text: 'هَا' },
  { file: 'ya', text: 'يَا' },
];

const DRILLS = [
  { file: 'bata', text: 'بَتَ' },
  { file: 'taba', text: 'تَبَ' },
  { file: 'batsa', text: 'بَثَ' },
  { file: 'tsabata', text: 'ثَبَتَ' },
  { file: 'tabatsa', text: 'تَبَثَ' },
  { file: 'batatsa', text: 'بَتَثَ' },
  { file: 'tsataba', text: 'ثَتَبَ' },
  { file: 'nabata', text: 'نَبَتَ' },
  { file: 'bayana', text: 'بَيَنَ' },
  { file: 'abata', text: 'أَبَتَ' },
  { file: 'hajaba', text: 'حَجَبَ' },
  { file: 'bahatsa', text: 'بَحَثَ' },
  { file: 'khabatsa', text: 'خَبَثَ' },
  { file: 'najaha', text: 'نَجَحَ' },
  { file: 'baraza', text: 'بَرَزَ' },
  { file: 'hadatsa', text: 'حَدَثَ' },
  { file: 'malaka', text: 'مَلَكَ' },
];

/**
 * Pemetaan kata kutipan Al-Qur'an ke ayat tempat kata tersebut berdiri utuh
 * untuk mengambil rekaman Qari manusia asli per kata (Word-by-Word Quran.com CDN).
 */
const QURAN_WORDS = [
  { file: 'akhadza', verseKey: '3:81', bareMatch: 'اخذ', fallbackText: 'أَخَذَ' },
  { file: 'kharaja', verseKey: '28:21', bareMatch: 'فخرج', fallbackText: 'خَرَجَ', preferSynth: true },
  { file: 'hasada', verseKey: '113:5', bareMatch: 'حسد', fallbackText: 'حَسَدَ' },
  { file: 'syaraha', verseKey: '39:22', bareMatch: 'شرح', fallbackText: 'شَرَحَ' },
  { file: 'shabara', verseKey: '42:43', bareMatch: 'صبر', fallbackText: 'صَبَرَ' },
  { file: 'dharaba', verseKey: '14:24', bareMatch: 'ضرب', fallbackText: 'ضَرَبَ' },
  { file: 'abasa', verseKey: '80:1', bareMatch: 'عبس', fallbackText: 'عَبَسَ' },
  { file: 'thabaa', verseKey: '16:108', bareMatch: 'طبع', fallbackText: 'طَبَعَ' },
  { file: 'syaraa', verseKey: '42:13', bareMatch: 'شرع', fallbackText: 'شَرَعَ' },
  { file: 'baatsa', verseKey: '62:2', bareMatch: 'بعث', fallbackText: 'بَعَثَ' },
  { file: 'nazhara', verseKey: '74:21', bareMatch: 'نظر', fallbackText: 'نَظَرَ' },
  { file: 'fataha', verseKey: '48:1', bareMatch: 'فتح', fallbackText: 'فَتَحَ', preferSynth: true },
  { file: 'wajada', verseKey: '3:37', bareMatch: 'وجد', fallbackText: 'وَجَدَ' },
  { file: 'waqaa', verseKey: '4:100', bareMatch: 'وقع', fallbackText: 'وَقَعَ' },
  { file: 'razaqa', verseKey: '2:254', bareMatch: 'رزق', fallbackText: 'رَزَقَ', preferSynth: true },
  { file: 'kataba', verseKey: '58:21', bareMatch: 'كتب', fallbackText: 'كَتَبَ' },
  { file: 'jaala', verseKey: '2:22', bareMatch: 'جعل', fallbackText: 'جَعَلَ' },
  { file: 'dzahaba', verseKey: '11:74', bareMatch: 'ذهب', fallbackText: 'ذَهَبَ' },
  { file: 'saala', verseKey: '70:1', bareMatch: 'سال', fallbackText: 'سَأَلَ' },
  { file: 'amila', verseKey: '41:46', bareMatch: 'عمل', fallbackText: 'عَمِلَ' },
  { file: 'alima', verseKey: '2:60', bareMatch: 'علم', fallbackText: 'عَلِمَ' },
  { file: 'syahida', verseKey: '3:18', bareMatch: 'شهد', fallbackText: 'شَهِدَ' },
  { file: 'samia', verseKey: '58:1', bareMatch: 'سمع', fallbackText: 'سَمِعَ' },
  { file: 'kutiba', verseKey: '2:183', bareMatch: 'كتب', fallbackText: 'كُتِبَ' },
  { file: 'khuliqa', verseKey: '21:37', bareMatch: 'خلق', fallbackText: 'خُلِقَ' },
  { file: 'dhuriba', verseKey: '22:73', bareMatch: 'ضرب', fallbackText: 'ضُرِبَ' },
  { file: 'quria', verseKey: '7:204', bareMatch: 'قرا', fallbackText: 'قُرِئَ' },
  { file: 'maliki', verseKey: '1:4', bareMatch: 'ملك', fallbackText: 'مَالِكِ' },
  { file: 'maliki_short', verseKey: '114:2', bareMatch: 'ملك', fallbackText: 'مَلِكِ' },
  { file: 'shiratha', verseKey: '1:7', bareMatch: 'صرط', fallbackText: 'صِرَاطَ' },
  { file: 'qala', verseKey: '2:30', bareMatch: 'قال', fallbackText: 'قَالَ' },
  { file: 'kana', verseKey: '4:11', bareMatch: 'كان', fallbackText: 'كَانَ' },
  { file: 'yaqulu', verseKey: '2:8', bareMatch: 'يقول', fallbackText: 'يَقُولُ' },
  { file: 'fiha', verseKey: '2:25', bareMatch: 'فيها', fallbackText: 'فِيهَا' },
  { file: 'sabili', verseKey: '16:125', bareMatch: 'سبيل', fallbackText: 'سَبِيلِ' },
  { file: 'nuhiha', verseKey: '11:49', bareMatch: 'نوحيها', fallbackText: 'نُوحِيهَا' },
];

function stripDiacritics(arabic) {
  return arabic
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ؤئ]/g, 'ا')
    .trim();
}

function synthesizeMp3(text, outMp3Path) {
  if (existsSync(outMp3Path)) return;
  const tmpAiff = join(TMP_DIR, `tts_${Date.now()}_${Math.random().toString(36).slice(2)}.aiff`);
  execFileSync('say', ['-v', 'Majed', '-r', '155', '-o', tmpAiff, text]);
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    tmpAiff,
    '-ac',
    '1',
    '-ar',
    '24000',
    '-b:a',
    '32k',
    outMp3Path,
  ]);
  rmSync(tmpAiff, { force: true });
}

async function fetchQuranWbwMp3(item, outMp3Path) {
  if (existsSync(outMp3Path)) return 'cached';
  if (item.preferSynth) {
    synthesizeMp3(item.fallbackText, outMp3Path);
    return 'synthesized';
  }
  try {
    const apiUrl = `https://api.quran.com/api/v4/verses/by_key/${encodeURIComponent(
      item.verseKey
    )}?words=true&word_fields=text_uthmani,audio_url`;
    const res = await fetch(apiUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const words = data?.verse?.words ?? [];
    const targetBare = stripDiacritics(item.bareMatch);
    const matched = words.find(
      (w) =>
        w.char_type_name === 'word' &&
        w.audio_url &&
        (stripDiacritics(w.text_uthmani || '') === targetBare ||
          stripDiacritics(w.text_uthmani || '').includes(targetBare))
    );
    if (!matched?.audio_url) {
      throw new Error(`No WBW match in ${item.verseKey}`);
    }
    const audioUrl = matched.audio_url.startsWith('http')
      ? matched.audio_url
      : `https://audio.qurancdn.com/${matched.audio_url.replace(/^\//, '')}`;

    const rawTmp = join(TMP_DIR, `wbw_${item.file}.mp3`);
    execFileSync('curl', ['-fsSL', audioUrl, '-o', rawTmp]);
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      rawTmp,
      '-ac',
      '1',
      '-ar',
      '24000',
      '-b:a',
      '40k',
      outMp3Path,
    ]);
    rmSync(rawTmp, { force: true });
    return 'qari_wbw';
  } catch (err) {
    synthesizeMp3(item.fallbackText, outMp3Path);
    return `fallback_synth (${err.message})`;
  }
}

async function main() {
  console.log('>> Membangun audio 28 huruf Hijaiyah...');
  for (const l of LETTERS) {
    synthesizeMp3(l.text, join(LETTERS_DIR, `${l.file}.mp3`));
  }

  console.log('>> Membangun audio kata latihan dasar...');
  for (const d of DRILLS) {
    synthesizeMp3(d.text, join(DRILLS_DIR, `${d.file}.mp3`));
  }

  console.log('>> Mengunduh & mengompresi audio Qari per kata Al-Qur\'an...');
  let qariCount = 0;
  for (const q of QURAN_WORDS) {
    const status = await fetchQuranWbwMp3(q, join(QURAN_DIR, `${q.file}.mp3`));
    if (status === 'qari_wbw' || status === 'cached') qariCount++;
  }

  rmSync(TMP_DIR, { recursive: true, force: true });
  console.log(
    `>> Selesai! ${LETTERS.length} huruf, ${DRILLS.length} drill, dan ${QURAN_WORDS.length} kata Qur'an (${qariCount} rekaman Qari WBW) siap offline.`
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
