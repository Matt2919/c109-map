// The "Corporate" tab: the 127 company booths (企業ブース) in West 3·4 and South 3·4, what they sell and where.
// The same file and the same screen in every version of the web map: change all copies together.
// The page calls C109Corp.init({ data, picture, isStar, isDone, toggle }) once, then show(query) and hide().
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
  let hall = 'W', filter = '', query = '', open = '', big = false, revealed = false;

  const css = `
  #corp{display:none;flex:1;min-width:0;overflow:auto;background:var(--bg);-webkit-overflow-scrolling:touch}
  #corp button{font:inherit;color:inherit;cursor:pointer}
  #corp .seg button.on{color:#fff}
  #corp .cz-wrap{max-width:1240px;margin:0 auto;padding:12px 16px calc(28px + env(safe-area-inset-bottom,0px));display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px;align-items:start}
  #corp .cz-side{position:sticky;top:12px;display:grid;gap:10px}
  #corp .cz-map{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px;overflow:auto;max-height:74vh;touch-action:pan-x pan-y}
  #corp .cz-map svg{display:block;width:100%;height:auto;max-height:70vh;margin:auto;user-select:none;-webkit-user-select:none}
  #corp .cz-map.big svg{width:1500px;max-width:none;max-height:none}
  #corp .cz-map g[data-booth]{cursor:pointer}
  #corp .cz-map g[data-booth]:focus-visible rect{stroke:var(--ink);stroke-width:3}
  #corp .cz-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  #corp .cz-chips{display:flex;gap:6px;flex-wrap:wrap}
  #corp .cz-chip{display:inline-flex;align-items:center;gap:6px;min-height:34px;border:1px solid var(--line);border-radius:17px;padding:4px 12px;background:var(--card);font-size:13px;white-space:nowrap}
  #corp .cz-chip.on{background:var(--acc);border-color:var(--acc);color:#fff}
  #corp .cz-chip i{width:9px;height:9px;border-radius:50%;flex:none}
  #corp .cz-note{color:var(--mut);font-size:12px;margin:0}
  #corp h2{font-size:13px;color:var(--mut);margin:14px 2px 6px}#corp h2:first-child{margin-top:0}
  #corp .cz-card{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden}
  #corp .cz-row{display:flex;gap:10px;padding:10px 8px 10px 12px;border-bottom:1px solid var(--line);align-items:flex-start}
  #corp .cz-row:last-child{border-bottom:0}
  #corp .cz-no{flex:none;color:#fff;font-weight:700;font-size:13px;border-radius:6px;padding:3px 0;width:46px;text-align:center;font-variant-numeric:tabular-nums}
  #corp .cz-open{flex:1;min-width:0;text-align:left;border:0;background:none;padding:0}
  #corp .cz-open b{font-size:15px}#corp .cz-open small{color:var(--mut);display:block}
  #corp .cz-sum{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;color:var(--mut);font-size:13px;margin-top:2px}
  #corp .cz-tags{display:flex;gap:10px;flex-wrap:wrap;font-size:12px;color:var(--mut);margin-top:3px}
  #corp .cz-done b{text-decoration:line-through;color:var(--mut)}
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
  body.corp-mode :is(#days,#hall,#sidebtn,#hdr-filters,#fltbtn,#en){display:none!important}
  @media(max-width:860px){
    #corp .cz-wrap{grid-template-columns:minmax(0,1fr);padding:10px 10px calc(28px + env(safe-area-inset-bottom,0px));gap:12px}
    #corp .cz-side{position:static}
    #corp .cz-chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -10px;padding:0 10px}
    #corp .cz-chip{flex:none}
  }`;

  function init(options) {
    host = options;
    document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
    root = Object.assign(document.createElement('div'), { id: 'corp' });
    document.querySelector('#main').append(root);
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-booth]')) { e.preventDefault(); go(e.target.dataset.booth); } });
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

  const keep = (b) => !filter || (filter === 'star' ? host.isStar(key(b.no)) : filter === 'ba' ? b.ba : filter === 'free' ? b.free.length : b.cat === filter);
  const shown = () => (query.trim() ? find(query) : data.booths).filter(keep);
  const color = (b) => (CATS[b.cat] || CATS.other)[1];

  function mapSVG(which, lit, focus) {
    const p = data.maps[which], booths = data.booths.filter((b) => b.map === which && b.box?.length === 4);
    const room = root.clientWidth > 860 ? Math.min(root.clientWidth, 1240) * 0.5 : root.clientWidth - 36;
    const scale = big ? 1500 / p.w : Math.max(room, 200) / p.w;
    const small = booths.filter((b) => b.box[2] < 12), near = (b) => small.filter((o) => o !== b && Math.abs(o.box[1] - b.box[1]) < 3 && Math.abs(o.box[0] - b.box[0]) < 60);
    const rect = ([x, y, w, h], more) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${more}/>`;
    let s = `<svg viewBox="0 0 ${p.w} ${p.h}" role="group" aria-label="Map of the corporate booths, ${HALLS[which]}" font-family="system-ui,sans-serif">`
      + `<polygon points="${p.outline.map((q) => q.join()).join(' ')}" fill="var(--mut)" fill-opacity=".1" stroke="var(--mut)"/>`
      + p.gray.map((r) => rect(r, 'fill="var(--mut)" fill-opacity=".3"')).join('') + p.doors.map((r) => rect(r, 'rx="3" fill="#e0457b" fill-opacity=".4"')).join('')
      + p.wc.map((w) => `<text x="${w.x}" y="${w.y}" font-size="15" text-anchor="middle" dominant-baseline="central" fill="${w.k === 'f' ? '#e0457b' : '#2f6fed'}">${w.k === 'f' ? '♀' : '♂'}</text>`).join('')
      + p.info.map(([x, y]) => `<text x="${x}" y="${y}" font-size="15" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="#d9730d">ⓘ</text>`).join('');
    for (const b of booths) {
      const [x, y, w, h] = b.box, on = !lit || lit.has(b.no), done = host.isDone(key(b.no)), star = host.isStar(key(b.no)), cx = x + w / 2;
      const edge = b.no === focus ? 'stroke="#e03131" stroke-width="3.5"' : star ? 'stroke="#e0a800" stroke-width="3"' : 'stroke="var(--card)" stroke-width=".8"';
      s += `<g data-booth="${b.no}" tabindex="0" role="button" aria-label="Booth ${b.no}, ${esc(b.name)}"><title>${b.no} ${esc(b.name)}</title>`
        + rect(b.box, `rx="1.5" fill="${on ? color(b) : 'var(--mut)'}" fill-opacity="${on ? (done ? 0.4 : 1) : 0.45}" ${edge}`);
      const label = (tx, ty, size, fill, text) => `<text x="${tx}" y="${ty}" font-size="${size.toFixed(1)}" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="${fill}">${text}</text>`;
      if (w < 12) {   // a booth by the wall: its number stands beside it
        s += `<rect x="${x - 8}" y="${y - 6}" width="${w + 16}" height="${h + 12}" fill="transparent"/>`;
        if (6 * scale >= 5) {
          const row = near(b);
          s += row.length ? label(cx, row.filter((o) => o.box[0] < b.box[0]).length % 2 ? y + h + 5 : y - 5, 6, 'var(--ink)', b.no) : label(x - 10, y + h / 2, 6, 'var(--ink)', b.no);
        }
      } else if (big) {
        const size = Math.min(6, w / 5), line = Math.max(4, Math.floor(w / 2.7)), words = b.name.split(' '), lines = [''];
        for (const word of words) for (const part of word.match(new RegExp(`.{1,${line}}`, 'gu')) || []) {
          if ((lines.at(-1) + ' ' + part).trim().length <= line) lines.push((lines.pop() + ' ' + part).trim()); else lines.push(part);
        }
        const fits = lines.filter(Boolean).slice(0, Math.max(0, Math.floor((h - size - 3) / 4.6)));
        s += label(cx, y + size / 2 + 2, size, '#fff', b.no) + fits.map((l, i) => label(cx, y + size + 5.5 + i * 4.6, 3.9, '#fff', esc(l))).join('');
      } else {
        const size = Math.min(w / 2.6, h * 0.75, Math.max(7.4, 10 / scale));
        if (size * scale >= 5) s += label(cx, y + h / 2, size, '#fff', b.no);
      }
      s += '</g>';
    }
    return s + '</svg>';
  }

  const mark = (no, kind) => {
    const on = kind === 'star' ? host.isStar(key(no)) : host.isDone(key(no)), name = kind === 'star' ? 'Starred' : 'Visited';
    return `<button class="cz-mark ${kind}${on ? ' on' : ''}" data-mark="${kind}" data-no="${no}" aria-pressed="${on}" aria-label="${name}: booth ${no}" title="${name}">${kind === 'star' ? '★' : '✓'}</button>`;
  };
  const kinds = (b) => (b.ba ? '<span class="ba">Blue Archive</span>' : '') + (b.adult ? '<span class="r18">18+</span>' : '');
  const row = (b) => `<div class="cz-row${host.isDone(key(b.no)) ? ' cz-done' : ''}"><span class="cz-no" style="background:${color(b)}">${b.no}</span>`
    + `<button class="cz-open" data-booth="${b.no}"><b>${esc(b.name)}</b>${b.name !== b.ja ? `<small>${esc(b.ja)}</small>` : ''}<span class="cz-sum">${esc(b.info.s || b.sell)}</span>`
    + `<span class="cz-tags">${b.info.i.length ? `<span>${b.info.i.length} item${b.info.i.length === 1 ? '' : 's'}</span>` : ''}${b.free.length ? '<span>Free gifts</span>' : ''}${b.stage.length ? '<span>Events</span>' : ''}${kinds(b)}</span></button>`
    + `${mark(b.no, 'done')}${mark(b.no, 'star')}</div>`;
  const mapBox = (which, lit, focus) => `<div class="cz-map${big ? ' big' : ''}">${mapSVG(which, lit, focus)}</div>`;
  const bigButton = () => `<button class="cz-chip" data-big="1" aria-pressed="${big}">${big ? 'Smaller map' : 'Larger map with names'}</button>`;

  function listHTML() {
    const rows = shown(), searching = !!query.trim();
    if (searching && rows.length && !rows.some((b) => b.map === hall)) hall = rows[0].map;
    const here = searching ? rows : rows.filter((b) => b.map === hall), lit = filter || searching ? new Set(rows.map((b) => b.no)) : null;
    const chip = (id, name, dot) => `<button class="cz-chip${filter === id ? ' on' : ''}" data-filter="${id}" aria-pressed="${filter === id}">${dot ? `<i style="background:${dot}"></i>` : ''}${name}</button>`;
    const groups = Map.groupBy ? Map.groupBy(here, (b) => b.hall) : here.reduce((m, b) => m.set(b.hall, [...(m.get(b.hall) || []), b]), new Map());
    const other = rows.length - here.length;
    return `<div class="cz-wrap"><div class="cz-side">
      <div class="cz-bar"><div class="seg">${Object.entries(HALLS).map(([id, name]) => `<button data-hall="${id}" class="${id === hall ? 'on' : ''}" aria-pressed="${id === hall}">${name} (${rows.filter((b) => b.map === id).length})</button>`).join('')}</div>${bigButton()}</div>
      ${mapBox(hall, lit, '')}
      <p class="cz-note">4th floor, the same booths all three days. Select a booth to see what it sells. Gray boxes aren't booths.</p>
      <div class="cz-chips">${chip('', 'All')}${chip('star', '★ Starred')}${chip('ba', 'Blue Archive')}${chip('free', 'Free gifts')}${Object.entries(CATS).map(([id, [name, c]]) => chip(id, name, c)).join('')}</div>
    </div><div>
      ${[...groups].sort((a, b) => a[0].localeCompare(b[0])).map(([name, list]) => `<h2>${esc(name)} (${list.length})</h2><div class="cz-card">${list.map(row).join('')}</div>`).join('')}
      ${here.length ? '' : `<p class="cz-note">${other > 0 ? `Nothing in this hall; ${other} in the other one.` : 'Nothing matches.'}</p>`}
      <p class="cz-note" style="margin-top:14px">Booths and plan: the official C109 corporate booth pamphlet. Items: each booth's own page and X posts, put into English by AI, so check prices at the booth. Updated ${esc(data.updated)}.</p>
    </div></div>`;
  }

  function boothHTML(b) {
    const box = (title, inner) => (inner ? `<h2>${title}</h2><div class="cz-card">${inner}</div>` : '');
    const texts = (list) => (list.length ? `<div class="cz-pad">${list.map((t) => `<p>${esc(t)}</p>`).join('')}</div>` : '');
    const pics = host.picture ? b.pics.map((f) => `<img src="${esc(host.picture(f))}" alt="Picture from ${esc(b.name)}" loading="lazy">`).join('') : '';
    const links = b.links.filter((l) => /^https?:\/\//.test(l.u)).map((l) => `<p><a href="${esc(l.u)}" target="_blank" rel="noopener noreferrer">${esc(l.t)}</a></p>`).join('');
    return `<div class="cz-wrap"><div class="cz-side">
      <div class="cz-bar"><button class="cz-chip" data-back="1">‹ All booths</button>${bigButton()}</div>
      <div class="cz-row cz-card"><div style="flex:1;min-width:0"><b style="font-size:19px">${esc(b.name)}</b>${b.name !== b.ja ? `<br><span class="cz-note">${esc(b.ja)}</span>` : ''}
        <div class="cz-tags"><span style="color:${color(b)};font-weight:600">${(CATS[b.cat] || CATS.other)[0]}</span>${kinds(b)}</div>
        <p style="margin:6px 0 0"><b>${esc(b.hall)} (4F), booth ${b.no}</b> · all three days</p></div>${mark(b.no, 'done')}${mark(b.no, 'star')}</div>
      ${mapBox(b.map, new Set([b.no]), b.no)}
    </div><div>
      ${box(b.adult && !revealed ? 'Pictures · 18+, select one to show them' : 'Pictures', pics && `<div class="cz-pics${b.adult && !revealed ? ' blur' : ''}">${pics}</div>`)}
      ${box('What they sell', texts([b.info.s, b.info.h].filter(Boolean)))}
      ${box(`Items (${b.info.i.length})`, b.info.i.map(([en, ja, type, price, info, isNew]) => `<div class="cz-item"><div><b>${esc(en || ja)}${isNew ? ' <i class="cz-new">New</i>' : ''}</b><span>${esc(price)}</span></div>${ja && ja !== en ? `<small>${esc(ja)}</small>` : ''}${type || info ? `<small>${esc([type, info].filter(Boolean).join(' · '))}</small>` : ''}</div>`).join(''))}
      ${box('Free gifts and bonuses', texts(b.free))}${box('Stage and guests', texts(b.stage))}${box('Notes', texts(b.info.n))}${box("Couldn't read", texts([b.info.u].filter(Boolean)))}
      ${box('In the pamphlet (Japanese)', texts([b.sell, b.desc].filter(Boolean)))}${box('Links', links && `<div class="cz-pad">${links}</div>`)}
      <p class="cz-note" style="margin-top:14px">Put into English by AI from the booth's own page and X posts. Check prices at the booth. Updated ${esc(data.updated)}.</p>
    </div></div>`;
  }

  function draw(keepPlace) {
    if (!root) return;
    if (!data) { root.innerHTML = `<div class="cz-wrap"><p class="cz-note">${failed ? 'Could not load the corporate booths. <button class="cz-chip" data-retry="1">Try again</button>' : 'Loading the corporate booths…'}</p></div>`; return; }
    const top = root.scrollTop, m = root.querySelector('.cz-map'), at = m && [m.scrollLeft, m.scrollTop], b = data.booths.find((x) => x.no === open);
    root.innerHTML = b ? boothHTML(b) : listHTML();
    root.scrollTop = keepPlace ? top : 0;
    const box = root.querySelector('.cz-map');
    if (keepPlace && at && big) [box.scrollLeft, box.scrollTop] = at;
    else if (big && b) root.querySelector(`g[data-booth="${b.no}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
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
    const t = e.target.closest('[data-mark],[data-booth],[data-hall],[data-filter],[data-big],[data-back],[data-retry],.cz-pics img');
    if (!t) return;
    e.stopPropagation();
    if (t.dataset.mark) { host.toggle(key(t.dataset.no), t.dataset.mark); draw(true); }
    else if (t.dataset.booth) { if (t.dataset.booth !== open) go(t.dataset.booth); }
    else if (t.dataset.hall) { hall = t.dataset.hall; draw(true); }
    else if ('filter' in t.dataset) { filter = filter === t.dataset.filter ? '' : t.dataset.filter; draw(true); }
    else if (t.dataset.big) { big = !big; draw(true); }
    else if (t.dataset.back) go('');
    else if (t.dataset.retry) show(query);
    else if (t.closest('.blur')) { revealed = true; draw(true); }
    else window.open(t.src, '_blank', 'noopener');
  }
  /** Shows the tab. A new search goes back to the list. */
  function show(q = '', booth = '') {
    if (q !== query) open = '';
    query = q;
    if (booth) open = booth;
    document.body.classList.add('corp-mode');
    root.style.display = 'block';
    draw(true);
    if (!data) load().then(() => { if (root.style.display === 'block') { draw(); if (open) address(); } }, () => draw());
  }
  function hide() {
    if (!root || root.style.display !== 'block') return;
    document.body.classList.remove('corp-mode');
    root.style.display = 'none';
    if (open) { open = ''; address(); }
  }
  return { init, show, hide, count };
})();
