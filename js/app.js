/* ============================================================
   圣诞树装饰 · 原生 JS
   - 生成星星 / 雪 / 彩灯
   - 挂饰从底部托盘拖到树上（也支持点击选中后点树放置）
   - 装饰结果存 localStorage
   - 背景音乐：优先本地 assets/music/mistletoe.mp3，找不到就用官方 30s 试听
   ============================================================ */

const SVG_NS = 'http://www.w3.org/2000/svg';
const view = document.getElementById('tree');
const ornLayer = document.getElementById('ornLayer');
const lightsG = document.getElementById('lights');
const snowBox = document.getElementById('snow');
const starsBox = document.getElementById('stars');
const ornList = document.getElementById('ornList');
const nowPlaying = document.getElementById('nowPlaying');
const bgm = document.getElementById('bgm');

const STORAGE_KEY = 'xmas-tree-decor-v1';
const AUDIO_LOCAL = 'assets/music/mistletoe.mp3';
const AUDIO_PREVIEW = 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/80/38/8f/80388fe0-4216-8c97-7418-6f7bc3f99dff/mzaf_169641992222543390.plus.aac.p.m4a';

/* ---------- 树的三个三角形（用来判断落点是否在树里） ---------- */
const TIERS = [
  [[300, 60], [185, 258], [415, 258]],
  [[300, 175], [145, 400], [455, 400]],
  [[300, 295], [105, 540], [495, 540]]
];

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    const hit = ((yi > y) !== (yj > y)) &&
      (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (hit) inside = !inside;
  }
  return inside;
}
function inTree(x, y) {
  return TIERS.some(t => pointInPoly(x, y, t));
}

/* ---------- 挂饰种类 ---------- */
const ORN_TYPES = [
  { type: 'red',      title: '红球' },
  { type: 'gold',     title: '金球' },
  { type: 'blue',     title: '蓝球' },
  { type: 'silver',   title: '银球' },
  { type: 'star',     title: '星星' },
  { type: 'snow',     title: '雪花' },
  { type: 'candy',    title: '糖果' },
  { type: 'giftA',    title: '礼物盒 · 红' },
  { type: 'giftB',    title: '礼物盒 · 金' },
  { type: 'giftC',    title: '礼物盒 · 绿' }
];

function ornamentMarkup(type) {
  switch (type) {
    case 'red':
    case 'gold':
    case 'blue':
    case 'silver':
      return `<g class="orn-el"><g transform="scale(1.32)">
        <circle r="17" fill="url(#g-${type})"/>
        <ellipse cx="-6" cy="-7" rx="4.6" ry="3.4" fill="#fff" opacity=".5" transform="rotate(-28 -6 -7)"/>
        <rect x="-4" y="-22" width="8" height="6" rx="2" fill="#c9a227"/>
      </g></g>`;
    case 'star':
      return `<g class="orn-el"><g transform="scale(1.32)">
        <polygon points="0,-20 5.9,-7.6 19,-6.2 9.4,4 11.8,17 0,9.8 -11.8,17 -9.4,4 -19,-6.2 -5.9,-7.6"
                 fill="url(#starg)" stroke="#a97a00" stroke-width=".8"/>
      </g></g>`;
    case 'snow':
      return `<g class="orn-el"><g transform="scale(1.32)">
        <text y="11" text-anchor="middle" font-size="30" fill="#dcefff">❄</text>
      </g></g>`;
    case 'candy':
      return `<g class="orn-el"><g transform="scale(1.32)">
        <text y="10" text-anchor="middle" font-size="26">🍬</text>
      </g></g>`;
    case 'giftA':
    case 'giftB':
    case 'giftC': {
      const c = { giftA: ['#e63946', '#ffd166'], giftB: ['#f0b429', '#fff3b0'], giftC: ['#2f9e6b', '#ffd166'] }[type];
      return `<g class="orn-el"><g transform="scale(1.32)">
        <rect x="-15" y="-4" width="30" height="22" rx="3" fill="${c[0]}"/>
        <rect x="-17" y="-10" width="34" height="8" rx="2" fill="${c[0]}" opacity=".85"/>
        <rect x="-3" y="-10" width="6" height="28" fill="${c[1]}"/>
        <ellipse cx="-7" cy="-14" rx="7" ry="5" fill="${c[1]}"/>
        <ellipse cx="7" cy="-14" rx="7" ry="5" fill="${c[1]}"/>
        <circle cx="0" cy="-13" r="3.4" fill="${c[1]}"/>
      </g></g>`;
    }
    default:
      return '';
  }
}

