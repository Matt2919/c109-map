/* Finds circles by name or by place, typed in Japanese or in Latin letters. The phone apps have the same rules.
   - Name: any part of a circle, artist, book or character name, in any spelling: "sakura" finds さくら, サクラ and 桜; 沢 finds 澤.
     Also an X name (@name or its link) and the Web catalog's number.
   - Place: "ア01a", "a01", "shi 24", "East 2", "東2", "West", "Day 3", "火曜日", "12/29", or several together: "火曜日 東1 ア-01a". */
(function (root) {
  'use strict';
  const AREAS = 'east|west|south|higashi|nishi|minami|東|西|南|(?<![ぁ-ヶー])(?:ひがし|にし|みなみ|ヒガシ|ニシ|ミナミ)', VENUE = '(?:halls?|展示棟|地区|館|ホール)';
  const regex = (p, more = '') => new RegExp(p, 'iu' + more);
  const X_LINK = regex(String.raw`(?:https?://)?(?:www\.|mobile\.)?(?:x|twitter)\.com/@?(\w+)\S*`, 'g');
  const CATALOG_LINK = regex(String.raw`\S*circle\.ms/\S*?(\d{7,})\S*`, 'g');
  const MARKS = /["“”()[\]{}<>「」『』【】〈〉《》〔〕|:;。]/gu;
  const DAYS = [
    [regex(String.raw`(?<![a-z0-9])day\s*-?\s*([1-3])(?!\d)|([1-3])\s*日目|(?<![a-z0-9])([1-3])(?:st|nd|rd)\s*day(?![a-z])|(?<![a-z0-9])d([1-3])(?=\s+\S)|(?<=\S\s)d([1-3])\s*$`), 0],
    [regex(String.raw`(?<![a-z0-9])(?:12\s*[/.-]\s*29(?!\d)|dec(?:ember)?\.?\s*29(?:th)?|29(?:th)?\s*dec(?:ember)?|tue(?:s|sday)?|first\s*day)(?![a-z0-9])|(?:12月)?29日|火曜日?|(?<!\S)火(?=\s+\S)`), 1],
    [regex(String.raw`(?<![a-z0-9])(?:12\s*[/.-]\s*30(?!\d)|dec(?:ember)?\.?\s*30(?:th)?|30(?:th)?\s*dec(?:ember)?|wed(?:s|nesday)?|second\s*day)(?![a-z0-9])|(?:12月)?30日|水曜日?|(?<!\S)水(?=\s+\S)`), 2],
    [regex(String.raw`(?<![a-z0-9])(?:12\s*[/.-]\s*31(?!\d)|dec(?:ember)?\.?\s*31(?:st)?|31(?:st)?\s*dec(?:ember)?|thu(?:r|rs|rsday)?|third\s*day)(?![a-z0-9])|(?:12月)?31日|大晦日|木曜日?|(?<!\S)木(?=\s+\S)`), 3]];
  // "東1", "East Hall 2", "東1-3", "東123", "E7"; right before a booth too: "東7A01a"
  const HALL = regex(String.raw`(?<![a-zà-ɏ0-9一-龠々])(${AREAS}|(?<!\S)[ews](?=\s*${VENUE}?\s*(?:[1-8](?![\d,、&.:'’])|123)))\s*${VENUE}?\s*-?\s*([1-8](?:(?:\s*[-~〜–・,、/&+]\s*)?[1-8])*)\s*${VENUE}?(?![\d_]|\.\d)(?![a-zͰ-Ͽ](?!\s*-?\d{2}(?![c-z0-9])))(?![一-龠々])(?![ぁ-ヶ](?!\s*(?:ブロック|列)?\s*[-ー]?\s*\d))`, 'g');
  const ONLY_HALL = regex(String.raw`(?<![a-z0-9])halls?\s*([1-8])(?![a-z0-9])|(?<![a-z0-9一-龠々])([1-8])\s*ホール`);
  const AREA = regex(String.raw`(?<![a-zà-ɏ0-9一-龠々])(${AREAS}|(?<!\S)[ews](?=${VENUE}?[ぁ-ヶ]))${VENUE}?-?(?=(?:[ぁ-ヶ]|[a-z]{1,3})\s*(?:ブロック|block|列|row)?\s*[-ー]?\s*\d{1,2}(?!\d))`);
  const BOOTH = regex(String.raw`(?<![a-zà-ɏ0-9ぁ-ヶー一-龠々])([ぁ-ヶ]|[a-z]{1,3})\s*(?:ブロック|block|列|row)?\s*[-‐‑‒–—―−ー_.]?\s*(\d{1,2})\s*-?\s*(a\s*[,、/・&+-]?\s*b|[ab])?(?![a-z0-9])`, 'g');
  const ROW_WORD = regex(String.raw`(?:^|(?<=\s))(?:(?:block|row|ブロック)\s*([a-zぁ-ヶ])|([a-zぁ-ヶ])\s*(?:ブロック|block|列|row))(?=\s|$)`, 'g');
  const FILLERS = new Set(['hall', 'halls', 'booth', 'block', 'row', 'space', 'circle', 'ホール', '展示棟', '館', 'ブロック', 'スペース', 'サークル', '地区', 'c109', 'コミケ']);
  const AREA_NAMES = { East: ['e', 'east', 'higashi', '東', 'ひがし', 'ヒガシ'], West: ['w', 'west', 'nishi', '西', 'にし', 'ニシ'], South: ['s', 'south', 'minami', '南', 'みなみ', 'ミナミ'] };
  function areaOf(word) {
    const w = word.toLowerCase(), short = w.replace(/(?<=.)(?:hall|展示棟|地区|館|ホール)$/u, '');
    return Object.keys(AREA_NAMES).find((a) => AREA_NAMES[a].includes(short)) || '';
  }

  const SIGNS = /[\p{So}\p{Sm}\p{Sk}\p{Sc}〇]/gu;
  const SIGNS_AS_LETTERS = { '×': 'x', '✕': 'x', '✖': 'x', '&': 'and', '＆': 'and', '○': 'まる', '◯': 'まる', '〇': 'まる', '●': 'まる', '◎': 'まる' };
  [...'ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ'].forEach((c, i) => { SIGNS_AS_LETTERS[c] = String(i + 1); });
  const TYPED_SIGNS = new RegExp('[' + Object.keys(SIGNS_AS_LETTERS).join('') + ']', 'gu');
  /** A name's `plain` texts: also with the signs that people type as letters (× as x, & as and, Ⅱ as 2, ○ as maru), and without signs. */
  function spellings(name) {
    const typed = name.replace(TYPED_SIGNS, (c) => SIGNS_AS_LETTERS[c]), bare = name.replace(SIGNS, '');
    return typed === name && bare === name ? [plain(name)] : [plain(name), plain(typed), plain(bare)];
  }
  /** For a name without any letter: "○△" or "= ^ _ ^ =". */
  const signs = (text) => text.normalize('NFKC').replace(/\s/gu, '');

  const pairs = (from, to) => new Map([...from].map((c, i) => [c, [...to][i]]));
  const VOICED = pairs('かきくけこさしすせそたちつてとはひふへほう', 'がぎぐげござじずぜぞだぢづでどばびぶべぼゔ');
  /** Old and rare forms, each followed by the common one. */
  const old = [...('ςσ髙高﨑崎嵜崎櫻桜澤沢濱浜濵浜邊辺邉辺齋斎齊斎斉斎嶋島嶌島龍竜瀧滝國国廣広眞真條条會会學学劍剣劒剣檜桧亞亜靈霊戀恋貓猫藥薬總総惠恵圓円黑黒綠緑繪絵樂楽藝芸鐵鉄鹽塩關関貳弐壹壱螢蛍萬万當当禮礼麥麦來来' +
    '龜亀寶宝寫写實実壽寿從従處処聲声壯壮淺浅戰戦雙双單単團団彈弾斷断晝昼蟲虫廳庁聽聴鎭鎮傳伝轉転燈灯黨党盜盗稻稲德徳獨独讀読腦脳霸覇拜拝賣売拔抜髮髪濕湿祕秘豐豊佛仏變変辯弁步歩每毎默黙彌弥譯訳豫予餘余與与' +
    '譽誉搖揺謠謡樣様賴頼亂乱覽覧兩両獵猟壘塁淚涙勵励曆暦歷歴鍊錬爐炉勞労錄録灣湾榮栄衞衛圍囲醫医飮飲隱隠營営驛駅緣縁應応奧奥歐欧溫温假仮價価畫画懷懐壞壊擴拡覺覚嶽岳勸勧觀観歡歓顏顔歸帰氣気犧犠舊旧據拠舉挙' +
    '峽峡狹狭曉暁區区驅駆勳勲薰薫徑径輕軽繼継鷄鶏縣県儉倹險険圈圏檢検獻献權権顯顕驗験嚴厳效効號号濟済碎砕劑剤雜雑參参蠶蚕慘惨棧桟贊賛殘残絲糸齒歯兒児辭辞釋釈收収獸獣縱縦澁渋肅粛緖緒敍叙將将稱称涉渉燒焼奬奨' +
    '乘乗淨浄剩剰疊畳孃嬢讓譲釀醸觸触囑嘱寢寝愼慎盡尽圖図粹粋醉酔穗穂隨随髓髄樞枢數数瀨瀬靜静竊窃攝摂專専潛潜纖繊禪禅莊荘搜捜插挿巢巣曾曽裝装藏蔵臟臓續続墮堕對対體体帶帯滯滞臺台擇択膽胆擔担癡痴鑄鋳遞逓點点' +
    '屆届繩縄惱悩廢廃發発蠻蛮拂払竝並穩穏埀垂裡裏俱倶鷗鴎麵麺噓嘘蟬蝉摑掴頰頬鹼鹸塡填剝剥萠萌翆翠凜凛峯峰桒桑㐂喜𠮷吉栁柳冨富舘館薮藪篭籠竃竈禰祢穰穣煕熙迺廼渕淵渊淵苺莓兔兎菟兎礦鉱鑛鉱燿耀遙遥瑤瑶槇槙涼凉' +
    '囘回焰焔郞郎虛虚狀状戶戸黃黄增増靑青淸清')];
  const OLD_KANJI = new Map(old.flatMap((c, i) => i % 2 ? [] : [[c, old[i + 1]]]));

  /** Letters and digits only: lowercase, full and half width alike, katakana as hiragana, ō as o, 澤 as 沢, 佐々木 as 佐佐木. */
  function plain(text) {
    if (/^[\0-\x7f]*$/.test(text)) return text.toLowerCase().replace(/[^a-z0-9]/g, '');
    let out = '', last = '';
    for (const u of text.normalize('NFKC').toLowerCase()) {
      const n = u.codePointAt(0);
      let c = u;
      if (n < 0x80 || n >= 0x3041 && n <= 0x3094) { /* as it is */ }
      else if (u === 'ヵ' || u === 'ゕ') c = 'か';
      else if (u === 'ヶ' || u === 'ゖ') c = 'け';
      else if (n >= 0x30A1 && n <= 0x30F4) c = String.fromCharCode(n - 0x60);
      else if ('々ゝヽ'.includes(u)) c = last;
      else if ('ゞヾ'.includes(u)) c = VOICED.get(last) || last;
      else if (n >= 0xC0 && n <= 0x24F) c = u.normalize('NFD')[0];
      else if ('○◯'.includes(u)) c = '〇';
      else c = OLD_KANJI.get(u) || u;
      if (c && /[\p{L}\p{Nd}〇]/u.test(c)) { out += c; last = c; }
    }
    return out;
  }

  const KANA = new Map(('あa いi うu えe おo かka きki くku けke こko さsa しsi すsu せse そso たta ちti つtu てte とto なna にni ぬnu ねne のno ' +
    'はha ひhi ふhu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa ゐi ゑe をo んn がga ぎgi ぐgu げge ごgo ' +
    'ざza じzi ずzu ぜze ぞzo だda ぢzi づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ゔbu ぁa ぃi ぅu ぇe ぉo ゎwa').split(' ').map((x) => [x[0], x.slice(1)]));
  const ROWS = new Set(KANA.values());
  // The many ways to spell the same sound: shi/si, tsu/tu, fu/hu, ja/jya/zya, du/zu, cafe/kafe, long vowels
  const SPELLINGS = 'ph>h f>h sh>sy ch>ty ts>t dz>z ce>se ci>si c>k q>k j>zy syi>si tyi>ti zyi>zi l>r v>b du>zu di>zi wo>o ou>o mb>nb mp>np nm>m'.split(' ').map((x) => x.split('>'));
  const single = (s) => s.replace(/([a-z])\1+/g, '$1');
  /** How a `plain` text sounds, in one simple spelling, so that "Tsukishiro", "tukisiro" and つきしろ are equal. Kanji stay. */
  function sound(text) {
    let out = '', before = '';
    for (const c of text) {
      const end = before.slice(-1), y = 'ゃゅょ'.indexOf(c), vowel = 'ぁぃぅぇぉ'.includes(c) ? KANA.get(c) : '';
      if (y >= 0) out = (end && 'ieu'.includes(end) ? out.slice(0, -1) : out) + 'y' + 'auo'[y];
      else if (vowel && end && ('uie'.includes(end) || c === 'ぅ' && (before === 'to' || before === 'do'))) {   // ふぁ ティ ウェ チェ トゥ
        out = out.slice(0, -1) + (before === 'u' && vowel !== 'u' ? 'w' : '') + (end === 'i' && vowel !== 'i' ? 'y' : '') + vowel;
      } else if (c !== 'っ' && c !== 'ー') out += KANA.get(c) || c;
      before = KANA.get(c) || '';
    }
    out = single(out);
    for (const [a, b] of SPELLINGS) if (out.includes(a)) out = out.split(a).join(b);
    return single(out.replace(/([ou])h(?![aeiouy])/g, '$1'));   // Ohno, Satoh, Yuhki
  }

  /** What was typed: as a name, and as a place when it can be one. */
  function query(text) {
    let rest = text.normalize('NFKC').replace(X_LINK, '$1').replace(CATALOG_LINK, '$1');
    const word = (t, booth = null, area = '') => { const p = plain(t); return { plain: p, sound: sound(p), booth, area }; };
    const booth = (row, number, side) => { const kana = plain(row); return { row, number, side, kana, sound: sound(kana), latin: row <= 'z' }; };
    const pieces = () => rest.split(/\s+/u).filter(plain);
    const cut = (pattern, good = () => true) => {
      const m = pattern.global ? [...rest.matchAll(pattern)].find(good) : pattern.exec(rest);
      if (m) rest = rest.slice(0, m.index) + ' ' + rest.slice(m.index + m[0].length);
      return m && m.map((g) => g || '');
    };
    const words = pieces().map((w) => word(w)), q = { words, whole: words.length ? word(rest) : null, signs: words.length ? '' : signs(rest), place: null, hasBooth: false };
    q.number = /^\d{7,}$/.test(rest.trim()) ? rest.trim() : '';
    const p = { day: 0, area: '', halls: null, words: [] };
    rest = rest.replace(MARKS, ' ');
    for (const [pattern, day] of DAYS) if (!p.day) { const g = cut(pattern); if (g) p.day = day || +g.slice(1).join(''); }
    // "S4 Agency" and "East 555" are names: halls go up, and only East 1-3 and 7-8, West 1-2 and South 1-2 have a short form
    const hall = cut(HALL, (g) => { const n = g[2].match(/\d/g), short = { e: '12378', w: '12', s: '12' }[g[1].toLowerCase()]; return n.every((d, i) => (!i || n[i - 1] < d) && (!short || short.includes(d))); }), only = hall ? null : cut(ONLY_HALL);
    if (hall) { const n = hall[2].match(/\d/g).map(Number); p.area = areaOf(hall[1]); p.halls = [Math.min(...n), Math.max(...n)]; }
    else if (only) p.halls = [+(only[1] + only[2]), +(only[1] + only[2])];
    if (!p.area) { const g = cut(AREA); if (g) p.area = areaOf(g[1]); }
    for (let g; (g = cut(BOOTH, (m) => m[1].length === 1 || ROWS.has(sound(m[1].toLowerCase()))));) p.words.push(word(g[0], booth(g[1], g[2], g[3].toLowerCase().replace(/[^ab]/g, ''))));
    rest = rest.replace(ROW_WORD, (_, a, b) => (a || b) + ' ');
    const left = pieces(), alone = left.length === 1 && !p.words.length && !p.day && !p.halls && !p.area;
    for (const w of left) if (alone || !FILLERS.has(w.toLowerCase())) p.words.push(word(w, /^[A-Za-zぁ-ヶ]$/u.test(w) ? booth(w, '', '') : null, areaOf(w)));
    const isRow = (w) => !!w.booth && !w.booth.number, inArea = p.halls || p.area || p.words.some((w) => w.area);
    // "West あ" or "East 2 ア", and nothing else: the single letter is a row, and the area is not a name, nor the letter a part of one
    p.rowInArea = !!(p.halls || p.area || p.words.some((w) => w.area && (w.plain.length > 1 || w.plain > 'z'))) && p.words.filter(isRow).length === 1 && p.words.every((w) => isRow(w) || w.area);
    if (inArea || p.day || p.words.length && p.words.map((w) => w.plain).join(' ') !== words.map((w) => w.plain).join(' ') || p.words.some((w) => w.booth)) q.place = p;
    q.hasBooth = !!q.place && p.words.some((w) => w.booth && w.booth.number.length === 2);
    return q;
  }

  const lines = (list) => { const l = [...new Set(list)].filter(Boolean); return l.length ? '\n' + l.join('\n') + '\n' : ''; };
  /** The points of the best place where `t` is found: a whole text, the start of one, or inside one. */
  function points(all, t, equal, start, inside) {
    let best = 0;
    for (let at = all.indexOf(t); at > 0; at = all.indexOf(t, at + 1)) {
      if (all[at - 1] !== '\n') best = Math.max(best, inside);
      else if (all[at + t.length] === '\n') return equal;
      else best = start;
    }
    return best;
  }
  /** What the search knows about a circle: {space, day, area, hall, number, names, people, other, readings}. `readings`: how its Japanese
      names can be read, each "tukisiro getuzyo", the likeliest first (tools/c109_readings.py makes them, next to the phone apps). */
  function entry(i) {
    const names = i.names.filter(Boolean).flatMap(spellings), people = i.people.filter(Boolean).flatMap(spellings), read = (i.readings || []).filter(Boolean).map((r) => r.split(' '));
    const [, row, digits, side] = /^(\D*)(\d*)(.*)$/u.exec(i.space), kana = plain(row);
    return { names: lines(names), people: lines(people), nameSounds: lines([...names.map(sound), ...read.map((r) => r[0])]), peopleSounds: lines(people.map(sound)),
      guesses: lines(read.flatMap((r) => r.slice(1))), other: lines((i.other || []).filter(Boolean).map(plain)),
      signs: [...i.names, ...i.people].filter((t) => t && !plain(t)).map(signs).join('\n'),
      day: i.day, area: i.area, hall: i.hall, catalog: String(i.number || ''), row, number: digits.padStart(2, '0'), side, kana, sound: sound(kana) };
  }

  const small = (t) => t.length === 1 || t.length < 4 && /^[a-z0-9]*$/.test(t);
  function sum(words, each) { let all = 0; for (const w of words) { const p = each(w); if (!p) return 0; all += p; } return all; }
  function nameScore(e, w) {
    if (!w.plain) return 0;
    let p = Math.max(points(e.names, w.plain, 120, 60, 43), points(e.people, w.plain, 110, 50, 38));
    if (p < 100 && (w.sound.length > 1 || w.sound > 'z')) {
      p = Math.max(p, points(e.nameSounds, w.sound, 100, 48, 34), points(e.peopleSounds, w.sound, 95, 44, 32));
      if (!p) p = points(e.guesses, w.sound, 29, 26, 23);
    }
    return p || points(e.other, w.plain, 20, 20, 20);
  }
  function boothScore(e, b) {
    const latin = e.row < 'z';
    const row = b.row === e.row ? 100 : b.latin && latin && b.row.toLowerCase() === e.row.toLowerCase() ? 92 : !b.latin && b.kana === e.kana ? 90 : b.latin && !latin && b.sound === e.sound ? 80 : 0;
    if (!row || !b.number) return row / 2;
    if (b.number.padStart(2, '0') !== e.number) return b.number.length === 1 && !b.side && e.number.startsWith(b.number) ? row / 2 : 0;
    return !b.side || b.side === e.side ? row : [...b.side].some((s) => e.side.includes(s)) ? row - 4 : 0;
  }
  /** [points, whether it is the place or the name itself and not a book or a guessed reading], or null. */
  function score(e, q) {
    const p = q.place, count = q.words.length;
    if (!count && !p) return !q.signs || e.signs.includes(q.signs) ? [1, true] : null;
    if (q.number && q.number === e.catalog) return [200, true];
    // as a name: all of it as one, or each word somewhere
    let best = q.whole ? nameScore(e, q.whole) * count : 0;
    if (p && !p.words.length) { if (best < (small(q.whole.plain) && q.whole.plain <= 'zzz' ? 44 : 34) * count) best = 0; }   // "E7" is a hall, not @some_e7x
    else if (count > 1 && (!p || q.words.every((w) => w.plain.length > 1 || w.plain >= '㐀'))) best = Math.max(best, sum(q.words, (w) => nameScore(e, w)));
    if (p && best < 30 * count) best = 0;
    let sure = best >= 30 * count;
    // as a place, with or without a name
    if (p && (!p.day || p.day === e.day) && (!p.area || p.area === e.area) && (!p.halls || p.halls[0] <= e.hall && e.hall <= p.halls[1])) {
      const place = !p.words.length ? 90 : sum(p.words, (w) => Math.max(w.booth ? boothScore(e, w.booth) : 0, w.area && w.area === e.area ? 30 : 0,
        !p.rowInArea ? nameScore(e, w) : !w.area && nameScore(e, w) >= 100 ? 40 : 0));
      if (place) sure = true;
      best = Math.max(best >= 100 * count ? best + 200 : best, place && q.hasBooth ? place + 100 : place);   // the exact name, then the booth, then the rest
    }
    return best ? [best, sure] : null;
  }
  /** A Map from each matching entry's place in `entries` to its points. */
  function find(entries, text) {
    const q = query(text), all = new Map(), sure = new Map();
    let booth = false;
    entries.forEach((e, i) => {
      const s = score(e, q);
      if (!s) return;
      all.set(i, s[0]);
      if (s[1]) { sure.set(i, s[0]); booth = booth || q.hasBooth && s[0] >= 80; }
    });
    return booth ? sure : all;   // a booth that exists: not every book with "C10" in its title
  }

  root.C109Search = { entry, find, query, score, plain, sound };
})(typeof window === 'undefined' ? globalThis : window);
