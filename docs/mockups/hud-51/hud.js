const SECTORS = [
  { name: 'Markas', short: 'Markas' },
  { name: 'Pantai', short: 'Pantai' },
  { name: 'Tembok laut', short: 'Tembok' },
  { name: 'Tebing', short: 'Tebing' },
  { name: 'Desa Vierville', short: 'Desa' },
  { name: 'Jalan darat', short: 'Darat' },
];
const MINE = 0;
const ENEMY = 1;
const NOBODY = -1;
const OWNER_WORD = { [MINE]: 'milikmu', [ENEMY]: 'milik musuh', [NOBODY]: 'belum dikuasai' };
const OWNER_COLOR = { [MINE]: '#1d5fa8', [ENEMY]: '#b0301a', [NOBODY]: '#4a4e3c' };
const OWNER_SHAPE = {
  [MINE]: 'M4 4H28V28H4z',
  [ENEMY]: 'M16 0L32 16L16 32L0 16z',
  [NOBODY]: 'M16 2a14 14 0 1 1 0 28a14 14 0 1 1 0-28z',
};
const KIND = {
  inf: { name: 'Infanteri', cost: 100 },
  mg: { name: 'Senapan mesin', cost: 130 },
  tank: { name: 'Tank', cost: 300 },
};
const STATUS = {
  fight: ['Tempur', 'hot'],
  pin: ['Tertahan', 'bad'],
  back: ['Mundur', 'outline'],
  move: ['Jalan', ''],
  ready: ['Siap', ''],
};
const SQUAD_LIMIT = 8;
const ARRIVAL_MS = 3000;
const HOLD_MS = 350;
const MESSAGE_MS = 4200;
const SIZES = {
  upright: { label: 'HP tegak', width: 390, height: 700 },
  sideways: { label: 'HP miring', width: 844, height: 390 },
  laptop: { label: 'Laptop', width: 1280, height: 720 },
};
const SCENES = {
  normal: 'Biasa',
  selected: 'Regu dipilih',
  supply: 'Logistik terbuka',
  hq: 'Markas diserang',
};
const LAYOUTS = {
  A: {
    name: 'Satu strip',
    line: 'Semua tombol di satu strip bawah. Regu selalu tampak, dan di HP baris keduanya bergantian: Beli, Logistik, atau Perintah.',
    cost: 'Strip paling tebal.',
  },
  B: {
    name: 'Peta di tepi',
    line: 'Garis depan jadi peta tegak di kanan, searah dengan medan. Ketuk sektornya untuk mengatur pasokan, ketuk kartu kosong untuk membeli.',
    cost: 'Sisi kanan tertutup peta, dan kartu regu di HP paling sempit.',
  },
  C: {
    name: 'Buka saat perlu',
    line: 'Hanya satu bar bawah. Regu dan Logistik terbuka sebagai lembar di atas medan. Lembar Regu menutup setelah kamu memilih.',
    cost: 'Satu ketukan lebih banyak, dan saat lembar terbuka medan tertutup separuh.',
  },
};

const squad = (kind, health, status, sector) => ({ kind, health, status, sector });
const FRONT_SQUADS = () => [
  squad('inf', 0.76, 'fight', 3),
  squad('mg', 0.95, 'ready', 3),
  squad('inf', 0.31, 'pin', 3),
  squad('tank', 0.71, 'fight', 3),
  squad('inf', 0.9, 'move', 3),
  squad('inf', 0.84, 'ready', 3),
  squad('tank', 1, 'ready', 2),
];
const frontMatch = () => ({
  mode: 'Territory',
  picture: 'front',
  clock: '12:40',
  goal: 'Rebut 2 titik lagi di Tebing.',
  owners: [MINE, MINE, MINE, NOBODY, ENEMY, ENEMY],
  front: 3,
  points: [
    { own: MINE },
    { own: NOBODY, by: MINE, progress: 0.6 },
    { own: ENEMY },
  ],
  nests: [],
  squads: [...FRONT_SQUADS(), squad('mg', 0.4, 'back', 2)],
  supplies: 173,
  income: '+3,7',
  truck: { sector: 1, text: '8 dtk lagi', at: 0.35 },
  garrisons: { 2: 'open' },
  rally: 2,
  dropWait: '1:12',
  messages: [],
});
const MATCHES = {
  normal: () => ({
    ...frontMatch(),
    squads: FRONT_SQUADS(),
    messages: [{ icon: 'house', text: 'Garnisun Tembok laut selesai' }],
  }),
  selected: () => ({ ...frontMatch(), selected: [0] }),
  supply: () => ({ ...frontMatch(), group: 'supply', sheet: 'supply', sector: 2 }),
  hq: () => ({
    ...frontMatch(),
    mode: 'Offensive',
    picture: 'hq',
    clock: '3:42',
    goal: 'Markas dijaga 2 sarang. Hancurkan dengan tank atau granat.',
    owners: [MINE, MINE, MINE, MINE, MINE, ENEMY],
    front: 5,
    points: [{ own: MINE }, { own: ENEMY, by: MINE, progress: 0.4 }],
    nests: [0.62, 1],
    squads: [
      squad('inf', 0.76, 'fight', 5),
      squad('mg', 0.95, 'fight', 5),
      squad('inf', 0.27, 'pin', 5),
      squad('tank', 0.71, 'fight', 5),
      squad('inf', 0.9, 'move', 5),
      squad('inf', 0.84, 'fight', 5),
      squad('tank', 1, 'move', 4),
      squad('mg', 1, 'ready', 4),
    ],
    supplies: 342,
    income: '+5,2',
    truck: { sector: 3, text: 'Kembali', at: 0.5 },
    garrisons: { 2: 'open', 4: 'locked' },
    rally: 4,
    dropWait: '',
    messages: [{ icon: 'lock', bad: true, text: 'Garnisun Desa terkunci. Regu baru tiba di Markas' }],
  }),
};

const wide = matchMedia('(min-width: 1240px)').matches;
const view = { layout: wide ? 'all' : 'A', scene: 'normal', size: 'upright', live: false, tray: false };
let match;
let messageTimer;
function load(scene) {
  view.scene = scene;
  match = { selected: [], group: '', sheet: '', sector: null, verb: '', aim: '', shop: false, ...MATCHES[scene]() };
}
load('normal');

const icon = (name, size = 20) =>
  `<svg class="ic" width="${size}" height="${size}" aria-hidden="true"><use href="#${name}"/></svg>`;