function makeOrnament(type, x, y, persist = true) {
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('transform', `translate(${x} ${y})`);
  g.dataset.type = type;
  g.style.cursor = 'pointer';
  g.innerHTML = ornamentMarkup(type) + '<title>双击拆礼物</title>';
  ornLayer.appendChild(g);
  if (persist) saveDecor();
  return g;
}

/* ---------- 装饰数据 ---------- */
function loadDecor() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}
function saveDecor() {
  const items = [...ornLayer.querySelectorAll('g[data-type]')].map(g => {
    const m = /translate\(([-\d.]+)\s+([-\d.]+)\)/.exec(g.getAttribute('transform'));
    return { type: g.dataset.type, x: parseFloat(m[1]), y: parseFloat(m[2]) };
  });
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch (e) {}
}

function restoreDecor() {
  loadDecor().forEach(o => makeOrnament(o.type, o.x, o.y, false));
}

/* ---------- 底部托盘 ---------- */
function buildPalette() {
  ORN_TYPES.forEach(o => {
    const el = document.createElement('button');
    el.className = 'orn';
    el.type = 'button';
    el.title = o.title + '（拖到树上）';
    el.draggable = true;
    el.dataset.type = o.type;
    el.innerHTML = `<svg viewBox="-32 -32 64 64" xmlns="${SVG_NS}">${ornamentMarkup(o.type)}</svg>`;
    el.addEventListener('dragstart', e => {
      e.dataTransfer.setData('text/plain', o.type);
      e.dataTransfer.effectAllowed = 'copy';
      selectedType = o.type;
    });
    el.addEventListener('click', () => {
      selectedType = selectedType === o.type ? null : o.type;
      document.querySelectorAll('.orn').forEach(n => n.classList.toggle('picked', n.dataset.type === selectedType));
    });
    ornList.appendChild(el);
  });
}

let selectedType = null;

/* ---------- 投放 ---------- */
function svgPoint(clientX, clientY) {
  const r = view.getBoundingClientRect();
  return {
    x: (clientX - r.left) * (600 / r.width),
    y: (clientY - r.top) * (620 / r.height)
  };
}

view.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });

view.addEventListener('drop', e => {
  e.preventDefault();
  const type = e.dataTransfer.getData('text/plain') || selectedType;
  if (!type) return;
  const p = svgPoint(e.clientX, e.clientY);
  if (!inTree(p.x, p.y)) return flashHint('要放在树里面哦');
  makeOrnament(type, p.x, p.y);
  selectedType = null;
  document.querySelectorAll('.orn').forEach(n => n.classList.remove('picked'));
});

view.addEventListener('click', e => {
  if (e.detail > 1) return;   // 双击不连续挂两个
  if (!selectedType) return;
  const p = svgPoint(e.clientX, e.clientY);
  if (!inTree(p.x, p.y)) return flashHint('要放在树里面哦');
  makeOrnament(selectedType, p.x, p.y);
});

function flashHint(msg) {
  const hint = document.querySelector('.tray-hint');
  const old = hint.textContent;
  hint.textContent = msg;
  hint.style.color = '#ffb3b3';
  clearTimeout(flashHint.t);
  flashHint.t = setTimeout(() => {
    hint.textContent = old;
    hint.style.color = '';
  }, 1400);
}

/* ---------- 彩灯 ---------- */
function buildLights() {
  const pts = [
    [262, 92], [300, 116], [338, 92],
    [222, 168], [258, 190], [300, 200], [342, 190], [378, 168],
    [196, 252], [238, 268], [280, 274], [320, 274], [362, 268], [404, 252],
    [168, 344], [212, 360], [256, 366], [300, 368], [344, 366], [388, 360], [432, 344],
    [140, 438], [188, 452], [236, 458], [300, 462], [364, 458], [412, 452], [460, 438],
    [122, 512], [170, 520], [218, 526], [300, 530], [382, 526], [430, 520], [478, 512]
  ];
  const colors = ['#ffd166', '#ff6b6b', '#4dd4ff', '#b388ff', '#7dffa1', '#ffa94d'];
  pts.forEach(([x, y], i) => {
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('cx', x);
    c.setAttribute('cy', y);
    c.setAttribute('r', i % 3 === 0 ? 5.4 : 4.2);
    c.setAttribute('fill', colors[i % colors.length]);
    c.setAttribute('filter', 'url(#glowf)');
    c.style.animationDelay = (i * 0.23 % 2.6).toFixed(2) + 's';
    lightsG.appendChild(c);
  });
}

