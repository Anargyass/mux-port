/** Isi dan penilaian Panggilan Darurat: pemain memilih teknik yang paling cocok untuk sebuah situasi. */
import { createRng, shuffle } from '../../core/random';

export type Technique = 'fdm' | 'wdm' | 'sync' | 'stat' | 'spread' | 'cdma';

export interface Call { answer: Technique; text: string; /** Alasan jawaban, satu kalimat. */ why: string }

export const ROUNDS = 6;

export const CALLS: Call[] = [
  { answer: 'fdm', text: 'Enam siaran radio harus mengudara bersamaan tanpa henti. Pendengar cukup memutar kenop untuk pindah siaran.', why: 'setiap siaran mendapat pita frekuensinya sendiri.' },
  { answer: 'fdm', text: 'Empat sinyal analog harus lewat bersamaan di satu kabel tembaga. Pitanya cukup lebar untuk semuanya.', why: 'setiap sinyal digeser ke frekuensi berbeda, dengan guard band di antaranya.' },
  { answer: 'wdm', text: 'Satu serat optik ke pulau seberang sudah penuh. Kapasitasnya harus naik tanpa menarik serat baru, dan tersedia beberapa laser berbeda.', why: 'laser dengan panjang gelombang lain bisa ditambahkan di serat yang sama.' },
  { answer: 'wdm', text: 'Data kamera, tiket, dan cuaca harus lewat sebagai cahaya pada saat yang sama di satu serat optik.', why: 'setiap data memakai panjang gelombang cahaya yang berbeda.' },
  { answer: 'sync', text: 'Empat sensor mengirim data dengan laju tetap tanpa henti. Penerima harus tahu pemilik data dari urutannya saja, tanpa alamat.', why: 'setiap sensor punya slot waktu tetap, jadi urutannya selalu sama.' },
  { answer: 'sync', text: 'Delapan saluran telepon digital butuh giliran yang pasti, walaupun kadang tidak ada yang berbicara.', why: 'giliran setiap saluran sudah dipesan dan tetap lewat walaupun kosong.' },
  { answer: 'stat', text: 'Empat puluh komputer berbagi satu link. Biasanya hanya beberapa yang mengirim, dan link-nya harus sehemat mungkin.', why: 'slot hanya diberikan kepada yang punya data, dengan alamat dan buffer.' },
  { answer: 'stat', text: 'Banyak slot waktu lewat kosong karena sebagian besar loket sedang sepi. Laju link tidak boleh ditambah.', why: 'slot yang tadinya kosong bisa dipakai loket lain yang punya data.' },
  { answer: 'spread', text: 'Seseorang terus mengganggu satu frekuensi radio. Pesan dari satu petugas harus tetap sampai.', why: 'sinyalnya melompat di pita lebar, jadi gangguan hanya merusak sebagian kecil.' },
  { answer: 'spread', text: 'Satu headset nirkabel dipakai di ruangan yang penuh gangguan. Frekuensi yang terganggu tidak bisa ditebak.', why: 'sinyal tidak bergantung pada satu frekuensi saja.' },
  { answer: 'cdma', text: 'Banyak petugas harus berbicara bersamaan di pita frekuensi yang sama. Waktu dan frekuensi tidak boleh dibagi-bagi.', why: 'setiap petugas dibedakan oleh kodenya.' },
  { answer: 'cdma', text: 'Tiga sinyal sudah bertumpuk di waktu dan frekuensi yang sama. Penerima harus mengambil satu saja.', why: 'penerima mengalikan sinyal jumlah dengan kode pengirim yang dicari.' },
];

/** Ciri teknik, dipakai untuk menjelaskan kenapa pilihan pemain kurang cocok. */
export const TRAITS: Record<Technique, string> = {
  fdm: 'FDM membagi pita menjadi beberapa frekuensi.',
  wdm: 'WDM hanya untuk cahaya di serat optik.',
  sync: 'Sync TDM memberi setiap sumber slot waktu tetap.',
  stat: 'Stat TDM membagi slot menurut siapa yang punya data.',
  spread: 'Spread Spectrum menyebarkan sinyal supaya tahan gangguan.',
  cdma: 'CDMA membedakan pengguna yang bertumpuk dengan kode.',
};

/** Enam dari dua belas situasi. Satu teknik bisa muncul dua kali, jadi tidak bisa ditebak dari sisanya. */
export const createCalls = (seed: number): Call[] => shuffle(createRng(seed), CALLS).slice(0, ROUNDS);

export interface Grade { correct: number; stars: 0 | 1 | 2 | 3; /** Teknik yang perlu diulang. */ repeat: Technique[] }

export function grade(calls: readonly Call[], answers: readonly string[]): Grade {
  const wrong = calls.filter((c, i) => answers[i] !== c.answer);
  const correct = calls.length - wrong.length;
  return { correct, stars: wrong.length === 0 ? 3 : correct >= 4 ? 2 : correct >= 2 ? 1 : 0, repeat: [...new Set(wrong.map((c) => c.answer))] };
}