const key = (letter) => (letter ? `<kbd>${letter}</kbd>` : '');
const mark = (text, own, size = 24, point = {}) => {
  const busy = point.progress
    ? `<i class="cap"><b style="width:${point.progress * 100}%;background:${point.by ? '#ff5b3a' : '#4aa8ff'}"></b></i>`
    : '';
  return `<span class="mk" style="width:${size}px" role="img" aria-label="${text ? `Sektor ${text} ` : 'Titik '}${OWNER_WORD[own]}"><svg width="${size}" height="${size}" viewBox="-1 -1 34 34"><path d="${OWNER_SHAPE[own]}" fill="${OWNER_COLOR[own]}" stroke="#fff" stroke-width="2"/><text x="16" y="22" text-anchor="middle" font-size="18" font-weight="700" fill="#fff">${text}</text></svg>${busy}</span>`;
};
const button = ({ act, art, text, note = '', letter = '', on, off, look = '', label = '' }) =>
  `<button type="button" class="k ${look}${on ? ' on' : ''}${off ? ' off' : ''}" data-act="${act}"${on === undefined ? '' : ` aria-pressed="${!!on}"`}${off ? ' aria-disabled="true"' : ''}${label ? ` aria-label="${label}"` : ''}>${art ? icon(art, 20) : ''}<span>${text}</span>${note ? `<small>${note}</small>` : ''}${key(letter)}</button>`;

const alive = () => match.squads.filter((one) => !one.arriving);
const garrisonAt = (sector) => match.garrisons[sector];
const arrival = () => SECTORS[garrisonAt(match.rally) === 'locked' ? 0 : match.rally];
const buyBlock = (kind) => {
  if (match.squads.length >= SQUAD_LIMIT) return 'Penuh';
  const missing = KIND[kind].cost - match.supplies;
  return missing > 0 ? `Kurang ${missing}` : '';
};
const buyKeys = (look = '') =>
  Object.entries(KIND)
    .map(([kind, { name, cost }]) => {
      const block = buyBlock(kind);
      return button({ act: `buy:${kind}`, art: look.includes('lying') ? kind : '', text: name, note: block || `Harga ${cost}`, off: !!block, look });
    })
    .join('');
const supplies = () =>
  `<div class="sup"><span>Pasokan</span><b>${match.supplies}</b><span>${match.income}/dtk</span></div>`;

const orderKeys = (keyboard, { always = false } = {}) => {
  const off = always && !match.selected.length;
  const letter = (value) => (keyboard ? value : '');
  return [
    button({ act: 'aim:gren', art: 'gren', text: 'Granat', letter: letter('G'), on: match.aim === 'gren', off }),
    button({ act: 'aim:go', art: 'go', text: 'Serbu', letter: letter('E'), on: match.aim === 'go', off }),
    button({ act: 'stop', art: 'stop', text: 'Berhenti', letter: letter('F'), off }),
    button({ act: 'retreat', art: 'back', text: 'Mundur', letter: letter('R'), off }),
    button({ act: 'cancel', art: 'x', text: 'Batal', letter: letter('Esc'), look: 'plain', off }),
  ].join('');
};
const allKey = (keyboard, text = 'Semua') =>
  button({ act: 'all', art: 'all', text, letter: keyboard ? 'Q' : '' });

const sectorChoices = (sector) => {
  const own = match.owners[sector] === MINE;
  const garrison = garrisonAt(sector);
  const reachable = own || sector === match.front;
  const { name } = SECTORS[sector];
  const truckHere = match.truck.sector === sector;
  const rallyHere = match.rally === sector;
  const truck = {
    verb: 'truck',
    art: 'truck',
    text: 'Truk',
    note: truckHere ? match.truck.text : 'Kirim',
    on: truckHere,
    block: own ? '' : 'Bukan sektormu',
    way: `Truk hanya ke sektormu. Rebut ${name} dulu.`,
  };
  const drop = {
    verb: 'drop',
    art: 'drop',
    text: 'Droping',
    note: 'Siap',
    block: (match.dropWait && `${match.dropWait} lagi`) || (reachable ? '' : 'Terlalu jauh'),
    way: match.dropWait
      ? `Droping siap ${match.dropWait} lagi. Pakai truk dulu.`
      : 'Droping hanya ke sektormu atau garis depan.',
  };
  const rally = {
    verb: 'rally',
    art: 'flag',
    text: 'Titik kumpul',
    note: rallyHere ? 'Dipakai' : 'Pasang',
    on: rallyHere && garrison !== 'locked',
    block: (!garrison && 'Tanpa garnisun') || (garrison === 'locked' ? 'Terkunci' : ''),
    way:
      garrison === 'locked'
        ? 'Garnisun terkunci. Usir musuh di dekatnya.'
        : `Belum ada garnisun di ${name}. Kirim truk, lalu bangun dari petinya.`,
  };
  if (sector) return [truck, drop, rally];
  return [{ ...rally, block: '', on: !match.rally, note: match.rally ? 'Pasang' : 'Dipakai' }];
};
const sectorState = (sector) => {
  const garrison = garrisonAt(sector);
  const parts = [];
  if (garrison) parts.push(garrison === 'open' ? 'Garnisun terbuka' : 'Garnisun terkunci');
  if (match.truck.sector === sector) parts.push(`Truk ${match.truck.text.toLowerCase()}`);
  if (sector === match.front) parts.push('Garis depan');
  if (sector && !parts.length) parts.push(match.owners[sector] === MINE ? 'Belum ada garnisun' : 'Milik musuh');
  if (!sector) parts.push('Regu baru selalu bisa tiba di sini');
  return parts.join(', ');
};
const verbKeys = (sector, keyboard) =>
  sectorChoices(sector)
    .map(({ verb, art, text, note, on, block }) =>
      button({
        act: `send:${verb}:${sector}`,
        art,
        text,
        note: block || note,
        on,
        off: !!block,
        letter: keyboard ? { truck: 'T', drop: 'P', rally: 'K' }[verb] : '',
      }),
    )
    .join('');
const supplyKeys = (keyboard) =>
  [
    button({ act: 'verb:truck', art: 'truck', text: 'Truk', note: `Sektor ${match.truck.sector}, ${match.truck.text.toLowerCase()}`, on: match.verb === 'truck', letter: keyboard && 'T' }),
    button({ act: 'verb:drop', art: 'drop', text: 'Droping', note: match.dropWait ? `${match.dropWait} lagi` : 'Siap', on: match.verb === 'drop', off: !!match.dropWait, letter: keyboard && 'P' }),
    button({ act: 'verb:rally', art: 'flag', text: 'Titik kumpul', note: arrival().short, on: match.verb === 'rally', letter: keyboard && 'K' }),
  ].join('');
