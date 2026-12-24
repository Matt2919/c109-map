// The company booths (企業ブース) in West 3·4 and South 3·4: a tab that lists them, and their two halls on the Map tab.
// The same file and the same screens in every version of the web map: change all copies together.
// The page calls C109Corp.init({ data, picture, isStar, isDone, toggle, showOnMap }) once, then list(query), map(hall, query) and hide().
const C109Corp = (() => {
  const CATS = {
    game: ['Games', '#2f6fed'], adult: ['Adult games', '#e0457b'], anime: ['Anime and goods', '#d9730d'], vtuber: ['VTubers and music', '#8b4fd9'],
    shop: ['Shops and publishers', '#2b8a3e'], maker: ['Cosplay, gear and craft', '#0c8599'], food: ['Food and drink', '#8d6e4f'], other: ['Other', '#5058c8'],
  };
  const HALLS = { W: 'West 3·4', S: 'South 3·4' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plain = (s) => s.normalize('NFKC').toLowerCase();
  const key = (no) => 'corp:' + no;
  let host = null, root = null, data = null, loading = null, failed = false;
  let mode = '', hall = '', kind = '', only = new Set(), query = '', open = '', revealed = false;   // mode: '', 'list' or 'map'
  let plan = 'W', picked = '', view = null;   // on the map (null: not looked at yet); k is the zoom, x and y are the plan's middle, in pixels from the middle of the box

  const css = `
  #corp{display:none;flex:1;min-width:0;overflow:auto;background:var(--bg);-webkit-overflow-scrolling:touch}
  #corp button{font:inherit;color:inherit;cursor:pointer}
  #corp .seg button.on{color:#fff}
  #corp .cz-wrap{max-width:1240px;margin:0 auto;padding:12px 16px calc(28px + env(safe-area-inset-bottom,0px))}
  #corp .cz-page{max-width:820px}
  #corp .cz-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}
  #corp .cz-bar select{border:1px solid var(--line);border-radius:17px;min-height:34px;padding:4px 10px;background:var(--card);color:var(--ink);font-size:13px}
  #corp .cz-chip{display:inline-flex;align-items:center;gap:6px;min-height:34px;border:1px solid var(--line);border-radius:17px;padding:4px 12px;background:var(--card);font-size:13px;white-space:nowrap}
  #corp .cz-chip.on{background:var(--acc);border-color:var(--acc);color:#fff}
  #corp .cz-chip i{width:9px;height:9px;border-radius:50%;flex:none}
  #corp .cz-count{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
  #corp .cz-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:10px}
  #corp.cz-onmap{overflow:hidden;position:relative}
  #corp .cz-map{position:absolute;inset:0 0 calc(54px + env(safe-area-inset-bottom,0px));touch-action:none;cursor:grab}
  #corp .cz-map svg{display:block;width:100%;height:100%;user-select:none;-webkit-user-select:none}
  #corp .cz-map g[data-booth]{cursor:pointer;outline:none}
  #corp .cz-map g[data-booth]:focus-visible rect{stroke:var(--ink);stroke-width:3}
  #corp .cz-float{position:absolute;left:0;right:0;bottom:0;padding:0 10px calc(10px + env(safe-area-inset-bottom,0px));display:grid;gap:8px;pointer-events:none}
  #corp .cz-float>*{pointer-events:auto}
  #corp .cz-zoom{justify-self:end;display:flex;gap:6px}
  #corp .cz-zoom button{width:44px;height:44px;border:1px solid var(--line);border-radius:10px;background:var(--card);font-size:20px}
  #corp .cz-float .cz-card{max-width:560px;width:100%;box-shadow:0 4px 18px #0004}
  #corp .cz-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}#corp .cz-chips .cz-chip{flex:none}
  #corp .cz-note{color:var(--mut);font-size:12px;margin:0}
  #corp h2{font-size:13px;color:var(--mut);margin:14px 2px 6px}#corp h2:first-child{margin-top:0}
  #corp .cz-card{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden}
  #corp .cz-row{display:flex;gap:10px;padding:10px 8px 10px 12px;border-bottom:1px solid var(--line);align-items:flex-start}
  #corp .cz-card>.cz-row:last-child{border-bottom:0}
  #corp .cz-no{flex:none;color:#fff;font-weight:700;font-size:13px;border-radius:6px;padding:3px 0;width:46px;text-align:center;font-variant-numeric:tabular-nums}
  #corp .cz-open{flex:1;min-width:0;text-align:left;border:0;background:none;padding:0}
  #corp .cz-open b{font-size:15px}#corp .cz-open small{color:var(--mut);display:block}
  #corp .cz-sum{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;color:var(--mut);font-size:13px;margin-top:2px}
  #corp .cz-tags{display:flex;gap:10px;flex-wrap:wrap;font-size:12px;color:var(--mut);margin-top:3px}
  #corp .cz-mark{flex:none;width:40px;height:40px;border:0;background:none;color:var(--mut);font-size:18px;border-radius:8px;opacity:.7}
  #corp .cz-mark.star.on{color:#e0a800;opacity:1}#corp .cz-mark.done.on{color:#22a052;opacity:1}
  #corp .ba{color:var(--acc);font-weight:600}#corp .r18{color:#e0457b;font-weight:600}
  #corp .cz-pad{padding:12px 14px}#corp .cz-pad p{margin:0}#corp .cz-pad p+p{margin-top:6px}
  #corp .cz-item{padding:9px 14px;border-bottom:1px solid var(--line)}#corp .cz-item:last-child{border-bottom:0}
  #corp .cz-item div{display:flex;gap:10px;justify-content:space-between}
  #corp .cz-item span{font-weight:700;white-space:nowrap;max-width:46%;overflow-wrap:anywhere;white-space:normal;text-align:right}
  #corp .cz-item small{display:block;color:var(--mut);overflow-wrap:anywhere}
  #corp .cz-new{color:#d9730d;font-size:11px;font-weight:700}
  #corp .cz-pics{display:flex;gap:8px;overflow-x:auto;padding:10px}
  #corp .cz-pics img{height:230px;border-radius:8px;cursor:pointer}#corp .cz-pics.blur img{filter:blur(18px)}
  #corp a{color:var(--acc);overflow-wrap:anywhere}
  #corp :is(button,a):focus-visible{outline:2px solid var(--acc);outline-offset:1px}
  body.corp-mode #main>:not(#corp){display:none!important}
  body.corp-mode :is(#sidebtn,#hdr-filters,#fltbtn,#en){display:none!important}
  body.corp-list :is(#days,#hall,#daysel){display:none!important}
  @media(max-width:860px){
    #corp .cz-wrap{padding:10px 10px calc(28px + env(safe-area-inset-bottom,0px))}
    #corp .cz-bar{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -10px 8px;padding:0 10px}#corp .cz-bar>*{flex:none}
    #corp .cz-grid{grid-template-columns:minmax(0,1fr)}
  }`;

  function init(options) {
    host = options;
    document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
    root = Object.assign(document.createElement('div'), { id: 'corp' });
    document.querySelector('#main').append(root);
    root.addEventListener('click', onClick);
    root.addEventListener('change', (e) => { if (e.target.dataset.pick === 'hall') hall = e.target.value; else if (e.target.dataset.pick === 'kind') kind = e.target.value; else return; draw(true); });
    root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-booth]')) { e.preventDefault(); pick(e.target.dataset.booth); root.querySelector(`g[data-booth="${picked}"]`)?.focus(); } });
    root.addEventListener('pointerdown', onDown); root.addEventListener('pointermove', onMove);
    for (const type of ['pointerup', 'pointercancel']) root.addEventListener(type, onUp);
    root.addEventListener('wheel', (e) => { if (e.target.closest('.cz-map')) { e.preventDefault(); move(e.clientX, e.clientY, 0, 0, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))); } }, { passive: false });
    new ResizeObserver(() => { if (mode === 'map') paint(); }).observe(root);
  }
  function load() {
    failed = false;
    return loading ||= host.data().then((d) => {
      for (const b of d.booths) {
        b.info ||= {}; b.free ||= []; b.stage ||= []; b.links ||= []; b.pics ||= []; b.info.i ||= []; b.info.n ||= [];
        b.name = b.en || b.ja;
        b.text = plain([b.no, b.ja, b.en, b.sell, b.desc, b.info.s, b.hall, ...b.free, ...b.stage, ...b.info.i.flatMap((i) => [i[0], i[1]])].join(' '));
      }
      data = d;
    }).catch((e) => { loading = null; failed = true; throw e; });
  }
  function find(q) {
    const words = plain(q).split(/\s+/).filter(Boolean);
    return data && words.length ? data.booths.filter((b) => words.every((w) => b.text.includes(w))) : [];
  }
  /** How many booths match, for the number on the tab. */
  const count = async (q) => { if (!q.trim()) return 0; await load(); return find(q).length; };

  const keep = (b) => (!kind || b.cat === kind) && (!only.has('star') || host.isStar(key(b.no))) && (!only.has('ba') || b.ba) && (!only.has('free') || b.free.length);
  const shown = () => (query.trim() ? find(query) : data.booths).filter(keep);
  const color = (b) => (CATS[b.cat] || CATS.other)[1];

  const box = () => root.querySelector('.cz-map');
  /** Pixels for each unit of the plan when it fills the box. */
  function fit() { const p = data.maps[plan], r = box(); return Math.min((r.clientWidth - 16) / p.w, (r.clientHeight - 16) / p.h); }
  function home() {   // where a hall opens: close enough to read most names, at the left and top of the plan
    const p = data.maps[plan], r = box(), k = Math.max(1, 1 / fit()), s = fit() * k;
    view = { k, x: plan === 'W' ? Math.max(0, (p.w * s - r.clientWidth) / 2 + 8) : 0, y: Math.max(0, (p.h * s - r.clientHeight) / 2 + 8) };
  }
  function paint() {   // draws the plan at the zoom and place of `view`
    if (!data || !box() || !box().clientWidth) return;
    if (!view) home();
    const p = data.maps[plan], r = box(), s = fit() * view.k, w = r.clientWidth / s, h = r.clientHeight / s;
    const lit = query.trim() || kind || only.size ? new Set(shown().map((b) => b.no)) : null;
    r.innerHTML = mapSVG(plan, lit, picked, s, [p.w / 2 - view.x / s - w / 2, p.h / 2 - view.y / s - h / 2, w, h]);
  }
  function move(cx, cy, dx, dy, zoom) {   // drags by dx, dy and zooms around the point cx, cy of the window
    const r = box().getBoundingClientRect(), k = Math.min(Math.max(view.k * zoom, 1), 10), x = cx - r.left - r.width / 2, y = cy - r.top - r.height / 2, by = k / view.k;
    const lx = r.width * (k - 1) / 2, ly = r.height * (k - 1) / 2, clamp = (v, l) => Math.min(Math.max(v, -l), l);
    view = { k, x: clamp((view.x - x) * by + x + dx, lx), y: clamp((view.y - y) * by + y + dy, ly) };
    paint();
  }
  const zoomBy = (z) => { const r = box().getBoundingClientRect(); move(r.left + r.width / 2, r.top + r.height / 2, 0, 0, z); };
  const fingers = new Map();
  let travel = 0;
  function onDown(e) {
    if (!e.target.closest('.cz-map') || e.button) return;
    if (!fingers.size) travel = 0;
    fingers.set(e.pointerId, [e.clientX, e.clientY]); box().setPointerCapture(e.pointerId);
  }
  function onMove(e) {
    const was = fingers.get(e.pointerId); if (!was) return;
    const now = [e.clientX, e.clientY], other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    travel += Math.hypot(now[0] - was[0], now[1] - was[1]);
    if (travel < 5) return;   // a tap may shake a little
    fingers.set(e.pointerId, now);
    if (!other) move(now[0], now[1], now[0] - was[0], now[1] - was[1], 1);
    else move((now[0] + other[0]) / 2, (now[1] + other[1]) / 2, (now[0] - was[0]) / 2, (now[1] - was[1]) / 2, Math.hypot(now[0] - other[0], now[1] - other[1]) / Math.max(1, Math.hypot(was[0] - other[0], was[1] - other[1])));
  }
  function onUp(e) {
    if (!fingers.delete(e.pointerId) || fingers.size || travel >= 5 || e.type === 'pointercancel') return;
    // the booth under the finger, or the closest within reach: the small ones by the walls are 9 units wide
    const r = box().getBoundingClientRect(), p = data.maps[plan], s = fit() * view.k;
    const x = p.w / 2 + (e.clientX - r.left - r.width / 2 - view.x) / s, y = p.h / 2 + (e.clientY - r.top - r.height / 2 - view.y) / s;
    const off = (b) => Math.hypot(Math.max(b.box[0] - x, 0, x - b.box[0] - b.box[2]), Math.max(b.box[1] - y, 0, y - b.box[1] - b.box[3]));
    const near = data.booths.filter((b) => b.map === plan && b.box?.length === 4).sort((a, b) => off(a) - off(b))[0];
    if (near && off(near) <= 14 / s) pick(near.no);
  }
  function pick(no) { picked = picked === no ? '' : no; drawFloat(); paint(); }

  function mapSVG(which, lit, focus, scale, viewBox) {
    const p = data.maps[which], booths = data.booths.filter((b) => b.map === which && b.box?.length === 4);
    const rect = ([x, y, w, h], more) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${more}/>`;
    let s = `<svg viewBox="${viewBox.map((v) => v.toFixed(2)).join(' ')}" role="group" aria-label="Map of the corporate booths, ${HALLS[which]}" font-family="system-ui,sans-serif">`
      + `<polygon points="${p.outline.map((q) => q.join()).join(' ')}" fill="var(--mut)" fill-opacity=".1" stroke="var(--mut)"/>`
      + p.gray.map((r) => rect(r, 'fill="var(--mut)" fill-opacity=".3"')).join('') + p.doors.map((r) => rect(r, 'rx="3" fill="#e0457b" fill-opacity=".4"')).join('')
      + p.wc.map((w) => `<text x="${w.x}" y="${w.y}" font-size="15" text-anchor="middle" dominant-baseline="central" fill="${w.k === 'f' ? '#e0457b' : '#2f6fed'}">${w.k === 'f' ? '♀' : '♂'}</text>`).join('')
      + p.info.map(([x, y]) => `<text x="${x}" y="${y}" font-size="15" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="#d9730d">ⓘ</text>`).join('');
    for (const b of booths) {
      const [x, y, w, h] = b.box, on = !lit || lit.has(b.no), done = host.isDone(key(b.no)), star = host.isStar(key(b.no)), cx = x + w / 2;
      const edge = b.no === focus ? 'stroke="#e03131" stroke-width="3.5"' : star ? 'stroke="#e0a800" stroke-width="3"' : 'stroke="var(--card)" stroke-width=".8"';
      s += `<g data-booth="${b.no}" tabindex="0" role="button" aria-label="Booth ${b.no}, ${esc(b.name)}"><title>${b.no} ${esc(b.name)}</title>`
        + rect(b.box, `rx="1.5" fill="${on ? color(b) : 'var(--mut)'}" fill-opacity="${on ? (done ? 0.4 : 1) : 0.45}" ${edge}`);
      const label = (tx, ty, size, fill, text) => `<text x="${tx}" y="${ty}" font-size="${size.toFixed(2)}" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="${fill}">${text}</text>`;
      if (w < 12) s += `<rect x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" fill="transparent"/>`;   // easier to hit
      // its name, sized to fit (corporate_labels.py); in a booth, the number above it, or alone while the name is too small to read
      const lines = ({ l, f, r, b: [bx, by, bw, bh] }, number, fill) => {
        const head = number ? 0.95 * f : 0, mx = (bx + bw / 2).toFixed(1), top = by + bh / 2 - (head + 1.12 * f * l.length) / 2;
        const text = (number ? label(mx, top + head / 2, 0.8 * f, fill, b.no) : '') + l.map((t, i) => label(mx, (top + head + 1.12 * f * (i + 0.5)).toFixed(2), f, fill, esc(t))).join('');
        return r ? `<g transform="rotate(-90 ${bx + bw / 2} ${by + bh / 2})">${text}</g>` : text;
      };
      if (b.tagNo?.f * scale >= 5.2) s += lines(b.tagNo, true, '#fff');
      else if (b.tag?.f * scale >= 4.1) s += lines(b.tag, false, b.tagNo ? '#fff' : 'var(--ink)');
      else if (w >= 12) { const size = Math.min(w / 2.6, h * 0.75, Math.max(7.4, 10 / scale)); if (size * scale >= 5) s += label(cx, y + h / 2, size, '#fff', b.no); }
      s += '</g>';
    }
    return s + '</svg>';
  }

  const mark = (no, kind) => {
    const on = kind === 'star' ? host.isStar(key(no)) : host.isDone(key(no)), name = kind === 'star' ? 'Starred' : 'Visited';
    return `<button class="cz-mark ${kind}${on ? ' on' : ''}" data-mark="${kind}" data-no="${no}" aria-pressed="${on}" aria-label="${name}: booth ${no}" title="${name}">${kind === 'star' ? '★' : '✓'}</button>`;
  };
  const kinds = (b) => (b.ba ? '<span class="ba">Blue Archive</span>' : '') + (b.adult ? '<span class="r18">18+</span>' : '');
  const place = (b) => `${b.hall} (4F), booth ${b.no}`;
  const row = (b, details) => `<div class="cz-row"><span class="cz-no" style="background:${color(b)}">${b.no}</span>`
    + `<button class="cz-open" data-open="${b.no}"><b>${esc(b.name)}</b><small>${esc(b.name === b.ja ? b.hall : `${b.hall} · ${b.ja}`)}</small><span class="cz-sum">${esc(b.info.s || b.sell)}</span>`
    + `<span class="cz-tags">${details ? '<span class="ba">Details</span>' : ''}${b.info.i.length ? `<span>${b.info.i.length} item${b.info.i.length === 1 ? '' : 's'}</span>` : ''}${b.free.length ? '<span>Free gifts</span>' : ''}${b.stage.length ? '<span>Events</span>' : ''}${kinds(b)}</span></button>`
    + `${mark(b.no, 'done')}${mark(b.no, 'star')}${details ? '<button class="cz-mark" data-close="1" aria-label="Close">✕</button>' : ''}</div>`;
  const chip = (attr, id, name, on, dot) => `<button class="cz-chip${on ? ' on' : ''}" data-${attr}="${id}" aria-pressed="${on}">${dot ? `<i style="background:${dot}"></i>` : ''}${name}</button>`;
  const flags = () => chip('only', 'star', '★ Starred', only.has('star')) + chip('only', 'ba', 'Blue Archive', only.has('ba')) + chip('only', 'free', 'Free gifts', only.has('free'));
  const select = (id, title, value, options) => `<select data-pick="${id}" aria-label="${title}"><option value="">Every ${title.toLowerCase()}</option>${options.map(([v, name]) => `<option value="${v}"${v === value ? ' selected' : ''}>${name}</option>`).join('')}</select>`;

  function listHTML() {
    const rows = shown().filter((b) => !hall || b.map === hall).sort((a, b) => (a.map === b.map ? a.hall.localeCompare(b.hall) || a.no.localeCompare(b.no) : a.map === 'W' ? -1 : 1));
    return `<div class="cz-wrap">
      <div class="cz-bar">${select('hall', 'Hall', hall, Object.entries(HALLS))}${select('kind', 'Kind', kind, Object.entries(CATS).map(([id, [name]]) => [id, name]))}${flags()}</div>
      ${rows.length ? `<div class="cz-count"><span class="cz-note">${rows.length} booth${rows.length === 1 ? '' : 's'}</span><button class="cz-chip" data-tomap="${rows[0].map}">Show on map</button></div>
      <div class="cz-grid">${rows.map((b) => `<div class="cz-card">${row(b)}</div>`).join('')}</div>`
      : `<p class="cz-note">Nothing matches. ${hall || kind || only.size ? '<button class="cz-chip" data-clear="1">Clear the filters</button>' : ''}</p>`}
      <p class="cz-note" style="margin-top:14px">The same booths all three days, on the 4th floor. From the official C109 corporate booth pamphlet and each booth's own page and X posts, put into English by AI, so check prices at the booth. Updated ${esc(data.updated)}.</p>
    </div>`;
  }
  /** What lies over the map: the zoom buttons, the booth you picked, and the kinds in this hall. */
  function drawFloat() {
    const b = data.booths.find((x) => x.no === picked), here = data.booths.filter((x) => x.map === plan), float = root.querySelector('.cz-float'), at = float.querySelector('.cz-chips')?.scrollLeft || 0;
    float.innerHTML = `<div class="cz-zoom"><button data-zoom="1.6" aria-label="Zoom in">+</button><button data-zoom="0.625" aria-label="Zoom out">−</button><button data-zoom="0" aria-label="Fit hall">⤢</button></div>
      ${b ? `<div class="cz-card">${row(b, true)}</div>` : ''}
      <div class="cz-chips">${flags()}${Object.entries(CATS).map(([id, [name, c]]) => { const n = here.filter((x) => x.cat === id).length; return n ? chip('kind', id, `${name} ${n}`, kind === id, c) : ''; }).join('')}</div>`;
    float.querySelector('.cz-chips').scrollLeft = at;
  }

  function boothHTML(b) {
    const card = (title, inner) => (inner ? `<h2>${title}</h2><div class="cz-card">${inner}</div>` : '');
    const texts = (list) => (list.length ? `<div class="cz-pad">${list.map((t) => `<p>${esc(t)}</p>`).join('')}</div>` : '');
    const pics = host.picture ? b.pics.map((f) => `<img src="${esc(host.picture(f))}" alt="Picture from ${esc(b.name)}" loading="lazy">`).join('') : '';
    const links = b.links.filter((l) => /^https?:\/\//.test(l.u)).map((l) => `<p><a href="${esc(l.u)}" target="_blank" rel="noopener noreferrer">${esc(l.t)}</a></p>`).join('');
    return `<div class="cz-wrap cz-page">
      <div class="cz-bar"><button class="cz-chip" data-back="1">‹ Back</button><button class="cz-chip on" data-here="${b.no}">Show on map</button></div>
      <div class="cz-card"><div class="cz-row"><div style="flex:1;min-width:0"><b style="font-size:19px">${esc(b.name)}</b>${b.name !== b.ja ? `<br><span class="cz-note">${esc(b.ja)}</span>` : ''}
        <div class="cz-tags"><span style="color:${color(b)};font-weight:600">${(CATS[b.cat] || CATS.other)[0]}</span>${kinds(b)}</div>
        <p style="margin:6px 0 0"><b>${esc(place(b))}</b> · all three days</p></div>${mark(b.no, 'done')}${mark(b.no, 'star')}</div></div>
      ${card(b.adult && !revealed ? 'Pictures · 18+, select one to show them' : 'Pictures', pics && `<div class="cz-pics${b.adult && !revealed ? ' blur' : ''}">${pics}</div>`)}
      ${card('What they sell', texts([b.info.s, b.info.h].filter(Boolean)))}
      ${card(`Items (${b.info.i.length})`, b.info.i.map(([en, ja, type, price, info, isNew]) => `<div class="cz-item"><div><b>${esc(en || ja)}${isNew ? ' <i class="cz-new">New</i>' : ''}</b><span>${esc(price)}</span></div>${ja && ja !== en ? `<small>${esc(ja)}</small>` : ''}${type || info ? `<small>${esc([type, info].filter(Boolean).join(' · '))}</small>` : ''}</div>`).join(''))}
      ${card('Free gifts and bonuses', texts(b.free))}${card('Stage and guests', texts(b.stage))}${card('Notes', texts(b.info.n))}${card("Couldn't read", texts([b.info.u].filter(Boolean)))}
      ${card('In the pamphlet (Japanese)', texts([b.sell, b.desc].filter(Boolean)))}${card('Links', links && `<div class="cz-pad">${links}</div>`)}
      <p class="cz-note" style="margin-top:14px">Put into English by AI from the booth's own page and X posts. Check prices at the booth. Updated ${esc(data.updated)}.</p>
    </div>`;
  }

  function draw(keepPlace) {
    if (!root) return;
    if (!data) { root.innerHTML = `<div class="cz-wrap"><p class="cz-note">${failed ? 'Could not load the corporate booths. <button class="cz-chip" data-retry="1">Try again</button>' : 'Loading the corporate booths…'}</p></div>`; return; }
    root.classList.toggle('cz-onmap', mode === 'map');
    if (mode === 'map') { if (!box()) root.innerHTML = '<div class="cz-map"></div><div class="cz-float"></div>'; drawFloat(); paint(); return; }
    const top = root.scrollTop, bar = root.querySelector('.cz-bar')?.scrollLeft || 0, b = data.booths.find((x) => x.no === open);
    root.innerHTML = b ? boothHTML(b) : listHTML();
    root.scrollTop = keepPlace ? top : 0;
    if (keepPlace) root.querySelector('.cz-bar').scrollLeft = bar;
  }
  let listTop = 0;
  function go(no) {
    if (!open) listTop = root.scrollTop;
    open = no; revealed = false;
    draw(); address();
    if (!no) root.scrollTop = listTop;
  }
  function address() {   // a booth can be linked to: ?corp=2521
    try { const u = new URL(location.href); u.search = ''; if (open) u.searchParams.set('corp', open); history.replaceState(null, '', u); } catch (e) {}
  }
  function onClick(e) {
    const t = e.target.closest('[data-mark],[data-open],[data-only],[data-kind],[data-zoom],[data-tomap],[data-here],[data-clear],[data-close],[data-back],[data-retry],.cz-pics img');
    if (!t) return;
    e.stopPropagation();
    const d = t.dataset;
    if (d.mark) { host.toggle(key(d.no), d.mark); draw(true); }
    else if (d.open) { if (mode === 'map') { host.openTab(); open = d.open; draw(); address(); } else go(d.open); }
    else if (d.only) { only.has(d.only) ? only.delete(d.only) : only.add(d.only); draw(true); }
    else if (d.kind) { kind = kind === d.kind ? '' : d.kind; draw(true); }
    else if (d.zoom) { if (+d.zoom) zoomBy(+d.zoom); else { view = { k: 1, x: 0, y: 0 }; paint(); } }
    else if (d.tomap) host.showOnMap(d.tomap);
    else if (d.here) {
      const b = data.booths.find((x) => x.no === d.here);
      picked = ''; host.showOnMap(b.map); picked = b.no; drawFloat();
      const p = data.maps[b.map], s = fit() * 3;   // in the middle, large enough to read its neighbors' names
      view = { k: 3, x: (p.w / 2 - b.box[0] - b.box[2] / 2) * s, y: (p.h / 2 - b.box[1] - b.box[3] / 2) * s };
      paint();
    }
    else if (d.clear) { hall = kind = ''; only.clear(); draw(); }
    else if (d.close) pick(picked);
    else if (d.back) go('');
    else if (d.retry) start();
    else if (t.closest('.blur')) { revealed = true; draw(true); }
    else window.open(t.src, '_blank', 'noopener');
  }
  function start() {
    document.body.classList.add('corp-mode');
    document.body.classList.toggle('corp-list', mode === 'list');
    root.style.display = 'block';
    draw(true);
    if (!data) load().then(() => { if (mode) { draw(); if (open) address(); } }, () => draw());
  }
  /** The Corporate tab. A new search goes back to the list. */
  function list(q = '', booth = '') {
    if (q !== query) open = '';
    query = q; mode = 'list';
    if (booth) open = booth;
    start();
  }
  /** A company hall on the Map tab: 'W' or 'S'. */
  function map(which, q = '') {
    if (which !== plan) { plan = which; picked = ''; view = null; }
    if (mode !== 'map') { root.innerHTML = ''; if (open) { open = ''; address(); } }
    query = q; mode = 'map';
    start();
  }
  function hide() {
    if (!mode) return;
    mode = '';
    document.body.classList.remove('corp-mode', 'corp-list');
    root.style.display = 'none';
    if (open) { open = ''; address(); }
  }
  return { init, list, map, hide, count, halls: HALLS };
})();
