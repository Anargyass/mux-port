# MUX-PORT

Game edukasi 3D tentang enam teknik multiplexing. Kamu menjadi Airport Network Controller: hitung, atur, lalu lihat akibatnya di bandara.

Tugas Jaringan Komputer, **K3 - Multiplexing**.

![Layar awal MUX-PORT](docs/screenshot/8-layar-awal-k3.png)

## Cara main

1. Unduh folder `dist`.
2. Di Windows, klik dua kali `MAINKAN.cmd`. Di sistem lain, buka `MUX-PORT.html` di browser.
3. Pilih papan kuning di peta.

Game berjalan tanpa internet dan tanpa instalasi.

## Misi

| Misi | Yang kamu atur |
|---|---|
| FDM | Lebar pita dan posisi kanal frekuensi |
| WDM | Laser dan filter panjang gelombang di satu serat optik |
| Synchronous TDM | Slot waktu tetap dan laju keluaran |
| Statistical TDM | Jumlah slot saat beban berubah |
| Spread Spectrum | Pola lompatan frekuensi dan waktunya |
| CDMA | Kode pengguna, lalu tebak bit dari korelasinya |

Setelah keenam misi selesai, terbuka **Panggilan Darurat**: baca situasinya, lalu pilih teknik yang paling cocok.

Analogi bandara dipakai untuk membantu memahami konsep, bukan menggambarkan sistem penerbangan sungguhan.

## Pengembangan

Dibuat dengan Three.js, TypeScript, dan Vite.

```bash
npm install
npm run dev     # mode pengembangan
npm test        # uji rumus
npm run build   # hasil di folder dist
```

Rumus tiap misi ada di `src/missions/<misi>/rules.ts`, terpisah dari tampilan.

## Anggota

| Nama | NRP |
|---|---|
| Anargya Shafa Setiyadi Putra | 5027251081 |
| Maitasya Rohmatul Ula | 5027251026 |
| Bambang Nasarillah K | 5027251110 |
| Farrel Muhammad Athasyah Enrizy | 5027251100 |
| Dian Hanna Simanjuntak | 5027251116 |
| Muhamad Nasrulhaq | 5027251117 |
