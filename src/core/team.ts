/** Data kelompok untuk watermark, spanduk pesawat, dan layar penutup. Ubah di sini saja. */
export interface Member { name: string; /** Kosongkan kalau belum pasti; hanya namanya yang tampil. */ nrp?: string }

export const TEAM = {
  label: 'K3 - Multiplexing',
  about: 'Kelompok 3, Jaringan Komputer',
  members: [
    { name: 'Anargya Shafa Setiyadi Putra', nrp: '5027251081' },
    { name: 'Maitasya Rohmatul Ula', nrp: '5027251026' },
    { name: 'Bambang Nasarillah K', nrp: '5027251110' },
    { name: 'Farrel Muhammad Athasyah Enrizy', nrp: '5027251100' },
    { name: 'Dian Hanna Simanjuntak', nrp: '5027251116' },
    { name: 'Muhamad Nasrulhaq', nrp: '5027251117' },
  ] as Member[],
};
