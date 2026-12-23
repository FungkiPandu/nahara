# Nahara (نَهَر) — Belajar Membaca Al-Qur'an Mengalir Lancar

**Nahara** *(terinspirasi dari QS. Al-Qamar: 54 — sungai yang mengalir lapang & cahaya terang)* adalah aplikasi **Progressive Web App (PWA) Open-Source & Offline-First** yang dirancang untuk membantu siapa saja — mulai dari pemula mutlak, orang dewasa, hingga lansia — belajar membaca Al-Qur'an dari nol hingga **mengalir lancar tanpa terbata-bata**.

---

## Mengapa Nahara Dibuat?

Banyak pembelajar berhenti di tengah jalan atau tetap membaca dengan terbata-bata karena:
1. Harus menghafal 28 huruf tunggal sampai habis sebelum pernah merasakan membaca satu kata sambung.
2. Terbiasa menyontek tulisan Latin sehingga lambat mengenali huruf Arab aslinya.
3. Menyeret harakat pendek menjadi panjang (*"kaaa... taaa... baaa"*) sambil memikirkan huruf berikutnya.
4. Kesulitan dengan pengaturan teknis aplikasi modern (terutama bagi orang tua dan lansia).

Nahara mengatasi keempat masalah tersebut secara langsung tanpa iklan, tanpa paksaan daftar akun/login, dan **100% tetap dapat digunakan saat offline**.

---

## Fitur Utama (MVP Tahap 1)

