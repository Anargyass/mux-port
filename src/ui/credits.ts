/** Watermark kelompok, tombol suara, dan jendela daftar anggota. */
import { isMuted, play, setMuted } from '../core/sound';
import { TEAM } from '../core/team';
import { el } from './dom';

/** @param finished jumlah bintang kalau keenam misi sudah selesai; jendelanya menjadi layar penutup. */
export function showTeam(finished: string | null = null): void {
  const dialog = el('dialog', { class: 'team', 'aria-labelledby': 'team-title' },
    el('h2', { id: 'team-title' }, finished ? 'Chief Network Controller' : TEAM.label),
    el('p', {}, finished ? `Keenam jalur beroperasi, ${finished}. Bandara ini dibuka oleh ${TEAM.label}.` : TEAM.about),
    el('ul', {}, ...TEAM.members.map((m) => el('li', {}, el('span', {}, m.name), m.nrp && el('b', {}, m.nrp)))),
    el('form', { method: 'dialog' }, el('button', { class: 'primary' }, 'Tutup')));
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
}

export function confirmReset(reset: () => void): void {
  const dialog = el('dialog', { class: 'team', 'aria-labelledby': 'reset-title' },
    el('h2', { id: 'reset-title' }, 'Mulai dari awal?'),
    el('p', {}, 'Semua bintang dan rekor di laptop ini dihapus. Ini tidak bisa dibatalkan.'),
    el('form', { method: 'dialog', class: 'row' },
      el('button', { class: 'toggle', autofocus: true }, 'Batal'),
      el('button', { class: 'primary', onclick: reset }, 'Hapus progres')));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

export function watermark(): HTMLElement {
  const sound = el('button', { class: 'sound', type: 'button' });
  const show = () => {
    sound.textContent = isMuted() ? 'Suara mati' : 'Suara nyala';
    sound.setAttribute('aria-pressed', String(!isMuted()));
  };
  sound.addEventListener('click', () => { setMuted(!isMuted()); show(); play('clear'); });
  show();
  return el('div', { class: 'mark' }, sound, el('button', { type: 'button', title: 'Lihat anggota kelompok', onclick: () => showTeam() }, TEAM.label));
}
