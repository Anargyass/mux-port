// Pemain otomatis untuk uji regresi. Tempel di konsol browser pada beranda game, lalu jalankan: await playAll(3)
// Hanya membaca dan menekan apa yang terlihat di layar, seperti pemain biasa.
(() => {
  window.errs = [];
  addEventListener('error', (e) => errs.push(e.message));
  addEventListener('unhandledrejection', (e) => errs.push(String(e.reason)));
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const fire = (type, node, x, y) =>
    node.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1 }));
  const drag = (card, drop) => {
    const a = $(card).getBoundingClientRect();
    const b = $(drop).getBoundingClientRect();
    fire('pointerdown', $(card), a.x + 9, a.y + 9);
    fire('pointermove', document.body, a.x + 30, a.y + 30);
    fire('pointerup', document.body, b.x + b.width / 3, b.y + b.height / 2);
  };
  const num = (t) => Number(t.match(/[\d.,]+/)[0].replace(/\./g, '').replace(',', '.'));
  const facts = () => $$('.facts dd').map((d) => num(d.textContent));
  const lock = (v) => { $('#lock').value = String(v).replace('.', ','); $('form').requestSubmit(); };
  const until = (word, key) => { for (let i = 0; i < 9 && new RegExp(word).test($('.reason').textContent); i++) $(key).click(); };
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

  const play = [
    function fdm() {
      const [n, width, guard] = facts();
      $('#rent').value = n * width + (n - 1) * guard;
      $('form').requestSubmit();
      $$('.strip').forEach((b, i) => {
        const key = (k) => b.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
        key('Enter');
        for (let g = 0; g < 400 && Number((b.getAttribute('aria-label').match(/mulai (\d+)/) || [])[1]) !== i * (width + guard); g++) key('ArrowRight');
      });
    },
    function wdm() {
      const reference = facts()[2];
      const lasers = new Map($$('[data-drag^="l"]').map((x) => [num(x.textContent), x.dataset.drag]));
      [...lasers].forEach(([, id], i) => drag(`[data-drag="${id}"]`, `[data-drop="l${i}"]`));
      lock(Math.round(3e6 / reference) / 10);
      const filters = $$('[data-drag^="f"]').map((x) => [x.dataset.drag, num(x.textContent)]);
      [...lasers].forEach(([f], i) => drag(`[data-drag="${filters.find((x) => Math.abs(x[1] - 3e5 / f) <= 1)[0]}"]`, `[data-drop="f${i}"]`));
    },
    function sync() {
      const [n, rate] = facts();
      lock(n * rate);
      for (let i = 0; i < n; i++) drag(`[data-drag="s${i}"]`, `[data-drop="${i}"]`);
    },
    function stat() {
      until('kurangi', '[data-key="by-1"]');
      const slots = $$('.pkt.addr');
      lock(Math.round((slots.filter((x) => !x.classList.contains('none')).length / slots.length) * 100));
    },
    function spread() {
      const wide = $$('[data-drag^="p"]').find((x) => new Set(x.getAttribute('aria-label').match(/\d/g)).size === 8).dataset.drag;
      drag(`[data-drag="${wide}"]`, '[data-drop="sender"]');
      drag(`[data-drag="${wide}"]`, '[data-drop="receiver"]');
      until('sewaktu', '[data-key="by1"]');
      lock(1000 / facts()[0]);
    },
    function cdma() {
      const [n, data, chip] = facts();
      lock(chip / data);
      const cards = $$('.card[data-drag]').map((x) => [x.dataset.drag, [...x.textContent].map((c) => (c === '+' ? 1 : -1))]);
      const find = (from, got) => {
        if (got.length === n) return got;
        for (let i = from; i < cards.length; i++) {
          const r = got.every((x) => dot(x[1], cards[i][1]) === 0) && find(i + 1, [...got, cards[i]]);
          if (r) return r;
        }
        return null;
      };
      find(0, []).forEach(([id], u) => drag(`[data-drag="${id}"]`, `[data-drop="${u}"]`));
      $$('.cells').map((x) => [...x.children].reduce((s, y) => s + Number(y.textContent.replace('−', '-')), 0))
        .forEach((sum, i) => $(`[data-key="g${i}${sum > 0 ? '1' : sum < 0 ? '0' : 'diam'}"]`).click());
      $('[data-key=go]').click();
    },
  ];

  window.playOne = async (m) => {
    $$('.sign')[m].click();
    await wait(80);
    try { play[m](); } catch (e) { errs.push(`${play[m].name}: ${e.message}`); }
    muxport.stage.advance(0.5);
    if ($('.skip')) $('.skip').click();
    for (let i = 0; i < 50 && !$('.report'); i++) await wait(100);
    const score = $('.report .score')?.getAttribute('aria-label') ?? `GAGAL (${$('.reason')?.textContent})`;
    return `${play[m].name} ${score}`;
  };

  window.playAll = async (rounds = 1) => {
    const out = [];
    for (let r = 0; r < rounds; r++) {
      for (let m = 0; m < play.length; m++) {
        out.push(await playOne(m));
        $('.back').click();
        $$('dialog[open]').forEach((d) => d.close()); // layar penutup setelah misi keenam
        await wait(60);
      }
      const { geometries, textures } = muxport.stage.renderer.info.memory;
      out.push(`memori ${geometries}/${textures}, label ${$$('#labels>*').length}`);
    }
    return { out, errs };
  };
})();

