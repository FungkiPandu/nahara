import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

beforeEach(() => {
  // Polyfill native HTMLDialogElement showModal/close di lingkungan jsdom
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  window.scrollTo = vi.fn();
});

describe('Integrasi Antarmuka Pengguna Nahara (<App />)', () => {
  it('merender Beranda, Taman 28 Lentera, dan membuka Sesi Belajar Unit 1 hingga Boss Stage', async () => {
    render(<App />);

    expect(screen.getByText('Nahara')).toBeInTheDocument();
    expect(screen.getByText('Taman 28 Lentera Hijaiyah')).toBeInTheDocument();

    // Buka Unit 1 dari tombol utama
    const startBtn = await screen.findByRole('button', {
      name: /Mulai Mengalirkan|Lanjut Belajar Unit 1/i,
    });
    fireEvent.click(startBtn);

    // Step 1: Bentuk Sambung
    expect(await screen.findByText(/Kunci Kelancaran Unit 1/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Urai Huruf Lepas/i }));
    expect(screen.getByRole('button', { name: /Gabung Kata Sambung/i })).toBeInTheDocument();

    // Pindah ke Step 2: Baca Mandiri (Tap-to-Peek)
    fireEvent.click(screen.getByRole('button', { name: /2\. Baca Mandiri/i }));
    expect(
      await screen.findByText(/Meteran Aliran Nahara \(Tanpa Mengintip Latin\)/i)
    ).toBeInTheDocument();

    // Pindah ke Step 3: Ritme & Suara
    fireEvent.click(screen.getByRole('button', { name: /3\. Ritme & Suara/i }));
    expect(await screen.findByRole('button', { name: /Rekam Bacaan Saya/i })).toBeInTheDocument();

    // Pindah ke Step 5: Boss Stage
    fireEvent.click(screen.getByRole('button', { name: /5\. Boss Stage/i }));
    expect(await screen.findByText(/Siap Membaca Tulisan Mushaf Polos\?/i)).toBeInTheDocument();
  });

  it('membuka Kamus Saku 28 Huruf dan Pengaturan Aksesibilitas Lansia', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Buka Kamus 28 Huruf Hijaiyah/i }));
    expect(screen.getByText('Kamus Saku 28 Huruf Hijaiyah')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Buka Pengaturan Tampilan dan Cadangan/i })
    );
    expect(screen.getByText('Kenyamanan Tampilan & Cadangan Progres')).toBeInTheDocument();

    const elderlyBtn = screen.getByRole('button', { name: /Ekstra Besar \(Ramah Lansia\)/i });
    fireEvent.click(elderlyBtn);

    await waitFor(() => {
      expect(document.documentElement.dataset.arabicScale).toBe('elderly');
    });
  });
});