/* ---------- 星星 & 雪 ---------- */
function buildStars() {
  for (let i = 0; i < 34; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + '%';
    s.style.top = Math.random() * 62 + '%';
    s.style.animationDelay = (Math.random() * 4).toFixed(2) + 's';
    s.style.opacity = (0.35 + Math.random() * 0.6).toFixed(2);
    starsBox.appendChild(s);
  }
}

function buildSnow() {
  const STATIC = new URLSearchParams(location.search).has('static');
  for (let i = 0; i < 70; i++) {
    const f = document.createElement('i');
    const size = 2 + Math.random() * 4;
    f.style.width = size + 'px';
    f.style.height = size + 'px';
    f.style.left = Math.random() * 100 + '%';
    f.style.animationDuration = (6 + Math.random() * 9).toFixed(2) + 's';
    f.style.animationDelay = (-Math.random() * 12).toFixed(2) + 's';
    f.style.opacity = (0.35 + Math.random() * 0.55).toFixed(2);
    if (STATIC) { f.style.animation = 'none'; f.style.top = (Math.random() * 96) + '%'; }
    snowBox.appendChild(f);
  }
}

/* ---------- 按钮 ---------- */
const musicBtn = document.getElementById('musicBtn');
const lightBtn = document.getElementById('lightBtn');
const snowBtn = document.getElementById('snowBtn');
const clearBtn = document.getElementById('clearBtn');

musicBtn.addEventListener('click', async () => {
  if (bgm.paused) {
    try {
      await bgm.play();
      musicBtn.classList.add('on');
      nowPlaying.textContent = '♪ Now playing: Mistletoe — Justin Bieber (30s preview)';
    } catch (err) {
      nowPlaying.textContent = '♪ 把 mistletoe.mp3 放到 assets/music/ 里，或点一次页面后重试';
    }
  } else {
    bgm.pause();
    musicBtn.classList.remove('on');
    nowPlaying.textContent = '';
  }
});

let lightsOn = true;
lightBtn.classList.add('on');
lightBtn.addEventListener('click', () => {
  lightsOn = !lightsOn;
  lightsG.classList.toggle('off', !lightsOn);
  document.getElementById('treeGlow').classList.toggle('off', !lightsOn);
  lightBtn.classList.toggle('on', lightsOn);
});

let snowOn = true;
snowBtn.classList.add('on');
snowBtn.addEventListener('click', () => {
  snowOn = !snowOn;
  snowBox.classList.toggle('off', !snowOn);
  snowBtn.classList.toggle('on', snowOn);
});

clearBtn.addEventListener('click', () => {
  ornLayer.innerHTML = '';
  saveDecor();
  flashHint('装饰已清空');
});

/* ---------- 音乐源 ---------- */
function initAudio() {
  bgm.src = AUDIO_LOCAL;
  bgm.addEventListener('error', () => {
    if (bgm.src === AUDIO_PREVIEW) return;
    bgm.src = AUDIO_PREVIEW;
    nowPlaying.textContent = '♪ 用官方 30 秒试听（把 mp3 放到 assets/music/ 可换成正版整首）';
  });
}

/* ---------- 启动 ---------- */
buildStars();
buildSnow();
buildLights();
buildPalette();
restoreDecor();
initAudio();


/* ============================================================
   双击装饰品 → 拆礼物
   ============================================================ */