// Pemain curang: isian aneh, lalu ratusan aksi acak. Harus tanpa galat, tanpa NaN, dan tidak pernah macet.
window.cheat = async (steps = 250) => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const fire = (type, node, x, y) =>
    node.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1 }));
  const out = [];
  for (let m = 0; m < 6; m++) {
    $$('.sign')[m].click();
    const name = $('.bar h1').textContent;
    const field = () => $('#lock') ?? $('#rent');
    const submit = (v) => { field().value = v; $('#console form').requestSubmit(); };
    let refused = 0;
    for (const v of ['', 'abc', '-5', '0', '1e999', 'NaN', '99999999999', '1.2.3,4']) { submit(v); if ($('.error')?.textContent) refused++; }
    let wins = 0;
    const reasons = new Set();
    for (let i = 0; i < steps; i++) {
      const card = any($$('#console [data-drag]:not(:disabled), #console .strip:not(:disabled)'));
      const roll = Math.random();
      if (roll < 0.55 && card) {
        const place = any([...$$('#console [data-drop], #console .band'), document.body]);
        const a = card.getBoundingClientRect();
        const b = place.getBoundingClientRect();
        fire('pointerdown', card, a.x + 5, a.y + 5);
        fire('pointermove', document.body, a.x + 40, a.y - 20);
        fire('pointerup', document.body, b.x + Math.random() * b.width, b.y + b.height / 2);
      } else if (roll < 0.9) any($$('#console button:not(:disabled):not(.primary):not([data-drag]):not(.strip)'))?.click();
      else if (field() && !field().disabled) submit(String(Math.ceil(Math.random() * 400)));
      const text = $('#console').textContent + $('#labels').textContent;
      if (/NaN|undefined|Infinity|\[object/.test(text)) errs.push(`${name}: teks rusak`);
      if ($('.reason')) reasons.add($('.reason').textContent.replace(/\d+/g, 'n').slice(0, 38));
      muxport.stage.advance(0.08);
      if ($('.skip') || $('.report')) { wins++; $('.back').click(); await 0; $$('.sign')[m].click(); }
    }
    const ghosts = $$('.ghost').length;
    $('.back').click();
    out.push(`${name}: ${refused}/8 isian ditolak, ${reasons.size} pesan sebab, ${wins} menang acak, sisa ${ghosts + $$('.ghost').length}`);
    await new Promise((r) => setTimeout(r, 50));
  }
  return { out, errs };
};