- **Kurikulum 12 Unit Mikro (`0% Bocoran Huruf Asing`):**
  - **Modul 1A (Unit 1–8):** Menguasai 28 huruf sambung berdasarkan *keluarga kemiripan bentuk* (maksimal 3–4 huruf baru per unit) + bentuk spesial Mushaf (**Lam-Alif `لَا`**, **Kursi Hamzah `أ/إ/ؤ/ئ`**, dan **Ta' Marbuthah `ة`**). Setiap kata latihan dijamin hanya memakai huruf yang sudah dipelajari hingga unit tersebut.
  - **Modul 1B (Unit 9–10):** Kelincahan transisi 3 harakat pendek (*Fathah, Kasrah, Dhammah*) dalam 1 ketukan tegas.
  - **Modul 1C (Unit 11–12):** Disiplin kontras **1 Ketukan Tegas (`•`) vs 2 Ketukan *Mad Asli* (`━━`)** termasuk **Fathah Berdiri (`ـٰ`)** pada kata Al-Qur'an asli (`مَٰلِكِ` vs `مَلِكِ`, `صِرَٰطَ`, `قَالَ`, `يَقُولُ`, `فِيهَا`, hingga `نُوحِيهَا`).
- **Sistem *Tap-to-Peek* & Meteran Aliran Nahara:**
  - Transliterasi Latin disembunyikan secara default; ketuk kepingan suku kata untuk mengintip bunyi selama 1,4 detik. Huruf yang sering diintip otomatis dicatat ke dalam **Misi 90 Detik: Penyelamatan Huruf Ragu**.
- **Paket 81 Audio `.mp3` Offline (`476 KB`):**
  - Mencakup rekaman **Qari manusia asli per kata (*Word-by-Word*)** untuk kata kutipan Al-Qur'an serta audio 28 huruf Hijaiyah & kata latihan, lengkap dengan mode kecepatan **`1.0x` Normal** dan **`0.75x` Perlahan Jelas** (`preservesPitch`).
- **Mesin Evaluasi Suara Hybrid 2-Lapis (*Zero-Setup Ramah Lansia*):**
  1. **Lapisan 1 — Offline Fluency DSP (`src/lib/fluencyAnalyzer.ts`):** Berjalan 100% di perangkat tanpa internet untuk mendeteksi **jeda terbata-bata (`> 550ms`)**, **kebiasaan menyeret harakat pendek**, serta **ayunan Mad 2 ketukan yang terlalu terburu-buru**.
  2. **Lapisan 2 — Gemini Multimodal Audio Coach (`api/evaluate-recitation.mjs`):** Berjalan di Vercel Functions (Node.js Fluid Compute) menggunakan `@google/genai` dengan prompt fonetik *anti-auto-correct* untuk memeriksa ketepatan bunyi huruf & harakat (`a/i/u`) tanpa membebani pengguna dengan pengaturan API Key.
- **Boss Stage "Lepas Roda Bantu" & Koleksi Kata Asli Al-Qur'an:**
  - Ujian akhir tiap unit menggunakan tulisan Mushaf polos tanpa bantuan warna dan tanpa teks Latin, membuka kartu pencapaian **Sorotan Kata di Ayat Al-Qur'an Asli**.
- **Ramah Orang Tua & Lansia:**
  - **3 Tema Teduh Anti-Silau** (*Mushaf Zamrud*, *Oasis Modern*, *Pasir & Zaitun* + Mode Siang/Malam), pilihan huruf **Ekstra Besar (Ramah Lansia)**, serta fitur **Kode Pindah Browser (`NAHARA1:...`)** 1-klik tanpa perlu membuat akun.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Offline & PWA:** `vite-plugin-pwa` (Workbox `generateSW`), Dexie.js (IndexedDB + `navigator.storage.persist()`)
- **Tipografi Al-Qur'an:** Self-hosted `Scheherazade New` (`.woff2`)
- **Backend & Deployment:** Vercel Functions (Node.js Fluid Compute + `@vercel/functions` Custom Metrics) + `@google/genai`
- **Testing:** Vitest + React Testing Library + `fake-indexeddb`

---

## Cara Menjalankan Secara Lokal

```bash
# 1. Instal dependensi
npm install

# 2. (Opsional) Salin .env.example ke .env.local untuk mengaktifkan evaluasi AI Gemini lokal
cp .env.example .env.local

# 3. Jalankan server pengembangan
npm run dev

# 4. Jalankan pengujian otomatis (unit, validasi kurikulum, & integrasi UI)
npm run test -- --run

# 5. Bangun paket produksi PWA
npm run build
```

## Deploy ke Vercel

1. Hubungkan repositori ini di dashboard **Vercel** (*Add New Project -> Import Git Repository*).
2. Tambahkan *Environment Variable* opsional **`GEMINI_API_KEY`** di *Project Settings -> Environment Variables* untuk mengaktifkan koreksi huruf & harakat AI.
3. Klik **Deploy** — Vercel otomatis mendeteksi Vite PWA + Vercel Functions di `api/`.

Untuk rincian desain pedagogis lintas tahap, lihat [docs/CURRICULUM.md](./docs/CURRICULUM.md).

---

## Peta Jalan Pengembangan (*Open-Source Roadmap*)

- [x] **Tahap 1 (MVP):** 12 Unit Fondasi 28 Huruf Sambung, 3 Harakat, Kontras 1 vs 2 Ketuk (*Mad Asli*), Taman 28 Lentera, Boss Stage Kata Asli Al-Qur'an, Paket Audio Offline, & Evaluasi Suara Hybrid.
- [ ] **Tahap 2:** 10 Unit Tajwid Praktis Berbasis Aksi Lisan (*Tanwin, Sukun & Qalqalah, Tasydid & Ghunnah, Alif-Lam, Hukum Nun/Mim Sukun, Mad 4–6 Ketukan, serta Waqaf & Smart Chunking*).
- [ ] **Tahap 3:** Klinik Surah Al-Fatihah, Juz 'Amma Bertingkat, Bacaan *Gharib*, & Simakan Mushaf Halaman Penuh.

Kontribusi berupa perbaikan kurikulum, rekaman audio Qari tambahan, peningkatan aksesibilitas lansia, maupun fitur Tahap 2 & 3 sangat terbuka melalui *Issues* dan *Pull Requests*!

---

## Lisensi & Kredit Aset Terbuka

- Kode sumber **Nahara** dilisensikan di bawah [MIT License](./LICENSE).
- Font Al-Qur'an **Scheherazade New** oleh SIL International berlisensi [SIL Open Font License 1.1](https://software.sil.org/scheherazade/license/).
- Rekaman audio per kata Al-Qur'an bersumber dari proyek terbuka **Quran.com Word-by-Word Audio**.