const sectorKeys = () => {
  const from = match.verb === 'rally' ? 0 : 1;
  return SECTORS.map(({ short }, sector) => {
    if (sector < from) return '';
    const { block, on } = sectorChoices(sector).find(({ verb }) => verb === match.verb);
    const art = sector ? mark(sector, match.owners[sector], 22) : icon('house', 20);
    return `<button type="button" class="k${on ? ' on' : ''}${block ? ' off' : ''}" data-act="send:${match.verb}:${sector}" aria-label="${SECTORS[sector].name}${block ? `, ${block}` : ''}">${art}<span>${short}</span></button>`;
  }).join('');
};

const card = (one, index, keyboard, lying) => {
  if (!one)
    return `<button type="button" class="card free" data-act="${lying === 'slot' ? 'shop' : 'none'}"${lying === 'slot' ? ' aria-label="Beli regu"' : ' tabindex="-1" aria-hidden="true"'}>${lying === 'slot' ? `${icon('plus', 20)}<span>Beli</span>` : ''}</button>`;
  if (one.arriving)
    return `<span class="card wait"><span class="st">3 dtk</span><span class="bd">${icon(one.kind, 22)}</span></span>`;
  const [status, tone] = STATUS[one.status];
  const on = match.selected.includes(index);
  return `<button type="button" class="card${on ? ' on' : ''}${lying === true ? ' lying' : ''}" data-act="pick:${index}" aria-pressed="${on}" aria-label="${KIND[one.kind].name} ${index + 1}, ${status}, kekuatan ${Math.round(one.health * 100)}%"><span class="st ${tone}">${status}</span><span class="bd"><b>${keyboard ? key(index + 1) : index + 1}</b>${icon(one.kind, 22)}</span>${lying === true ? `<span class="where">${SECTORS[one.sector].short}</span>` : ''}<span class="hp${one.health < 0.35 ? ' low' : ''}"><i style="width:${one.health * 100}%"></i></span></button>`;
};
const cards = (keyboard, lying) =>
  Array.from({ length: SQUAD_LIMIT }, (_, index) => card(match.squads[index], index, keyboard, lying)).join('');

const TEETH = '<svg class="teeth" viewBox="0 0 8 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H3L8 5L3 10L8 15L3 20L8 25L3 30L8 35L3 40H0z"/></svg>';
const isBorder = (sector) => match.owners[sector] !== match.owners[sector + 1];
const nestBars = () =>
  match.nests
    .map((health, index) => `<span class="nest">${icon('mg', 16)}<i><b style="width:${health * 100}%"></b></i><span class="sr">Sarang ${index + 1}, ${Math.round(health * 100)}%</span></span>`)
    .join('');
const goal = () =>
  `<div class="goal"><i class="now">${icon('go', 16)}</i><span>${match.goal}</span>${match.nests.length ? `<span class="nests">${nestBars()}</span>` : ''}</div>`;
const frontStrip = (style) => {
  const cells = SECTORS.slice(1)
    .map(({ short }, index) => {
      const sector = index + 1;
      const contested = sector === match.front;
      const points = match.points.map((point) => mark('', point.own, 20, point)).join('');
      return `<button type="button" class="cell${contested ? ' hot' : ''}" data-act="look:${sector}" aria-label="Lihat sektor ${sector}, ${SECTORS[sector].name}, ${OWNER_WORD[match.owners[sector]]}">${contested ? `<span class="row">${mark(sector, match.owners[sector], 24)}<span class="pts">${points}</span></span>` : mark(sector, match.owners[sector], 24)}<span class="nm">${short}</span></button>${sector < 5 && isBorder(sector) ? TEETH : ''}`;
    })
    .join('');
  return `<div class="front abs" data-hud style="${style}"><div class="line"><div class="clock"><b>${match.clock}</b><span>tersisa</span></div>${cells}</div>${goal()}</div>`;
};

const TERRAIN = ['', '#cdb77f', '#9b9366', '#5f7040', '#6d7050', '#4c5c33'];
const mapSpot = (x, z) =>
  match.picture === 'front' ? [x + 30, 90 + z * 0.85] : [x + 30, z + 47];