const GIFTS = [
  { text: '一张随时能出发的车票', sub: '目的地你挑，行李明天再收。' },
  { text: '一杯永远不会凉的热可可', sub: '窗外下雪的时候，手里正好有一杯。' },
  { text: '一棵不会掉叶子的圣诞树', sub: '明年这个页面还在。' },
  { text: '一整晚不用看闹钟的睡眠', sub: '睡到自然醒，天塌下来有被子顶着。' },
  { text: '一个怎么沉默都不尴尬的朋友', sub: '半句话不用说，他也懂。' },
  { text: '一个没人打扰的下午', sub: '手机静音，阳光刚好落在桌上。' },
  { text: '一次说走就走的雪夜旅行', sub: '不用带电脑，只带围巾。' },
  { text: '一百次「再来一次」的机会', sub: '报错、考砸、迟到，都算数。' },
  { text: '一场刚好赶上的初雪', sub: '抬头的时候，雪正好落下来。' },
  { text: '一整片属于你的安静夜晚', sub: '适合什么都不做，只听一首歌。' }
];

/* 给 Lindsey 的专属礼物：每个访客第一次拆礼物必出 */
const SPECIAL_GIFT = {
  who: 'Lindsey',
  text: '一个永远不会顶嘴的抱枕',
  sub: '想骂就骂，它只管接住。'
};
let specialShown = false;

let giftIdx = -1;
const mask = document.getElementById('revealMask');
const giftEl = document.getElementById('giftBox');
const revealText = document.getElementById('revealText');
const revealSub = document.getElementById('revealSub');
const revealLabel = document.getElementById('revealLabel');

function showReveal() {
  let g;
  if (!specialShown) {
    specialShown = true;
    g = SPECIAL_GIFT;
    revealLabel.textContent = 'bazaozhuo 送给 Lindsey 一个';
    document.querySelector('.reveal-card').classList.add('special');
  } else {
    giftIdx = (giftIdx + 1 + Math.floor(Math.random() * 5)) % GIFTS.length;
    g = GIFTS[giftIdx];
    revealLabel.textContent = 'bazaozhuo 送你一个';
    document.querySelector('.reveal-card').classList.remove('special');
  }
  mask.hidden = false;
  giftEl.classList.remove('opened');
  revealText.textContent = '';
  revealSub.textContent = '';
  revealLabel.style.opacity = '0';
  requestAnimationFrame(() => {
    setTimeout(() => {
      giftEl.classList.add('opened');
      revealText.textContent = g.text;
      revealSub.textContent = g.sub;
      revealLabel.style.opacity = '1';
    }, 520);
  });
}

function closeReveal() { mask.hidden = true; }

ornLayer.addEventListener('dblclick', e => {
  if (e.target.closest('g[data-type]')) showReveal();
});

/* 手机没有"双击"：触摸屏上点一下装饰直接拆礼物（没选挂饰时） */
const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
if (coarse) {
  const hintEl = document.querySelector('.tray-hint');
  if (hintEl) hintEl.textContent = '点一下挂饰，再点树上的位置 · 点树上的装饰拆礼物';
  ornLayer.addEventListener('click', e => {
    if (selectedType) return;
    if (e.target.closest('g[data-type]')) showReveal();
  });
}

document.getElementById('revealClose').addEventListener('click', closeReveal);
document.getElementById('revealDone').addEventListener('click', closeReveal);
document.getElementById('revealAgain').addEventListener('click', showReveal);
mask.addEventListener('click', e => { if (e.target === mask) closeReveal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeReveal(); });

if (new URLSearchParams(location.search).has('reveal')) showReveal();
if (new URLSearchParams(location.search).has('static')) document.body.classList.add('static');
if (new URLSearchParams(location.search).has('demo')) {
  [[300,150,'red'],[252,320,'gold'],[348,430,'giftA'],[290,510,'snow'],[214,505,'blue'],[380,520,'giftB']]
    .forEach(([x,y,t]) => makeOrnament(t, x, y, false));
}


/* ============================================================
   白天 / 夜晚
   ============================================================ */
const modeBtn = document.getElementById('modeBtn');

function applyTime(t, persist) {
  document.documentElement.dataset.time = t;
  modeBtn.textContent = t === 'day' ? '🌙 夜晚' : '☀ 白天';
  modeBtn.setAttribute('aria-label', t === 'day' ? '切换到夜晚' : '切换到白天');
  if (persist) { try { localStorage.setItem('xmas-time', t); } catch (e) {} }
}

modeBtn.addEventListener('click', () => {
  applyTime(document.documentElement.dataset.time === 'day' ? 'night' : 'day', true);
});

(function initTime() {
  applyTime(document.documentElement.dataset.time || 'night');
})();
