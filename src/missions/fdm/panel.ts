/** Panel kontrol FDM: sewa pita, lalu seret kanal ke dalamnya. Semua status berasal dari rules.ts. */
import { formatNumber, parseNumber } from '../../core/number';
import { el } from '../../ui/dom';
import { checkRent, snapPosition, STEP, type FdmInput, type FdmResult, type FdmScenario } from './rules';
import { cssColor, STATUS_TEXT } from './scene';

interface Actions {
  rent(value: number): void;
  hint(): void;
  /** `settled` = pemain sudah melepas kanal. */
  move(channel: number, position: number | null, settled: boolean): void;
}

export interface FdmPanel {
  render(result: FdmResult, input: FdmInput): void;
  lock(): void;
  dispose(): void;
}

interface Drag {
  i: number;
  /** Titik pegang di dalam kanal, 0 = tepi kiri. */
  ratio: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  moved: boolean;
  /** Diambil dengan klik: ikut penunjuk sampai klik berikutnya. */
  carry: boolean;
}

const TRAY_WIDTH = 124;
const TOP = 34;

export function mountPanel(host: HTMLElement, s: FdmScenario, actions: Actions): FdmPanel {
  const n = s.channels.length;
  const hints = [
    'Jumlahkan lebar semua kanal, lalu tambahkan guard band. Guard band hanya ada di antara dua kanal.',
    `(${n} × ${s.width}) + (${n - 1} × ${s.guard}) = … kHz`,
  ];
  let input: FdmInput;
  let result: FdmResult;
  let locked = false;
  let drag: Drag | null = null;

  /* ---------- Sewa pita ---------- */
  const field = el('input', { id: 'rent', inputmode: 'decimal', autocomplete: 'off', placeholder: '0', 'aria-describedby': 'rent-error' });
  const error = el('p', { id: 'rent-error', class: 'error', role: 'alert' });
  const submit = el('button', { class: 'primary', type: 'submit' }, 'Sewa pita');
  const hintText = el('p', { class: 'hint' });
  const hintButton = el('button', { class: 'link', type: 'button', onclick: () => actions.hint() }, 'Petunjuk (−10 poin)');
  const fact = (name: string, value: string) => el('div', {}, el('dt', {}, name), el('dd', {}, value));
  const form = el('form', {
    class: 'rent',
    onsubmit: (e) => {
      e.preventDefault();
      const value = parseNumber(field.value);
      const problem = checkRent(s, value);
      error.textContent = problem ?? '';
      if (problem) field.focus();
      else if (value !== input.rented) actions.rent(value!);
    },
  },
    el('dl', { class: 'facts' },
      fact('Pesawat', String(n)), fact('Lebar tiap kanal', `${s.width} kHz`), fact('Guard band minimum', `${s.guard} kHz`)),
    el('label', { for: 'rent' }, `Berapa total lebar pita untuk ${n} kanal dan guard band-nya?`),
    el('div', { class: 'row' }, el('span', { class: 'unit' }, field, 'kHz'), submit),
    error, hintText, hintButton);

  /* ---------- Rak frekuensi ---------- */
  const reason = el('p', { class: 'reason', role: 'status' });
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  const band = el('div', { class: 'band' }, canvas);
  const tray = el('div', { class: 'tray' });
  const strips = s.channels.map((c, i) =>
    el('button', {
      class: 'strip', type: 'button', style: `--c:${cssColor(i)}`,
      onpointerdown: (e) => grab(i, e as PointerEvent),
      onkeydown: (e) => keys(i, e as KeyboardEvent),
    }, c.callsign));
  const rack = el('div', { class: 'rack' }, band, tray, ...strips);
  host.append(el('div', { class: 'fdm' }, form, el('div', { class: 'spectrum' }, reason, rack)));

  const scale = () => band.clientWidth / input.rented!;

  function layout(): void {
    const total = n * (TRAY_WIDTH + 10) - 10;
    strips.forEach((b, i) => {
      const pos = input.positions[i] ?? null;
      const held = drag?.i === i ? drag : null;
      b.classList.toggle('in-band', pos !== null);
      b.classList.toggle('held', !!held);
      b.disabled = locked || input.rented === null;
      const w = pos !== null ? Math.max(26, s.width * scale()) : TRAY_WIDTH;
      const [x, y] = pos !== null ? [pos * scale(), 0]
        : held ? [held.x - held.ratio * w, held.y - 18]
          : [(rack.clientWidth - total) / 2 + i * (TRAY_WIDTH + 10), tray.offsetTop + 8];
      b.style.width = `${w}px`;
      b.style.transform = `translate(${x}px, ${y}px)`;
      b.setAttribute('aria-label', `Kanal ${s.channels[i]!.callsign}, ${pos === null
        ? 'belum dipasang. Tekan Enter untuk memasang'
        : `mulai ${pos} kHz. Panah kiri dan kanan untuk menggeser`}. ${STATUS_TEXT[result.signals[i]!.status]}`);
    });
  }

  /* ---------- Seret: tahan lalu geser, atau klik untuk mengambil dan klik lagi untuk menaruh ---------- */
  function grab(i: number, e: PointerEvent): void {
    if (locked || drag || e.button !== 0) return;
    e.preventDefault();
    const strip = strips[i]!;
    strip.focus({ preventScroll: true });
    const box = strip.getBoundingClientRect();
    const r = rack.getBoundingClientRect();
    drag = {
      i, ratio: (e.clientX - box.left) / box.width, x: e.clientX - r.left, y: e.clientY - r.top,
      startX: e.clientX, startY: e.clientY, moved: false, carry: false,
    };
    layout();
  }

  function track(e: PointerEvent): void {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 5) return;
    drag.moved = true;
    const r = rack.getBoundingClientRect();
    drag.x = e.clientX - r.left;
    drag.y = e.clientY - r.top;
    const inside = drag.y > -40 && drag.y < band.offsetHeight + 6 && drag.x > -60 && drag.x < r.width + 60;
    const position = inside ? snapPosition(s, input.rented!, drag.x / scale() - drag.ratio * s.width) : null;
    if (position !== input.positions[drag.i]) actions.move(drag.i, position, false);
    else layout();
  }

  function drop(): void {
    if (!drag) return;
    const { i } = drag;
    drag = null;
    actions.move(i, input.positions[i] ?? null, true);
  }

  const onUp = (e: PointerEvent) => {
    if (!drag || drag.carry) return;
    track(e); // posisi saat dilepas, bukan gerakan terakhir
    if (drag.moved) drop();
    else drag.carry = true;
  };
  const onDown = (e: Event) => {
    if (!drag?.carry) return;
    e.preventDefault();
    e.stopPropagation();
    drop();
  };
  addEventListener('pointermove', track);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', drop);
  addEventListener('pointerdown', onDown, true);

  function keys(i: number, e: KeyboardEvent): void {
    drag = null; // keyboard mengambil alih dari kanal yang dipegang mouse
    const pos = input.positions[i] ?? null;
    const step = e.key === 'ArrowLeft' ? -STEP : e.key === 'ArrowRight' ? STEP : 0;
    if (e.key === 'Enter' && pos === null) actions.move(i, 0, true);
    else if (step && pos !== null) actions.move(i, snapPosition(s, input.rented!, pos + step), true);
    else if ((e.key === 'Delete' || e.key === 'Backspace') && pos !== null) actions.move(i, null, true);
    else return;
    e.preventDefault();
  }

  /* ---------- Gambar spektrum ---------- */
  const g = canvas.getContext('2d')!;
  let frame = 0;

  function ruler(w: number, h: number, base: number, rented: number): void {
    const k = w / rented;
    const tick = [5, 10, 20, 50, 100].find((v) => v * k >= 46) ?? 100;
    g.textAlign = 'center';
    for (let f = 0; f <= rented; f += STEP) {
      const big = f % tick === 0;
      if (!big && STEP * k < 7) continue;
      g.fillStyle = big ? '#8ea2d2' : '#3a5190';
      g.fillRect(f * k, base, 1, big ? 6 : 3);
      if (big && f > 0 && f * k < w - 76) g.fillText(String(f), f * k, h - 3);
    }
    g.textAlign = 'right';
    g.fillStyle = '#eff3fc';
    g.fillText(`${formatNumber(rented)} kHz`, w - 5, h - 3);
  }

  function signals(w: number, base: number, t: number): void {
    const rented = input.rented;
    g.globalCompositeOperation = 'lighter';
    result.signals.forEach((r, i) => {
      const pos = input.positions[i] ?? null;
      if (rented !== null && pos === null) return;
      // Sebelum menyewa pita, semua sinyal menumpuk di tempat yang sama.
      const k = rented === null ? 8 : w / rented;
      const left = rented === null ? w / 2 - (s.width * k) / 2 : pos! * k;
      const skirt = Math.max(2, (s.guard / 2) * k);
      const start = left - skirt;
      const end = left + s.width * k + skirt;
      const clear = r.status === 'jernih';
      g.fillStyle = cssColor(i);
      g.globalAlpha = clear ? 0.85 : 0.55;
      for (let x = start; x < end; x += 4) {
        const edge = Math.min(1, Math.min(x - start, end - x) / (skirt * 2));
        const wobble = Math.abs(Math.sin(x * 0.9 + t * (7 + i)) * Math.sin(x * 0.37 - t * 5.3 + i * 2));
        const height = (base - TOP) * edge * edge * (3 - 2 * edge) * (1 - (clear ? 0.16 : 0.55) * wobble);
        g.fillRect(x, base - height, 3, height);
      }
    });
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  function gaps(w: number, base: number): void {
    if (input.rented === null) return;
    const k = w / input.rented;
    const colors = { tumpuk: ['#ff6b6bcc', ''], kurang: ['#ffa552aa', '#ffe0bd'], cukup: ['#67e0a022', '#9fe9c2'] } as const;
    g.textAlign = 'center';
    for (const gap of result.gaps) {
      const width = Math.max(2, (gap.to - gap.from) * k);
      const x = gap.from * k;
      const [fill, ink] = colors[gap.kind];
      g.fillStyle = fill;
      g.fillRect(x, TOP, width, base - TOP);
      if (!ink) continue;
      g.fillStyle = ink;
      g.fillText(String(gap.to - gap.from), x + width / 2, TOP + 13);
    }
  }

  function draw(now: number): void {
    frame = requestAnimationFrame(draw);
    const w = band.clientWidth;
    const h = band.clientHeight;
    const dpr = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      layout();
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = "12px 'B612 Mono', monospace";
    const base = h - 22;
    if (input.rented !== null) ruler(w, h, base, input.rented);
    signals(w, base, now / 1000);
    gaps(w, base);
  }

  return {
    render(r, i) {
      result = r;
      input = i;
      const has = (...list: string[]) => r.signals.some((x) => list.includes(x.status));
      reason.textContent = r.reason;
      reason.dataset.tone = r.passed ? 'good' : has('rusak', 'terpotong') ? 'bad' : has('derau') ? 'warn' : 'info';
      strips.forEach((b, k) => { b.dataset.status = r.signals[k]!.status; });
      submit.textContent = i.rented === null ? 'Sewa pita' : 'Sewa ulang (−15)';
      hintText.textContent = i.hintsUsed ? hints[i.hintsUsed - 1]! : '';
      hintButton.hidden = i.hintsUsed >= hints.length;
      layout();
      frame ||= requestAnimationFrame(draw);
    },
    lock() {
      locked = true;
      drag = null;
      field.disabled = submit.disabled = hintButton.disabled = true;
      layout();
    },
    dispose() {
      cancelAnimationFrame(frame);
      removeEventListener('pointermove', track);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', drop);
      removeEventListener('pointerdown', onDown, true);
    },
  };
}