const dot = (own, x, z, chosen) => {
  const [left, top] = mapSpot(x, z);
  return `<i class="dot ${own ? 'foe' : ''}${chosen ? ' chosen' : ''}" style="left:${(left / 60) * 100}%;top:${(top / 180) * 100}%"></i>`;
};
const MAP_UNITS = {
  front: [[0, -1, 5], [0, -16, 6], [0, 7, 12], [0, -5, 13], [0, -12, 9], [0, 14, 13], [0, 4, 20], [0, -9, 32], [1, 3, -5], [1, 16, -5], [1, -6, -13]],
  hq: [[0, -5, -19], [0, -13, -15], [0, 6, -18], [0, 1, -14], [0, -9, -21], [0, 12, -16], [0, 8, -11], [0, -3, -9], [1, -1, -31], [1, 10, -28]],
};
const mapSurface = () => {
  const bands = [1, 2, 3, 4, 5]
    .map((sector) => `<path d="M0 ${180 - sector * 36}H60V${216 - sector * 36}H0z" fill="${TERRAIN[sector]}"/>`)
    .join('');
  const shade = [1, 2, 3, 4, 5]
    .filter((sector) => match.owners[sector] !== NOBODY)
    .map((sector) => `<path d="M0 ${180 - sector * 36}H60V${216 - sector * 36}H0z" fill="${OWNER_COLOR[match.owners[sector]]}" opacity=".3"/>`)
    .join('');
  const lines = [1, 2, 3, 4]
    .filter(isBorder)
    .map((sector) => {
      const y = 180 - sector * 36;
      const teeth = Array.from({ length: 12 }, (_, step) => `L${step * 5 + 2.5} ${y - 3}L${step * 5 + 5} ${y + 1}`).join('');
      return `<path d="M0 ${y + 1}${teeth}" fill="none" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
    })
    .join('');
  const borders = [1, 2, 3, 4]
    .filter((sector) => !isBorder(sector))
    .map((sector) => `<path d="M0 ${180 - sector * 36}H60" stroke="#fff" stroke-opacity=".45" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`)
    .join('');
  let unit = -1;
  const dots = MAP_UNITS[match.picture]
    .map(([side, x, z]) => {
      if (side === MINE) unit += 1;
      if (side === MINE && !match.squads[unit]) return '';
      return dot(side, x, z, side === MINE && match.selected.includes(unit));
    })
    .join('');
  return `<svg class="land" viewBox="0 0 60 180" preserveAspectRatio="none" aria-hidden="true">${bands}<path d="M12 180V96L20 60V0M44 180V120L38 80V0" stroke="#a08a5c" stroke-width="4" fill="none"/>${shade}${borders}${lines}</svg><div class="dots">${dots}</div>`;
};
const smallMap = (width, height) =>
  `<button type="button" class="map" data-act="map" aria-label="Peta kecil, buka Peta komando" style="width:${width}px;height:${height}px">${mapSurface()}${[1, 2, 3, 4, 5].map((sector) => `<span class="tag" style="bottom:${(sector - 1) * 20}%">${mark(sector, match.owners[sector], 14)}</span>`).join('')}</button>`;
const system = (direction = 'column') =>
  `<div class="sys" style="flex-direction:${direction}"><button type="button" class="k sq" data-act="none" aria-label="Jeda">${icon('pause', 22)}</button><button type="button" class="k sq" data-act="none" aria-label="Suara">${icon('snd', 22)}</button></div>`;
const messages = (style) =>
  `<div class="msgs abs" style="${style}">${match.messages.map(({ icon: art, text, bad }) => `<p class="${bad ? 'bad' : ''}" data-hud>${art ? icon(art, 18) : ''}<span>${text}</span></p>`).join('')}</div>`;

const place = (style, html, look = '') => `<div class="abs ${look}" data-hud style="${style}">${html}</div>`;

const stripGroup = (keyboard) => {
  if (match.group === 'supply' && match.verb)
    return `<div class="keys grow">${sectorKeys()}${button({ act: 'verb:', art: 'x', text: 'Batal', look: 'plain' })}</div>`;
  if (match.group === 'supply')
    return `<div class="keys grow notes">${supplyKeys(keyboard)}</div><i class="bar"></i><div class="keys two">${match.selected.length ? button({ act: 'group:orders', art: 'go', text: 'Perintah', look: 'swap' }) : ''}${button({ act: 'group:buy', art: 'plus', text: 'Beli', look: 'swap' })}</div>`;
  if (match.selected.length && match.group !== 'buy')
    return `<div class="keys grow">${orderKeys(keyboard)}</div><i class="bar"></i><div class="keys two">${button({ act: 'group:buy', art: 'plus', text: 'Beli', look: 'swap' })}${button({ act: 'group:supply', art: 'truck', text: 'Logistik', look: 'swap' })}</div>`;
  return `${supplies()}<div class="keys grow buy">${buyKeys()}</div><i class="bar"></i><div class="keys two">${match.selected.length ? button({ act: 'group:orders', art: 'go', text: 'Perintah', look: 'swap' }) : allKey(keyboard)}${button({ act: 'group:supply', art: 'truck', text: 'Logistik', look: 'swap' })}</div>`;
};
const sectorPanel = (style, keyboard) => {
  const sector = match.sector;
  return `<div class="abs board panel" data-hud style="${style}"><div class="head"><span class="ttl">${sector ? mark(sector, match.owners[sector], 26) : icon('house', 24)}<span><b>${SECTORS[sector].name}</b><small>${sectorState(sector)}</small></span></span><button type="button" class="k sq plain" data-act="sector:" aria-label="Tutup">${icon('x', 18)}</button></div><div class="keys notes" style="height:58px">${verbKeys(sector, keyboard)}</div></div>`;
};
const rail = (style, roomy) => {
  const rows = [5, 4, 3, 2, 1]
    .map((sector) => {
      const contested = sector === match.front;
      const garrison = garrisonAt(sector);
      const points = contested ? `<span class="pts">${match.points.map((point) => mark('', point.own, roomy ? 24 : 16, point)).join('')}</span>` : '';
      const chips = [
        garrison && `<i class="chip${garrison === 'locked' ? ' shut' : ''}">${icon(garrison === 'locked' ? 'lock' : 'house', 16)}</i>`,
        match.rally === sector && garrison === 'open' && `<i class="chip">${icon('flag', 16)}</i>`,
        match.truck.sector === sector && `<i class="chip">${icon('truck', 16)}</i>`,
      ].filter(Boolean).join('');
      const words = roomy ? `<span class="words"><b>${SECTORS[sector].name}</b>${contested ? points : `<small>${sectorState(sector)}</small>`}</span>` : points;
      return `<button type="button" class="band${match.sector === sector ? ' on' : ''}" data-act="sector:${sector}" aria-label="Sektor ${sector}, ${SECTORS[sector].name}, ${OWNER_WORD[match.owners[sector]]}. ${sectorState(sector)}">${mark(sector, match.owners[sector], roomy ? 32 : 26)}${words}<span class="chips">${chips}</span></button>`;
    })
    .join('');
  return `<div class="abs rail" data-hud style="${style}"><div class="clock"><b>${match.clock}</b><span>tersisa</span></div><div class="bands">${mapSurface()}${rows}</div><button type="button" class="base${match.sector === 0 ? ' on' : ''}" data-act="sector:0" aria-label="Markas. Pasokan ${match.supplies}">${icon('house', 20)}<span><b>${match.supplies}</b><small>${match.income}/dtk</small></span></button></div>`;
};
const contextRow = (keyboard) => {
  if (match.selected.length)
    return orderKeys(keyboard) + allKey(keyboard);
  if (match.shop)
    return buyKeys('lying') + button({ act: 'shop', art: 'x', text: 'Tutup', look: 'plain' });
  return '';
};
const sheet = (style, side) => {
  if (match.sheet === 'squads')
    return `<div class="abs board sheet${side ? ' side' : ''}${match.fresh ? ' fresh' : ''}" data-hud style="${style}" role="dialog" aria-label="Regu"><div class="head"><span class="ttl"><span><b>Regu ${alive().length}/${SQUAD_LIMIT}</b><small>Ketuk untuk memilih, tahan untuk menambah</small></span></span>${button({ act: 'all', art: 'all', text: 'Semua', look: 'flat' })}<button type="button" class="k sq plain" data-act="sheet:" aria-label="Tutup">${icon('x', 18)}</button></div><div class="grid">${cards(false, true)}</div><div class="foot">${supplies()}<div class="keys buy">${buyKeys()}</div></div></div>`;
  const rows = [5, 4, 3, 2, 1]
    .map((sector) => `<button type="button" class="band${match.sector === sector ? ' on' : ''}" data-act="sector:${sector}">${mark(sector, match.owners[sector], 26)}<span class="words"><b>${SECTORS[sector].name}</b><small>${sectorState(sector)}</small></span></button>`)
    .join('');
  return `<div class="abs board sheet${side ? ' side' : ''}${match.fresh ? ' fresh' : ''}" data-hud style="${style}" role="dialog" aria-label="Logistik"><div class="head"><span class="ttl"><span><b>Logistik</b><small>Pilih sektor, lalu perintahnya</small></span></span>${button({ act: 'sector:0', art: 'house', text: 'Markas', look: 'flat', on: match.sector === 0 })}<button type="button" class="k sq plain" data-act="sheet:" aria-label="Tutup">${icon('x', 18)}</button></div><div class="bands">${mapSurface()}${rows}</div><div class="foot"><div class="keys notes">${verbKeys(match.sector ?? match.truck.sector)}</div></div></div>`;
};
const squadPips = () =>
  `<span class="pips" aria-hidden="true">${Array.from({ length: SQUAD_LIMIT }, (_, index) => `<i class="${match.squads[index] ? match.squads[index].status : 'none'}"></i>`).join('')}</span>`;
const squadTrouble = () => {
  const pinned = match.squads.filter(({ status }) => status === 'pin').length;
  return pinned ? `${pinned} tertahan` : 'Semua aman';
};
const squadsKey = (keyboard) =>
  `<button type="button" class="k big${match.sheet === 'squads' ? ' on' : ''}" data-act="sheet:squads" aria-expanded="${match.sheet === 'squads'}">${squadPips()}<span class="words"><b>Regu ${alive().length}/${SQUAD_LIMIT}</b><small>${squadTrouble()}</small></span>${keyboard ? key('Tab') : ''}</button>`;
const supplySheetKey = (keyboard) =>
  `<button type="button" class="k big${match.sheet === 'supply' ? ' on' : ''}" data-act="sheet:supply" aria-expanded="${match.sheet === 'supply'}">${icon('truck', 26)}<span class="words"><b>Logistik</b><small>Truk ${match.truck.text.toLowerCase()}</small></span>${keyboard ? key('L') : ''}</button>`;
const chosenKey = () => {
  const [first] = match.selected;
  const many = match.selected.length > 1;
  return `<button type="button" class="k on" data-act="sheet:squads" aria-label="Regu terpilih, buka daftar">${icon(many ? 'all' : match.squads[first].kind, 22)}<span>${many ? `${match.selected.length} regu` : `Regu ${first + 1}`}</span></button>`;
};

const shortSupplyKey = () => button({ act: 'sheet:supply', art: 'truck', text: 'Logistik', look: 'swap', on: match.sheet === 'supply' });

const STRIP = { upright: 170, sideways: 70, laptop: 132 };
const SLOTS = { upright: 74, sideways: 66, laptop: 0 };
const BAR = { upright: 68, sideways: 64, laptop: 0 };
const underFront = (offset = 0) => (match.nests.length ? 112 : 92) + offset;
const DRAW = {
  A: {
    dock: STRIP,
    upright: () =>
      frontStrip('left:8px;right:8px;top:8px') +
      place(`right:10px;top:${underFront()}px`, smallMap(52, 156)) +
      place(`right:70px;top:${underFront(-2)}px`, system()) +
      messages(`left:8px;right:124px;top:${underFront(-2)}px`) +
      place(`left:0;right:0;bottom:0;height:${STRIP.upright}px;padding:8px`, `<div class="cards two-rows">${cards()}</div><div class="group">${stripGroup()}</div>`, 'board dock'),
    sideways: () =>
      frontStrip('left:8px;width:min(560px,100% - 176px);top:6px') +
      place('right:8px;top:8px', smallMap(52, 156)) +
      place('right:68px;top:6px', system()) +
      messages('left:8px;top:84px;width:330px') +
      place(`left:0;right:0;bottom:0;height:${STRIP.sideways}px;padding:6px 8px;display:flex;gap:9px`, `<div class="cards one-row" style="flex:0 0 51%">${cards()}</div><div class="group" style="flex:1">${stripGroup()}</div>`, 'board dock'),
    laptop: () =>
      frontStrip('left:50%;top:10px;width:640px;transform:translateX(-50%)') +
      place('right:12px;top:12px', smallMap(84, 252)) +
      place('right:106px;top:10px', system()) +
      messages('left:12px;top:12px;max-width:290px') +
      place(
        `left:0;right:0;bottom:0;height:${STRIP.laptop}px;padding:9px 12px;display:grid;grid-template-columns:258px minmax(0,1fr) 292px 270px;gap:18px`,
        `<div class="block buys">${supplies()}${buyKeys('lying')}</div><div class="cards two-rows" style="height:auto">${cards(true)}</div><div class="block ${match.verb ? 'sectors' : 'supply notes'}">${match.verb ? sectorKeys() + button({ act: 'verb:', art: 'x', text: 'Batal', look: 'plain' }) : supplyKeys(true)}</div><div class="block orders">${orderKeys(true, { always: true })}${allKey(true)}</div>`,
        'board',
      ),
  },
  B: {
    dock: SLOTS,
    upright: () =>
      place('left:8px;right:116px;top:8px', goal(), 'paper') +
      place(`left:8px;top:${match.nests.length ? 90 : 50}px`, system('row')) +
      messages(`left:8px;right:116px;top:${match.nests.length ? 142 : 102}px`) +
      rail('right:8px;top:8px;width:100px;height:366px') +
      (match.sector === null ? '' : sectorPanel('right:116px;left:8px;top:200px')) +
      (contextRow() ? place(`left:8px;right:8px;bottom:${SLOTS.upright + 8}px;height:54px`, contextRow(), 'keys raised') : '') +
      place(`left:0;right:0;bottom:0;height:${SLOTS.upright}px;padding:6px`, `<div class="cards one-row tight">${cards(false, 'slot')}</div>`, 'board dock'),
    sideways: () =>
      place('left:8px;top:6px;max-width:calc(100% - 220px)', goal(), 'paper') +
      place('right:108px;top:6px', system('row')) +
      messages('left:8px;top:52px;width:330px') +
      rail('right:0;top:0;bottom:0;width:100px') +
      (match.sector === null ? '' : sectorPanel('right:108px;width:290px;top:104px')) +
      (contextRow() ? place(`left:8px;width:min(480px,100% - 124px);bottom:${SLOTS.sideways + 6}px;height:52px`, contextRow(), 'keys raised') : '') +
      place(`left:0;right:100px;bottom:0;height:${SLOTS.sideways}px;padding:5px 6px`, `<div class="cards one-row">${cards(false, 'slot')}</div>`, 'board dock'),
    laptop: () =>
      place('left:12px;top:12px;max-width:430px', goal(), 'paper') +
      messages('left:12px;top:64px;max-width:380px') +
      place('right:252px;top:12px', system()) +
      rail('right:12px;top:12px;width:228px;height:560px', true) +
      (match.sector === null ? '' : sectorPanel('right:252px;width:330px;top:300px', true)) +
      (contextRow() ? place('left:50%;transform:translateX(-50%);bottom:98px;height:56px;width:560px', contextRow(true), 'keys raised') : '') +
      place('left:50%;transform:translateX(-50%);bottom:12px;width:760px;height:78px;padding:6px;border-radius:3px', `<div class="cards one-row">${cards(true, 'slot')}</div>`, 'board'),
  },
  C: {
    dock: BAR,
    upright: () =>
      frontStrip('left:8px;right:8px;top:8px') +
      place(`right:10px;top:${underFront()}px`, smallMap(52, 156)) +
      place(`right:70px;top:${underFront(-2)}px`, system()) +
      messages(`left:8px;right:124px;top:${underFront(-2)}px`) +
      (match.sheet ? sheet(`left:0;right:0;bottom:${BAR.upright}px`) : '') +
      place(`left:0;right:0;bottom:0;height:${BAR.upright}px;padding:8px`, match.selected.length ? chosenKey() + orderKeys() + shortSupplyKey() : squadsKey() + supplySheetKey() + allKey(), `board keys dock${match.selected.length ? '' : ' lead'}`),
    sideways: () =>
      frontStrip('left:8px;width:calc(50% - 20px);top:6px') +
      place('right:8px;top:8px', smallMap(52, 156)) +
      place(`left:8px;top:${underFront()}px`, system('row')) +
      messages(`left:108px;top:${underFront()}px;width:calc(50% - 124px)`) +
      (match.sheet ? sheet(`left:calc(50% - 4px);right:0;bottom:${BAR.sideways}px`, true) : '') +
      place(`left:0;right:0;bottom:0;height:${BAR.sideways}px;padding:6px 8px`, match.selected.length ? chosenKey() + orderKeys() + shortSupplyKey() : squadsKey() + supplySheetKey() + allKey(), `board keys dock${match.selected.length ? '' : ' lead'}`),
    laptop: () =>
      frontStrip('left:50%;top:10px;width:640px;transform:translateX(-50%)') +
      place('right:12px;top:12px', smallMap(84, 252)) +
      place('right:106px;top:10px', system()) +
      messages('left:12px;top:12px;max-width:290px') +
      (match.sheet ? sheet('left:50%;margin-left:-450px;width:560px;bottom:92px') : '') +
      place('left:50%;transform:translateX(-50%);bottom:12px;width:900px;height:72px;padding:8px;border-radius:3px', squadsKey(true) + supplySheetKey(true) + orderKeys(true, { always: true }) + allKey(true), 'board keys lead'),
  },
};

const ring = (points, own, busy) => {
  let line = '';
  for (let index = 0; index < points.length; index += 2) line += `${index ? 'L' : 'M'}${points[index]} ${points[index + 1]}`;
  const colour = { [MINE]: '#5fb0ff', [ENEMY]: '#ff6b4a', [NOBODY]: '#f6f3e4' };
  const steps = points.length / 2;
  const swept = busy
    ? `<path d="${line}z" fill="none" stroke="#5fb0ff" stroke-width="6" pathLength="${steps}" stroke-dasharray="${steps * busy} ${steps}"/>`
    : '';
  return `<path d="${line}z" fill="none" stroke="${colour[own]}" stroke-width="2.5"/>${swept}`;
};
const plate = (side, kind, x, y, health, index) => {
  const foe = side === ENEMY;
  const chosen = !foe && match.selected.includes(index);
  const shape = foe ? 'M-25 0L-15 -12H15L25 0L15 12H-15z' : 'M-23 -12H23V12H-23z';
  const status = foe ? '' : match.squads[index]?.status;
  const warning = status === 'pin' ? '<text y="-18" class="warn">Tertahan</text>' : '';
  return `<g transform="translate(${x} ${y})"${foe ? '' : ` data-act="pick:${index}" class="hit"`}><rect x="-26" y="-22" width="52" height="46" fill="transparent"/><path d="${shape}" fill="${foe ? '#b0301a' : '#1d5fa8'}" stroke="${chosen ? '#ffcf3a' : '#141a0e'}" stroke-width="${chosen ? 3.5 : 2}"/>${foe ? '' : `<text x="-13" y="6" class="num">${index + 1}</text>`}<use href="#${kind}" x="${foe ? -9 : -4}" y="-9" width="18" height="18" fill="#fff"/><path d="M-22 17H22" stroke="#141a0e" stroke-width="6"/><path d="M-21 17H${-21 + 42 * health}" stroke="${health < 0.35 ? '#ff6b4a' : '#e9ecd8'}" stroke-width="4"/>${warning}</g>`;
};
function battlefield(size, width, height, dock) {
  const natural = SIZES[size];
  const name = `${match.picture}-${size}`;
  const { units, spots, rings } = FIELD[name];
  const room = height - dock;
  const scale = Math.max(width / natural.width, room / natural.height);
  const left = (width - natural.width * scale) / 2;
  const top = (room - natural.height * scale) / 2;
  const points = match.points
    .map((point, index) => {
      const [x, y] = spots[`s${index + 1}`];
      return `${ring(rings[`s${index + 1}`], point.own, point.progress)}<path d="M${x} ${y}V${y - 34}" stroke="#141a0e" stroke-width="5"/><path d="M${x} ${y}V${y - 34}" stroke="#fff" stroke-width="2.500"/><g transform="translate(${x - 14} ${y - 62}) scale(.88)"><path d="${OWNER_SHAPE[point.own]}" fill="${OWNER_COLOR[point.own]}" stroke="#fff" stroke-width="2.500"/></g>`;
    })
    .join('');
  const nests = match.nests
    .map((health, index) => {
      const [x, y] = spots[`nest${index + 1}`];
      return `<g transform="translate(${x} ${y - 14})"><path d="M0 -20L20 0L0 20L-20 0z" fill="#b0301a" stroke="#fff" stroke-width="2.500"/><use href="#mg" x="-10" y="-10" width="20" height="20" fill="#fff"/><path d="M-24 28H24" stroke="#141a0e" stroke-width="8"/><path d="M-22 28H${-22 + 44 * health}" stroke="#ff6b4a" stroke-width="5"/><text y="46" class="warn">Sarang ${index + 1}</text></g>`;
    })
    .join('');
  const [gx, gy] = spots.garrison;
  const garrison = `<g transform="translate(${gx} ${gy})"><path d="M-17 -17H17V17H-17z" fill="#1d5fa8" stroke="#fff" stroke-width="2.500"/><use href="#${match.picture === 'hq' ? 'lock' : 'house'}" x="-11" y="-11" width="22" height="22" fill="#fff"/></g>`;
  let mine = -1;
  const plates = units
    .map(([side, kind, x, y, health]) => {
      if (side === MINE) mine += 1;
      return plate(side, kind, x, y, health, mine);
    })
    .join('');
  return `<div class="field ${name}" data-field style="width:${natural.width}px;height:${natural.height}px;transform:translate(${left}px,${top}px) scale(${scale})"><svg width="${natural.width}" height="${natural.height}" aria-hidden="true">${points}${garrison}${nests}${plates}</svg></div>`;
}
const frame = (layout, size, width = SIZES[size].width, height = SIZES[size].height) =>
  `<div class="fr ${size} ${layout}" data-frame="${layout}-${size}" style="width:${width}px;height:${height}px">${battlefield(size, width, height, DRAW[layout].dock[size])}${DRAW[layout][size]()}</div>`;

const segment = (label, name, entries, current) =>
  `<div class="seg" role="group" aria-label="${label}">${entries.map(([value, text]) => `<button type="button" data-set="${name}:${value}" aria-pressed="${value === current}">${text}</button>`).join('')}</div>`;
const layoutEntries = () => Object.entries(LAYOUTS).map(([letter, { name }]) => [letter, `<b>${letter}</b> ${name}`]);
const page = document.getElementById('page');
const live = document.getElementById('live');
const shown = () => (view.layout === 'all' ? Object.keys(LAYOUTS) : [view.layout]);
const MEASURES = [
  ['Medan terlihat, HP tegak', '58%', '69%', '73%'],
  ['Medan terlihat, HP miring', '63%', '69%', '68%'],
  ['Medan terlihat, laptop', '73%', '78%', '84%'],
  ['Saat Logistik terbuka, HP tegak', '60%', '59%', '25%'],
  ['Kartu regu, HP tegak', '91 × 46', '45 × 61', '185 × 48'],
  ['Kartu regu, HP miring', '49 × 57', '88 × 55', '138 × 52'],
  ['Ketukan memilih regu', '1', '1', '2'],
  ['Ketukan mengalihkan truk', '3', '2', '3'],
];
function drawPage() {
  const plans = shown()
    .map((letter) => `<section class="plan"><h2>${letter}. ${LAYOUTS[letter].name}</h2><p>${LAYOUTS[letter].line} <em>${LAYOUTS[letter].cost}</em></p><div class="fit">${frame(letter, view.size)}</div></section>`)
    .join('');
  page.innerHTML = `<header><h1>Pilih HUD untuk komandan</h1><p>Mockup untuk #51 (Three HUD mockups to choose from). Semua tombol bisa ditekan. Medannya gambar dari game sekarang, angkanya contoh.</p></header>
<nav>${segment('Susunan', 'layout', [...layoutEntries(), ...(wide ? [['all', 'Ketiganya']] : [])], view.layout)}${segment('Keadaan', 'scene', Object.entries(SCENES), view.scene)}${segment('Ukuran', 'size', Object.entries(SIZES).map(([value, { label }]) => [value, label]), view.size)}<button type="button" class="try" data-set="live:1">Coba selayar penuh</button></nav>
<div class="plans ${view.size}">${plans}</div>
<table><caption>Bedanya</caption><thead><tr><th></th>${Object.entries(LAYOUTS).map(([letter]) => `<th scope="col">${letter}</th>`).join('')}</tr></thead><tbody>${MEASURES.map(([name, ...cells]) => `<tr><th scope="row">${name}</th>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>
<p class="fine">Medan terlihat dihitung pada keadaan Biasa, kecuali disebut lain. Ukuran kartu dalam piksel. Peta komando, panduan, dan peringatan di luar layar tidak ikut digambar.</p>`;
  fitFrames();
}
function drawLive() {
  live.hidden = !view.live;
  document.documentElement.classList.toggle('lock', view.live);
  if (!view.live) {
    live.innerHTML = '';
    return;
  }
  const { innerWidth: width, innerHeight: height } = window;
  const size = (width >= 1000 && 'laptop') || (width > height ? 'sideways' : 'upright');
  const letter = view.layout === 'all' ? 'A' : view.layout;
  const tray = view.tray
    ? `<div class="tray"><div class="seg">${layoutEntries().map(([value, text]) => `<button type="button" data-set="layout:${value}" aria-pressed="${value === letter}">${text}</button>`).join('')}</div>${segment('Keadaan', 'scene', Object.entries(SCENES), view.scene)}<div class="seg"><button type="button" data-set="live:">Kembali ke halaman</button><button type="button" data-set="tray:">Tutup</button></div></div>`
    : `<button type="button" class="pull ${size}${letter}" data-set="tray:1" aria-label="Ganti susunan atau keadaan">${letter}</button>`;
  live.innerHTML = frame(letter, size, width, height) + tray;
}
function fitFrames() {
  page.querySelectorAll('.fit').forEach((holder) => {
    const inner = holder.firstElementChild;
    const scale = Math.min(1, holder.parentElement.clientWidth / inner.offsetWidth);
    holder.style.width = `${inner.offsetWidth * scale}px`;
    holder.style.height = `${inner.offsetHeight * scale}px`;
    inner.style.transform = `scale(${scale})`;
  });
}
function draw() {
  const { activeElement } = document;
  const act = activeElement?.dataset?.act;
  const set = activeElement?.dataset?.set;
  const holder = activeElement?.closest?.('[data-frame]')?.dataset.frame;
  if (view.live) drawLive();
  else {
    drawLive();
    drawPage();
  }
  match.fresh = false;
  const root = view.live ? live : page;
  const again = act
    ? root.querySelector(`[data-frame="${holder}"] [data-act="${act}"]`)
    : set && root.querySelector(`[data-set="${set}"]`);
  again?.focus({ preventScroll: true });
}

const clearMessages = () => {
  match.messages = [];
  document.querySelectorAll('.msgs').forEach((node) => {
    node.innerHTML = '';
  });
};
function say(text, bad = false, art = '') {
  match.messages = [{ text, bad, icon: art }];
  clearTimeout(messageTimer);
  messageTimer = setTimeout(clearMessages, MESSAGE_MS);
}
const chosenName = () =>
  match.selected.length === 1 ? `Regu ${match.selected[0] + 1}` : `${match.selected.length} regu`;
const SEND = {
  truck(sector) {
    match.truck = { sector, text: 'Berangkat', at: 0 };
    say(`Truk menuju ${SECTORS[sector].name}.`, false, 'truck');
  },
  drop(sector) {
    match.dropWait = '2:00';
    say(`Peti jatuh di ${SECTORS[sector].name} 10 detik lagi.`, false, 'drop');
  },
  rally(sector) {
    match.rally = sector;
    say(`Regu baru tiba di ${SECTORS[sector].name}.`, false, 'flag');
  },
};
const ACTIONS = {
  none() {},
  map: () => say('Di game, ini membuka Peta komando.'),
  look: (sector) => {
    if (match.verb) ACTIONS.send(match.verb, sector);
    else say(`Kamera ke ${SECTORS[sector].name}.`);
  },
  pick(index, add) {
    const one = +index;
    if (!match.squads[one] || match.squads[one].arriving) return;
    const had = match.selected.includes(one);
    if (add) match.selected = had ? match.selected.filter((other) => other !== one) : [...match.selected, one];
    else match.selected = had && match.selected.length === 1 ? [] : [one];
    Object.assign(match, { aim: '', group: '', verb: '', shop: false, sector: null });
    if (!add) match.sheet = '';
  },
  all() {
    match.selected = match.squads.flatMap((one, index) => (one.arriving ? [] : [index]));
    Object.assign(match, { group: '', sheet: '', shop: false, sector: null });
  },
  cancel() {
    if (match.aim) match.aim = '';
    else match.selected = [];
  },
  aim(name) {
    match.aim = match.aim === name ? '' : name;
    if (match.aim) say(name === 'gren' ? 'Pilih sasaran granat.' : 'Pilih tujuan serbuan.');
  },
  stop: () => say(`${chosenName()} berhenti.`),
  retreat() {
    match.selected.forEach((index) => {
      match.squads[index].status = 'back';
    });
    say(`${chosenName()} mundur ke ${match.picture === 'hq' ? 'Markas' : 'garnisun Tembok laut'}.`);
  },
  group(name) {
    Object.assign(match, { group: name, verb: '' });
  },
  verb(name) {
    if (name === 'drop' && match.dropWait) {
      say(`Droping siap ${match.dropWait} lagi. Pakai truk dulu.`, true);
      return;
    }
    match.verb = match.verb === name ? '' : name;
    if (match.verb) say(name === 'rally' ? 'Pilih tempat tiba regu baru.' : 'Pilih sektor tujuan.');
  },
  send(verb, target) {
    const sector = +target;
    const { block, way } = sectorChoices(sector).find((choice) => choice.verb === verb);
    if (block) {
      say(way, true);
      return;
    }
    SEND[verb](sector);
    match.verb = '';
  },
  sector(target) {
    const sector = target === '' ? null : +target;
    match.sector = sector === match.sector && !match.sheet ? null : sector;
    match.shop = false;
  },
  shop() {
    match.shop = !match.shop;
    match.selected = [];
    match.sector = null;
  },
  sheet(name) {
    match.sheet = match.sheet === name ? '' : name;
    match.fresh = !!match.sheet;
    if (name === 'supply') match.sector ??= match.truck.sector;
  },
  buy(kind) {
    const block = buyBlock(kind);
    if (block) {
      say(block === 'Penuh' ? 'Sudah 8 regu. Tunggu ada yang hilang.' : `${block} pasokan. Tunggu, atau rebut sektor.`, true);
      return;
    }
    const recruit = { ...squad(kind, 1, 'ready', match.rally), arriving: true };
    match.squads.push(recruit);
    match.supplies -= KIND[kind].cost;
    match.shop = false;
    say(`${KIND[kind].name} tiba di ${arrival().name} 3 detik lagi.`, false, kind);
    setTimeout(() => {
      recruit.arriving = false;
      draw();
    }, ARRIVAL_MS);
  },
};
let holdTimer;
let wasHeld = false;
function act(target, add) {
  const [name, ...values] = target.dataset.act.split(':');
  const needsSquad = ['aim', 'stop', 'retreat', 'cancel'].includes(name);
  if (needsSquad && !match.selected.length) say('Pilih regu dulu.', true);
  else ACTIONS[name](...values, add);
  draw();
}
function tapField() {
  if (match.sheet || match.sector !== null || match.shop) {
    Object.assign(match, { sheet: '', shop: false, sector: null });
  } else if (match.selected.length) {
    say(match.aim === 'gren' ? `${chosenName()} melempar granat.` : `${chosenName()} menuju ke sana.`);
    match.aim = '';
  } else return;
  draw();
}
document.addEventListener('click', (event) => {
  const set = event.target.closest('[data-set]');
  if (set) {
    const [name, value] = set.dataset.set.split(':');
    if (name === 'scene') load(value);
    else view[name] = name === 'live' || name === 'tray' ? !!value : value;
    if (name === 'live' && view.live) {
      view.tray = false;
      if (view.layout === 'all') view.layout = 'A';
    }
    draw();
    return;
  }
  if (wasHeld) {
    wasHeld = false;
    return;
  }
  const target = event.target.closest('[data-act]');
  if (target) act(target, event.shiftKey);
  else if (event.target.closest('[data-field]')) tapField();
});
document.addEventListener('pointerdown', (event) => {
  const target = event.target.closest('[data-act^="pick:"]');
  clearTimeout(holdTimer);
  wasHeld = false;
  if (!target || event.pointerType === 'mouse') return;
  holdTimer = setTimeout(() => {
    wasHeld = true;
    act(target, true);
  }, HOLD_MS);
});
['pointerup', 'pointercancel', 'scroll'].forEach((name) =>
  document.addEventListener(name, () => clearTimeout(holdTimer), true),
);
document.addEventListener('contextmenu', (event) => {
  if (event.target.closest('[data-frame]')) event.preventDefault();
});
const SHORTCUTS = { g: 'aim:gren', e: 'aim:go', f: 'stop', r: 'retreat', q: 'all', t: 'verb:truck', p: 'verb:drop', k: 'verb:rally', l: 'sheet:supply' };
document.addEventListener('keydown', (event) => {
  if (!view.live || event.ctrlKey || event.metaKey || event.altKey) return;
  const pressed = event.key.toLowerCase();
  if (pressed === 'escape') {
    if (view.tray) view.tray = false;
    else if (match.sheet || match.sector !== null || match.shop || match.verb)
      Object.assign(match, { sheet: '', shop: false, sector: null, verb: '' });
    else ACTIONS.cancel();
    draw();
    return;
  }
  const wanted = /^[1-8]$/.test(pressed) ? `pick:${pressed - 1}` : SHORTCUTS[pressed];
  const target = wanted && live.querySelector(`button[data-act="${wanted}"]`);
  if (target) act(target, event.shiftKey);
  else if (wanted?.startsWith('pick:')) {
    ACTIONS.pick(pressed - 1, event.shiftKey);
    draw();
  } else if (wanted === 'all') {
    ACTIONS.all();
    draw();
  }
});
addEventListener('resize', () => (view.live ? drawLive() : fitFrames()));

const paint = document.createElement('style');
paint.textContent = Object.entries(PICTURES)
  .map(([name, data]) => `.field.${name}{background-image:url(${data})}`)
  .join('');
document.head.append(paint);
const [, wantedLayout, wantedSize, wantedScene] = location.hash.match(/^#([ABC])-(\w+)-(\w+)$/) ?? [];
if (wantedLayout) {
  load(wantedScene);
  page.innerHTML = frame(wantedLayout, wantedSize);
} else draw();
