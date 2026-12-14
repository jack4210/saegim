'use strict';

/* 새김 — 말씀 암송 웹앱. 모든 데이터는 이 기기의 localStorage에만 저장된다. */

const STORE_KEY = 'saegim.v1';
const APP_VERSION = '28'; // 나눔 탭 아래에 표시. 새 버전이 적용됐는지 확인하는 용도
// 단계(box)별 다음 복습까지의 일수. 통과하면 한 단계 올라가고 그 단계의 간격만큼 뒤에 다시 나온다.
const INTERVALS = [0, 1, 2, 4, 7, 15, 30];
const MAX_BOX = INTERVALS.length - 1;
const MODES = [['read', '보기'], ['blank', '빈칸 1'], ['blank2', '빈칸 2'], ['order', '순서'], ['initial', '첫 글자'], ['type', '입력']];
// 하루 한 말씀: 새 말씀은 그날 모든 단계를 거쳐 끝까지 외운다. 다시 볼 때는 익숙해질수록 단계가 줄어든다.
// 직접 입력은 원하는 사람만 탭에서 고른다.
function stepsFor(v, free) {
  if (free) return ['order'];
  if (v.box <= 0) return ['read', 'blank', 'blank2', 'order', 'initial'];
  return ['initial']; // 다시 보기
}
const SESSION_MAX = 10; // 한 번에 다시 보는 말씀 수
const HINTS = {
  read: '소리 내어 두세 번 읽고 시작해요.',
  blank: '반짝이는 빈칸에 들어갈 말을 아래에서 골라 주세요.',
  blank2: '이번에는 아까 보였던 말이 가려졌어요. 빈칸에 들어갈 말을 골라 주세요.',
  order: '말씀 조각을 순서대로 눌러 이어 붙여 보세요.',
  initial: '첫 글자만 보고, 셋 중에서 맞는 말을 골라 주세요.',
  type: '원하면 해 보는 마지막 확인이에요. 보지 않고 끝까지 적어 보세요. 띄어쓰기와 문장부호는 보지 않아요.',
};
const SKIP = /[\s\p{P}\p{S}]/u;

// 기다리는 말씀에 미리 넣어 주는 널리 알려진 구절(개역한글, bible/ 본문 그대로). 앞의 다섯은 처음부터 있던 것.
const SAMPLES = [
  ['요한복음 3:16', '하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다 멸망치 않고 영생을 얻게 하려 하심이니라'],
  ['시편 23:1', '여호와는 나의 목자시니 내가 부족함이 없으리로다'],
  ['빌립보서 4:13', '내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라'],
  ['시편 119:105', '주의 말씀은 내 발에 등이요 내 길에 빛이니이다'],
  ['마태복음 11:28', '수고하고 무거운 짐진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라'],
  ['창세기 1:1', '태초에 하나님이 천지를 창조하시니라'],
  ['여호수아 1:9', '내가 네게 명한 것이 아니냐 마음을 강하게 하고 담대히 하라 두려워 말며 놀라지 말라 네가 어디로 가든지 네 하나님 여호와가 너와 함께 하느니라 하시니라'],
  ['시편 1:1-2', '복 있는 사람은 악인의 꾀를 좇지 아니하며 죄인의 길에 서지 아니하며 오만한 자의 자리에 앉지 아니하고 오직 여호와의 율법을 즐거워하여 그 율법을 주야로 묵상하는 자로다'],
  ['시편 27:1', '여호와는 나의 빛이요 나의 구원이시니 내가 누구를 두려워하리요 여호와는 내 생명의 능력이시니 내가 누구를 무서워하리요'],
  ['시편 37:4', '또 여호와를 기뻐하라 저가 네 마음의 소원을 이루어 주시리로다'],
  ['시편 46:1', '하나님은 우리의 피난처시요 힘이시니 환난 중에 만날 큰 도움이시라'],
  ['시편 121:1-2', '내가 산을 향하여 눈을 들리라 나의 도움이 어디서 올꼬 나의 도움이 천지를 지으신 여호와에게서로다'],
  ['잠언 3:5-6', '너는 마음을 다하여 여호와를 의뢰하고 네 명철을 의지하지 말라 너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라'],
  ['잠언 16:9', '사람이 마음으로 자기의 길을 계획할지라도 그 걸음을 인도하는 자는 여호와시니라'],
  ['이사야 40:31', '오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리의 날개치며 올라감 같을 것이요 달음박질하여도 곤비치 아니하겠고 걸어가도 피곤치 아니하리로다'],
  ['이사야 41:10', '두려워 말라 내가 너와 함께 함이니라 놀라지 말라 나는 네 하나님이 됨이니라 내가 너를 굳세게 하리라 참으로 너를 도와 주리라 참으로 나의 의로운 오른손으로 너를 붙들리라'],
  ['이사야 53:5', '그가 찔림은 우리의 허물을 인함이요 그가 상함은 우리의 죄악을 인함이라 그가 징계를 받음으로 우리가 평화를 누리고 그가 채찍에 맞음으로 우리가 나음을 입었도다'],
  ['예레미야 29:11', '나 여호와가 말하노라 너희를 향한 나의 생각은 내가 아나니 재앙이 아니라 곧 평안이요 너희 장래에 소망을 주려하는 생각이라'],
  ['예레미야 33:3', '너는 내게 부르짖으라 내가 네게 응답하겠고 네가 알지 못하는 크고 비밀한 일을 네게 보이리라'],
  ['예레미야애가 3:22-23', '여호와의 자비와 긍휼이 무궁하시므로 우리가 진멸되지 아니함이니이다 이것이 아침마다 새로우니 주의 성실이 크도소이다'],
  ['미가 6:8', '사람아 주께서 선한 것이 무엇임을 네게 보이셨나니 여호와께서 네게 구하시는 것이 오직 공의를 행하며 인자를 사랑하며 겸손히 네 하나님과 함께 행하는 것이 아니냐'],
  ['하박국 3:17-18', '비록 무화과나무가 무성치 못하며 포도나무에 열매가 없으며 감람나무에 소출이 없으며 밭에 식물이 없으며 우리에 양이 없으며 외양간에 소가 없을찌라도 나는 여호와를 인하여 즐거워하며 나의 구원의 하나님을 인하여 기뻐하리로다'],
  ['마태복음 5:3', '심령이 가난한 자는 복이 있나니 천국이 저희 것임이요'],
  ['마태복음 6:33', '너희는 먼저 그의 나라와 그의 의를 구하라 그리하면 이 모든 것을 너희에게 더하시리라'],
  ['마태복음 7:7', '구하라 그러면 너희에게 주실 것이요 찾으라 그러면 찾을 것이요 문을 두드리라 그러면 너희에게 열릴 것이니'],
  ['마태복음 22:37', '예수께서 가라사대 네 마음을 다하고 목숨을 다하고 뜻을 다하여 주 너의 하나님을 사랑하라 하셨으니'],
  ['마태복음 28:19-20', '그러므로 너희는 가서 모든 족속으로 제자를 삼아 아버지와 아들과 성령의 이름으로 세례를 주고 내가 너희에게 분부한 모든 것을 가르쳐 지키게 하라 볼찌어다 내가 세상 끝날까지 너희와 항상 함께 있으리라 하시니라'],
  ['마가복음 9:23', '예수께서 이르시되 할 수 있거든이 무슨 말이냐 믿는 자에게는 능치 못할 일이 없느니라 하시니'],
  ['요한복음 1:1', '태초에 말씀이 계시니라 이 말씀이 하나님과 함께 계셨으니 이 말씀은 곧 하나님이시니라'],
  ['요한복음 1:12', '영접하는 자 곧 그 이름을 믿는 자들에게는 하나님의 자녀가 되는 권세를 주셨으니'],
  ['요한복음 8:32', '진리를 알찌니 진리가 너희를 자유케 하리라'],
  ['요한복음 11:25', '예수께서 가라사대 나는 부활이요 생명이니 나를 믿는 자는 죽어도 살겠고'],
  ['요한복음 14:6', '예수께서 가라사대 내가 곧 길이요 진리요 생명이니 나로 말미암지 않고는 아버지께로 올 자가 없느니라'],
  ['요한복음 14:27', '평안을 너희에게 끼치노니 곧 나의 평안을 너희에게 주노라 내가 너희에게 주는 것은 세상이 주는 것 같지 아니하니라 너희는 마음에 근심도 말고 두려워하지도 말라'],
  ['요한복음 15:5', '나는 포도나무요 너희는 가지니 저가 내 안에, 내가 저 안에 있으면 이 사람은 과실을 많이 맺나니 나를 떠나서는 너희가 아무것도 할 수 없음이라'],
  ['사도행전 1:8', '오직 성령이 너희에게 임하시면 너희가 권능을 받고 예루살렘과 온 유대와 사마리아와 땅 끝까지 이르러 내 증인이 되리라 하시니라'],
  ['로마서 1:16', '내가 복음을 부끄러워하지 아니하노니 이 복음은 모든 믿는 자에게 구원을 주시는 하나님의 능력이 됨이라 첫째는 유대인에게요 또한 헬라인에게로다'],
  ['로마서 3:23', '모든 사람이 죄를 범하였으매 하나님의 영광에 이르지 못하더니'],
  ['로마서 5:8', '우리가 아직 죄인 되었을 때에 그리스도께서 우리를 위하여 죽으심으로 하나님께서 우리에게 대한 자기의 사랑을 확증하셨느니라'],
  ['로마서 6:23', '죄의 삯은 사망이요 하나님의 은사는 그리스도 예수 우리 주 안에 있는 영생이니라'],
  ['로마서 8:28', '우리가 알거니와 하나님을 사랑하는 자 곧 그 뜻대로 부르심을 입은 자들에게는 모든 것이 합력하여 선을 이루느니라'],
  ['로마서 10:10', '사람이 마음으로 믿어 의에 이르고 입으로 시인하여 구원에 이르느니라'],
  ['로마서 12:2', '너희는 이 세대를 본받지 말고 오직 마음을 새롭게 함으로 변화를 받아 하나님의 선하시고 기뻐하시고 온전하신 뜻이 무엇인지 분별하도록 하라'],
  ['고린도전서 10:13', '사람이 감당할 시험 밖에는 너희에게 당한 것이 없나니 오직 하나님은 미쁘사 너희가 감당치 못할 시험 당함을 허락지 아니하시고 시험 당할 즈음에 또한 피할 길을 내사 너희로 능히 감당하게 하시느니라'],
  ['고린도전서 13:13', '그런즉 믿음, 소망, 사랑, 이 세 가지는 항상 있을 것인데 그 중에 제일은 사랑이라'],
  ['고린도후서 5:17', '그런즉 누구든지 그리스도 안에 있으면 새로운 피조물이라 이전 것은 지나갔으니 보라 새것이 되었도다'],
  ['고린도후서 12:9', '내게 이르시기를 내 은혜가 네게 족하도다 이는 내 능력이 약한데서 온전하여짐이라 하신지라 이러므로 도리어 크게 기뻐함으로 나의 여러 약한 것들에 대하여 자랑하리니 이는 그리스도의 능력으로 내게 머물게 하려함이라'],
  ['갈라디아서 2:20', '내가 그리스도와 함께 십자가에 못 박혔나니 그런즉 이제는 내가 산 것이 아니요 오직 내 안에 그리스도께서 사신 것이라 이제 내가 육체 가운데 사는 것은 나를 사랑하사 나를 위하여 자기 몸을 버리신 하나님의 아들을 믿는 믿음 안에서 사는 것이라'],
  ['갈라디아서 5:22-23', '오직 성령의 열매는 사랑과 희락과 화평과 오래 참음과 자비와 양선과 충성과 온유와 절제니 이같은 것을 금지할 법이 없느니라'],
  ['에베소서 2:8-9', '너희가 그 은혜를 인하여 믿음으로 말미암아 구원을 얻었나니 이것이 너희에게서 난 것이 아니요 하나님의 선물이라 행위에서 난 것이 아니니 이는 누구든지 자랑치 못하게 함이니라'],
  ['빌립보서 4:6-7', '아무 것도 염려하지 말고 오직 모든 일에 기도와 간구로, 너희 구할 것을 감사함으로 하나님께 아뢰라 그리하면 모든 지각에 뛰어난 하나님의 평강이 그리스도 예수 안에서 너희 마음과 생각을 지키시리라'],
  ['골로새서 3:23', '무슨 일을 하든지 마음을 다하여 주께 하듯하고 사람에게 하듯하지 말라'],
  ['데살로니가전서 5:16-18', '항상 기뻐하라 쉬지 말고 기도하라 범사에 감사하라 이는 그리스도 예수 안에서 너희를 향하신 하나님의 뜻이니라'],
  ['디모데후서 3:16', '모든 성경은 하나님의 감동으로 된 것으로 교훈과 책망과 바르게 함과 의로 교육하기에 유익하니'],
  ['히브리서 4:12', '하나님의 말씀은 살았고 운동력이 있어 좌우에 날선 어떤 검보다도 예리하여 혼과 영과 및 관절과 골수를 찔러 쪼개기까지 하며 또 마음의 생각과 뜻을 감찰하나니'],
  ['히브리서 11:1', '믿음은 바라는 것들의 실상이요 보지 못하는 것들의 증거니'],
  ['야고보서 1:5', '너희 중에 누구든지 지혜가 부족하거든 모든 사람에게 후히 주시고 꾸짖지 아니하시는 하나님께 구하라 그리하면 주시리라'],
  ['베드로전서 5:7', '너희 염려를 다 주께 맡겨 버리라 이는 저가 너희를 권고하심이니라'],
  ['요한일서 1:9', '만일 우리가 우리 죄를 자백하면 저는 미쁘시고 의로우사 우리 죄를 사하시며 모든 불의에서 우리를 깨끗케 하실 것이요'],
  ['요한일서 4:19', '우리가 사랑함은 그가 먼저 우리를 사랑하셨음이라'],
  ['요한계시록 3:20', '볼찌어다 내가 문밖에 서서 두드리노니 누구든지 내 음성을 듣고 문을 열면 내가 그에게로 들어가 그로 더불어 먹고 그는 나로 더불어 먹으리라'],
];

/* ---------- 도우미 ---------- */

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function dstr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const today = () => dstr(new Date());
function addDays(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  return dstr(new Date(y, m - 1, d + n));
}
function prettyDate(s) {
  const [, m, d] = s.split('-').map(Number);
  return `${m}월 ${d}일`;
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const tokens = (text) => text.trim().split(/\s+/);
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/* ---------- 저장 ---------- */

// started: 처음 새기기 시작한 날. null이면 아직 열리지 않은 '기다리는 말씀'.
function newVerse(ref, text) {
  return { id: uid(), ref, text, box: 0, due: today(), added: today(), started: null, reviews: 0 };
}

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && Array.isArray(s.verses)) {
        if (!Array.isArray(s.days)) s.days = [];
        s.verses.forEach((v) => {
          if (v.started === undefined) v.started = v.box > 0 || v.reviews > 0 ? (v.added || today()) : null;
        });
        return seed(s);
      }
    }
  } catch (e) { /* 손상된 데이터는 무시하고 새로 시작 */ }
  return seed({ verses: [], days: [], seeded: [] });
}

// 미리 넣어 주는 구절 가운데 아직 한 번도 넣어 준 적 없는 것만 기다리는 말씀 끝에 더한다.
// 한 번 넣어 준 구절은 지워도 다시 생기지 않는다.
function seed(s) {
  if (!Array.isArray(s.seeded)) s.seeded = SAMPLES.slice(0, 5).map(([ref]) => ref); // 예전부터 쓰던 기기
  let added = false;
  SAMPLES.forEach(([ref, text]) => {
    if (s.seeded.includes(ref)) return;
    s.seeded.push(ref);
    if (!s.verses.some((v) => v.ref === ref)) s.verses.push(newVerse(ref, text));
    added = true;
  });
  if (added) { try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) { /* 다음 저장 때 다시 시도 */ } }
  return s;
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(S));
  } catch (e) {
    toast('저장하지 못했어요');
  }
}

let S = load();
const ui = { tab: 'today', session: null, form: null, detail: null, pick: null, pendingImport: null, shareUrl: '' };

const byId = (id) => S.verses.find((v) => v.id === id);
// 오늘 다시 볼 말씀(이미 시작한 것 중 복습일이 된 것)
const reviewDue = () => S.verses
  .filter((v) => v.started && v.due <= today())
  .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.box - b.box));
const waiting = () => S.verses.filter((v) => !v.started);
const startedToday = () => S.verses.some((v) => v.started === today());
// 새 말씀은 하루에 하나만 열린다.
const todaysNew = () => (startedToday() ? null : waiting()[0] || null);

function markDay() {
  const t = today();
  if (!S.days.includes(t)) {
    S.days.push(t);
    if (S.days.length > 400) S.days = S.days.slice(-400);
  }
}

// 이번 주(주일~토요일)에 새긴 날. 하루 빠져도 기록이 무너지지 않도록 주 단위로 센다.
function weekInfo() {
  const t = today();
  const start = addDays(t, -new Date().getDay());
  const set = new Set(S.days);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    days.push({ label: '일월화수목금토'[i], on: set.has(d), today: d === t });
  }
  return { days, count: days.filter((d) => d.on).length };
}

const isWhole = (v) => !!v.started && v.box >= 1; // 한 번 끝까지 외우면 새긴 말씀
function dots(box) {
  let h = '<span class="dots">';
  for (let i = 1; i <= MAX_BOX; i++) h += `<i class="${i <= box ? 'on' : ''}"></i>`;
  return h + '</span>';
}

// 돌판: 외운 말씀은 온전히 새겨져 있다. carve를 주면 지금 막 새겨지는 것처럼 움직인다.
function tabletHtml(v, carve) {
  const chars = [...v.text];
  const total = Math.max(1, chars.filter((c) => !/\s/.test(c)).length);
  const whole = isWhole(v);
  let k = 0;
  const body = chars.map((c) => {
    if (/\s/.test(c)) return ' ';
    const i = k++;
    if (!whole) return `<span class="faint">${esc(c)}</span>`;
    if (carve) return `<span class="cut new" style="animation-delay:${Math.round((i / total) * 1400)}ms">${esc(c)}</span>`;
    return `<span class="cut">${esc(c)}</span>`;
  }).join('');
  return `<div class="tablet${whole ? ' whole' : ''}"><div class="tref">${esc(v.ref)}</div><div class="ttext">${body}</div></div>`;
}

/* ---------- 암송 세션 ---------- */

function startSession(ids, free) {
  if (!ids.length) return;
  ui.session = { queue: [...ids], free, done: 0, total: ids.length, finished: false, cur: null, reward: null,
    steps: [], step: 0, split: null, peek: false, dropped: new Set() };
  startCard();
  render();
}

function startCard() {
  const s = ui.session;
  const v = byId(s.queue[0]);
  if (!v) {
    s.queue.shift();
    if (s.queue.length) return startCard();
    s.finished = true;
    return;
  }
  // 빈칸 1과 빈칸 2는 서로 반대쪽을 가린다.
  const n = tokens(v.text).length;
  const idx = shuffle([...Array(n).keys()]);
  const a = new Set(idx.slice(0, Math.ceil(n / 2)));
  const b = n < 2 ? a : new Set(idx.slice(Math.ceil(n / 2)));
  s.split = { a, b };
  s.steps = stepsFor(v, s.free);
  s.step = 0;
  s.peek = false;
  s.states = {}; // 단계별 진행 상태. 이전 단계로 돌아가면 마친 화면이 그대로 보인다.
  s.reached = 0; // 지금까지 열린 마지막 단계
  setMode(s.steps[0]);
}

// fresh가 아니면 그 단계에서 하던(또는 마친) 상태를 그대로 다시 보여 준다.
function setMode(mode, fresh) {
  const s = ui.session;
  if (!fresh && s.states[mode]) { s.cur = s.states[mode]; return; }
  const toks = tokens(byId(s.queue[0]).text);
  let hidden = new Set();
  let order = null;
  if (mode === 'blank') hidden = s.split.a;
  if (mode === 'blank2') hidden = s.split.b;
  if (mode === 'order') {
    // 긴 구절은 두세 어절씩 묶어 조각 수를 줄인다.
    const size = toks.length > 20 ? 3 : toks.length > 10 ? 2 : 1;
    const chunks = [];
    for (let i = 0; i < toks.length; i += size) chunks.push(toks.slice(i, i + size).join(' '));
    const cards = shuffle(chunks.map((_, i) => i));
    if (chunks.length > 1 && cards.every((c, i) => c === i)) cards.reverse();
    order = { chunks, cards, used: new Set(), placed: 0, wrong: -1, hint: false, miss: 0 };
  }
  s.cur = { mode, hidden, revealed: new Set(), result: null, order, follow: { typed: '', spoken: '', interim: '', done: false, pos: 0, want: false },
    // 고르기 놀이(빈칸·첫 글자): 낱말 조각, 쓴 조각, 틀린 횟수, 연속 정답
    tray: shuffle([...hidden]), used: new Set(), choices: {}, miss: 0, combo: 0, wrong: -1, hint: false, last: -1 };
  s.states[mode] = s.cur;
}

// 이 단계를 끝까지 했는가: 말씀을 다 채움 / 가린 곳을 모두 확인 / 조각을 다 이어 붙임 / 거의 맞게 적음
function stepDone(c, v) {
  if (c.mode === 'read') return c.follow.done;
  if (c.mode === 'blank' || c.mode === 'blank2') return [...c.hidden].every((i) => c.revealed.has(i));
  if (c.mode === 'initial') return tokens(v.text).every((t, i) => [...t].length < 2 || c.revealed.has(i));
  if (c.mode === 'order') return c.order.placed >= c.order.chunks.length;
  if (c.mode === 'type') return !!c.result && c.result.score >= 0.9;
  return true;
}

const allStepsDone = (s, v) => s.steps.every((k) => s.states[k] && stepDone(s.states[k], v));

// 지금 단계를 마쳤을 때: 다음 단계로 가거나, 마지막이면 이 말씀을 마친다.
function nextStep() {
  const s = ui.session;
  const v = byId(s.queue[0]);
  if (s.free) return grade(true);
  const at = s.steps.indexOf(s.cur.mode);
  if (at < 0 && s.cur.mode !== 'type') { // 복습 중 잠깐 본 뒤에는 하던 단계로 돌아간다
    setMode(s.steps[s.step]);
    return render();
  }
  if (s.cur.mode === 'type' ? !allStepsDone(s, v) : !stepDone(s.cur, v)) return toast('이 단계를 먼저 마쳐 주세요');
  const next = s.cur.mode === 'type' ? s.steps.length : at + 1;
  if (next >= s.steps.length) {
    // 복습에서 너무 많이 틀렸으면 이번 세션 끝에 한 번 더 본다.
    const n = hiddenIdx(s.cur, tokens(v.text)).length;
    const tooMany = s.cur.mode === 'initial' && s.cur.miss > Math.max(2, n / 3);
    return grade(!((s.peek || tooMany) && v.box > 0));
  }
  s.reached = Math.max(s.reached, next);
  s.step = next;
  setMode(s.steps[next]);
  render();
}

// 복습 중 '한 번 더 볼게요': 말씀을 다시 보여 주고, 하던 단계로 돌아간다. 이 말씀은 세션 끝에 한 번 더 나온다.
function peek() {
  const s = ui.session;
  s.peek = true;
  setMode('read', true);
  render();
}

function grade(pass) {
  const s = ui.session;
  const v = byId(s.queue[0]);
  markDay();
  let reward = null;
  if (!s.free && v) {
    if (!v.started) v.started = today();
    if (pass) {
      const from = v.box;
      v.box = Math.min(v.box + 1, MAX_BOX);
      v.due = addDays(today(), INTERVALS[v.box]);
      v.reviews = (v.reviews || 0) + 1;
      if (from === 0) reward = { id: v.id }; // 처음 외운 날에만 돌판을 보여 준다
    } else {
      // 한 단계만 내려가고(한 번만), 이번 세션 끝에 한 번 더 본다.
      if (v.box > 1 && !s.dropped.has(v.id)) { v.box -= 1; s.dropped.add(v.id); }
      v.due = today();
    }
  }
  const id = s.queue.shift();
  if (!pass && !s.free) s.queue.push(id);
  else s.done++;
  save();
  if (reward) { s.reward = reward; render(); return; }
  advance();
}

function advance() {
  const s = ui.session;
  s.reward = null;
  if (s.queue.length) startCard();
  else s.finished = true;
  render();
}

// 글자 단위 맞춤(공백·문장부호 제외). 원문 글자 중 입력에 순서대로 들어 있는 것을 찾는다.
function matchChars(orig, typed) {
  const a = [...orig.normalize('NFC')];
  const aIdx = [];
  a.forEach((c, i) => { if (!SKIP.test(c)) aIdx.push(i); });
  const A = aIdx.map((i) => a[i]);
  const B = [...typed.normalize('NFC')].filter((c) => !SKIP.test(c));
  const n = A.length, m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ok = new Set();
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { ok.add(aIdx[i]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return { a, ok, n, m };
}

// 원문에서 빠뜨리거나 다르게 쓴 글자를 표시한다.
function compare(orig, typed) {
  const r = matchChars(orig, typed);
  const score = r.n === 0 ? 0 : r.ok.size / Math.max(r.n, r.m);
  const html = r.a.map((c, k) => (r.ok.has(k) || SKIP.test(c) ? esc(c) : `<mark>${esc(c)}</mark>`)).join('');
  return { score, html };
}

/* ---------- 보기: 따라 적거나 말하면 말씀이 채워진다 ---------- */

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;

// 말씀은 언제나 앞에서부터 빈틈없이 채워진다.
//  f.pos   : 소리 내어 읽어서 채운 글자 수(앞에서부터)
//  f.typed : 그 뒤에 이어서 적고 있는 글자. 틀린 글자는 붉게 보이고, 지우기 전에는 그 뒤로 더 적히지 않는다.
const versChars = (text) => [...text.normalize('NFC')].filter((c) => !SKIP.test(c));

/* 한글은 자음·모음을 하나씩 눌러 한 글자를 만든다. 만들고 있는 글자가 '맞게 가는 중'인지 자음·모음 단위로 본다. */
const INI = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const FIN = ['', 'ㄱ', 'ㄲ', 'ㄱㅅ', 'ㄴ', 'ㄴㅈ', 'ㄴㅎ', 'ㄷ', 'ㄹ', 'ㄹㄱ', 'ㄹㅁ', 'ㄹㅂ', 'ㄹㅅ', 'ㄹㅌ', 'ㄹㅍ', 'ㄹㅎ', 'ㅁ', 'ㅂ', 'ㅂㅅ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
// 모음을 긋는 차례(ㅣ·ㆍ·ㅡ). 앞부분이 같으면 아직 만드는 중으로 본다(ㅗ→ㅘ, 천지인 자판의 ㅣ→ㅏ 등).
const STROKES = ['ㅣㆍ', 'ㅣㆍㅣ', 'ㅣㆍㆍ', 'ㅣㆍㆍㅣ', 'ㆍㅣ', 'ㆍㅣㅣ', 'ㆍㆍㅣ', 'ㆍㆍㅣㅣ', 'ㆍㅡ', 'ㆍㅡㅣㆍ', 'ㆍㅡㅣㆍㅣ', 'ㆍㅡㅣ', 'ㆍㆍㅡ', 'ㅡㆍ', 'ㅡㆍㆍㅣ', 'ㅡㆍㆍㅣㅣ', 'ㅡㆍㅣ', 'ㅡㆍㆍ', 'ㅡ', 'ㅡㅣ', 'ㅣ'];
// 한 자리를 여러 번 눌러 바꾸는 자음 묶음(천지인 자판)
const TAPS = ['ㄱㅋㄲ', 'ㄴㄹ', 'ㄷㅌㄸ', 'ㅂㅍㅃ', 'ㅅㅎㅆ', 'ㅈㅊㅉ', 'ㅇㅁ'];
const sameKey = (x, y) => !!x && !!y && (x === y || TAPS.some((g) => g.includes(x) && g.includes(y)));
const DOTS = /[ㆍᆞ·‥：:]/; // 모음을 만드는 중에 잠깐 보이는 점
function syl(ch) {
  const code = ch ? ch.codePointAt(0) - 0xac00 : -1;
  if (code < 0 || code > 11171) return null;
  return { i: Math.floor(code / 588), m: Math.floor((code % 588) / 28), f: code % 28 };
}
// c: 지금 만들고 있는 글자, target: 그 자리에 와야 할 글자, next: 그다음 글자
function composingOK(c, target, next) {
  const t = syl(target);
  if (!t) return false;
  if (INI.includes(c) || 'ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ'.includes(c)) return sameKey(c, INI[t.i]); // 첫소리만 누른 상태
  const s = syl(c);
  if (!s || s.i !== t.i) return false;
  if (!s.f) return STROKES[t.m].startsWith(STROKES[s.m]);
  if (s.m !== t.m) return false;
  // 받침: 이 글자의 받침이거나, 다음 글자의 첫소리로 넘어갈 자음이어야 한다(하나 → '한'을 거쳐 '하나').
  const n = syl(next);
  const want = t.f ? FIN[t.f][0] : (n ? INI[n.i] : '');
  return sameKey(FIN[s.f][0], want);
}

// 보통 입력칸처럼: 적은 글자가 그 자리에 그대로 보이고(틀리면 붉게), 지우기는 보이는 마지막 글자를 지운다.
// 돌려주는 값 — marks: 자리마다 on(맞음)/ing(만드는 중)/bad(틀림), lead: 앞에서부터 이어서 맞은 글자 수, wrong: 틀린 글자 수
function typedWalk(V, pos, typed) {
  const T = [...typed.normalize('NFC')].filter((c) => !SKIP.test(c) && !DOTS.test(c)).slice(0, Math.max(0, V.length - pos));
  let lead = 0, wrong = 0, clean = true;
  const marks = T.map((c, j) => {
    const target = V[pos + j];
    if (c === target) { if (clean) lead++; return { c, cls: 'on' }; }
    clean = false;
    if (j === T.length - 1 && composingOK(c, target, V[pos + j + 1])) return { c, cls: 'ing' };
    wrong++;
    return { c, cls: 'bad' };
  });
  return { marks, lead, wrong, right: marks.filter((m) => m.cls === 'on').length };
}

// 틀린 글자 뒤로는 더 적히지 않게 한다: 틀린 글자(붉게 보임)까지만 남기고 그 뒤에 친 것은 버린다.
// 입력칸에는 언제나 화면에 보이는 글자만 들어 있으므로, 지우기를 누르면 보이는 글자가 지워진다.
function blockFollow(input) {
  const s = ui.session;
  if (!s || !s.cur || s.cur.mode !== 'read') return;
  const f = s.cur.follow;
  const V = versChars(byId(s.queue[0]).text);
  const raw = [...input.value.normalize('NFC')];
  const kept = raw.map((c, i) => i).filter((i) => !SKIP.test(raw[i]) && !DOTS.test(raw[i]));
  for (let j = 0; j < kept.length - 1; j++) {
    if (raw[kept[j]] !== V[f.pos + j]) { // 틀린 글자 뒤에 무언가를 더 쳤다
      input.value = raw.slice(0, kept[j] + 1).join('');
      f.stuckVal = input.value; // 이 글자는 만드는 중이 아니라 틀린 것으로 굳었다
      buzz(true);
      return;
    }
  }
}

function followState(text, f) {
  const a = [...text.normalize('NFC')];
  const pos = f.pos || 0;
  const w = typedWalk(versChars(text), pos, f.typed);
  const lastMark = w.marks[w.marks.length - 1];
  if (lastMark && lastMark.cls === 'ing' && f.stuckVal && f.stuckVal === f.typed) { lastMark.cls = 'bad'; w.wrong++; }
  const at = pos + w.marks.length; // 다음에 적을 자리
  let q = 0, html = '';
  a.forEach((c) => {
    if (SKIP.test(c)) { html += esc(c); return; }
    if (q === at) html += '<i class="fcaret"></i>';
    if (q < pos) html += `<span class="on">${esc(c)}</span>`;
    else if (q < at) { const m = w.marks[q - pos]; html += `<span class="${m.cls}">${esc(m.c)}</span>`; }
    else html += `<span>${esc(c)}</span>`;
    q++;
  });
  if (at >= q) html += '<i class="fcaret"></i>';
  return { html, done: q > 0 && pos + w.right >= q, n: q, wrong: w.wrong };
}

// 짧은 진동. 안드로이드는 진동, 아이폰은 되는 기기에서만 가벼운 떨림(스위치 햅틱).
let hapticLabel = null;
// typing: 글자를 적는 중에는 아이폰용 떨림을 쓰지 않는다(숨은 스위치를 누르면 자판이 내려가 버린다).
function buzz(typing) {
  if (navigator.vibrate) { navigator.vibrate(35); return; }
  if (typing) return;
  try {
    if (!hapticLabel) {
      hapticLabel = document.createElement('label');
      hapticLabel.setAttribute('aria-hidden', 'true');
      hapticLabel.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.setAttribute('switch', '');
      box.tabIndex = -1;
      hapticLabel.appendChild(box);
      document.body.appendChild(hapticLabel);
    }
    hapticLabel.click();
  } catch (e) { /* 진동을 못 쓰는 기기 */ }
}

/* 소리 내어 읽기: 발음이 조금 달라도 채워지도록, 글자를 자음·모음으로 풀어 비슷한 소리끼리 견준다. */
const SIM = {
  i: [[0, 1, 15], [3, 4, 16], [7, 8, 17], [9, 10], [12, 13, 14], [11, 18]],
  m: [[1, 5, 3, 7], [10, 11, 15], [4, 8], [13, 18], [19, 20, 5], [0, 2], [4, 6], [8, 12], [13, 17], [0, 9], [4, 14], [16, 20], [18, 4]],
  f: [[1, 2, 3, 9, 24], [7, 19, 20, 22, 23, 25, 27], [17, 18, 26, 14, 11], [4, 5, 6], [8, 12, 13, 15], [16, 10], [4, 21, 16]],
};
function soundUnits(chars) { // [{t, v, q}] t: 초성 i / 중성 m / 종성 f / 그 밖의 글자 x, q: 몇 번째 글자인가
  const out = [];
  chars.forEach((ch, q) => {
    const code = ch.codePointAt(0) - 0xac00;
    if (code < 0 || code > 11171) { out.push({ t: 'x', v: ch.toLowerCase(), q }); return; }
    out.push({ t: 'i', v: Math.floor(code / 588), q }, { t: 'm', v: Math.floor((code % 588) / 28), q });
    if (code % 28) out.push({ t: 'f', v: code % 28, q });
  });
  return out;
}
// 받침과 'ㅇ·ㅎ' 첫소리는 이어 읽으면 사라지거나 옮겨 가므로 빠져도 가볍게 본다.
const weakUnit = (u) => u.t === 'f' || (u.t === 'i' && (u.v === 11 || u.v === 18));
const dropCost = (u) => (weakUnit(u) ? 0.4 : 1);
function swapCost(x, y) {
  if (x.t === y.t) {
    if (x.v === y.v) return 0;
    if (x.t !== 'x' && SIM[x.t].some((g) => g.includes(x.v) && g.includes(y.v))) return 0.3;
    return 1;
  }
  // 받침이 다음 글자 첫소리로 넘어가 들리는 경우(믿는→미는, 얻게→어께)
  if ((x.t === 'f' && y.t === 'i') || (x.t === 'i' && y.t === 'f')) return 0.6;
  return 1.2;
}

// from번째 글자부터 읽었다고 보고, 들은 말이 말씀의 어디까지 왔는지 돌려준다(낱말 끝까지 채운다).
function voiceReach(text, from, heard) {
  const chars = [...text.normalize('NFC')];
  const V = [], wordEnd = []; // 공백·문장부호를 뺀 글자들, 각 글자가 속한 낱말의 끝(다음 글자 번호)
  let start = 0;
  chars.forEach((c, k) => {
    if (!SKIP.test(c)) V.push(c);
    if (/\s/.test(c) || k === chars.length - 1) { for (let q = start; q < V.length; q++) wordEnd[q] = V.length; start = V.length; }
  });
  const n = V.length;
  const H = soundUnits([...heard.normalize('NFC')].filter((c) => !SKIP.test(c)));
  if (from >= n || H.length < 2) return Math.min(from, n);
  // 너무 멀리까지 견줄 필요는 없다: 들은 길이의 두 배쯤까지만 본다.
  const U = soundUnits(V.slice(from, from + Math.ceil(H.length / 2) * 2 + 12));
  let prev = new Float32Array(U.length + 1), cur = new Float32Array(U.length + 1);
  for (let j = 1; j <= U.length; j++) prev[j] = prev[j - 1] + dropCost(U[j - 1]);
  for (let i = 1; i <= H.length; i++) {
    cur[0] = prev[0] + dropCost(H[i - 1]);
    for (let j = 1; j <= U.length; j++) {
      cur[j] = Math.min(prev[j - 1] + swapCost(H[i - 1], U[j - 1]), prev[j] + dropCost(H[i - 1]), cur[j - 1] + dropCost(U[j - 1]));
    }
    [prev, cur] = [cur, prev];
  }
  let best = 0;
  for (let j = 1; j <= U.length; j++) if (prev[j] - 0.02 * j <= prev[best] - 0.02 * best) best = j;
  // 들은 소리의 절반 넘게 어긋나면 말씀을 읽은 것이 아니라고 본다.
  if (!best || prev[best] > H.length * 0.55) return from;
  let reach = wordEnd[from + U[best - 1].q] || from;
  if (n - reach <= Math.max(1, Math.floor(n * 0.08))) reach = n; // 거의 끝까지 왔으면 다 읽은 것으로
  return Math.max(from, reach);
}

function followHint(f) {
  if (f.done) return '끝까지 따라 했어요. 잘했어요!';
  if (rec) {
    const heard = `${f.spoken} ${f.interim}`.trim();
    return heard ? `듣는 중 · ${heard.slice(-28)}` : '듣고 있어요. 말씀을 소리 내어 읽어 보세요. 막히면 이어서 적어도 돼요.';
  }
  const gate = ui.session && !ui.session.free && ui.session.steps.includes('read') ? ' 끝까지 채우면 다음으로 넘어가요.' : '';
  return (SR ? '말씀을 눌러 그 위에 따라 적거나, 마이크로 소리 내어 읽어 보세요. 틀린 글자는 지워야 다음으로 넘어가요.' : '말씀을 눌러 그 위에 따라 적어 보세요. 틀린 글자는 지워야 다음으로 넘어가요.') + gate;
}

// 입력할 때마다 화면 전체를 다시 그리지 않고(한글 조합이 끊기지 않도록) 글자 색만 바꾼다.
function updateFollow() {
  const s = ui.session;
  const box = $('#follow');
  if (!s || !s.cur || s.cur.mode !== 'read' || !box) return;
  const f = s.cur.follow;
  const input = $('#follow-in');
  if (input) f.typed = input.value;
  const r = followState(byId(s.queue[0]).text, f);
  if (r.wrong > (f.wrongN || 0)) buzz(true); // 틀린 자음·모음을 누른 순간
  f.wrongN = r.wrong;
  const was = f.done;
  f.done = r.done;
  if (f.done && !was) { f.want = false; stopMic(); return render(true); } // 다 채웠으면 화면을 다시 그려 버튼을 연다(키보드도 내려간다)
  box.innerHTML = r.html;
  const nextBtn = $('#step-next');
  if (nextBtn && nextBtn.dataset.gate) nextBtn.disabled = !f.done;
  box.classList.toggle('done', f.done);
  const hint = $('#follow-hint');
  if (hint) hint.textContent = followHint(f);
  const mic = $('#mic');
  if (mic) mic.classList.toggle('on', !!rec);
}

// 지금까지 맞게 적은 글자를 '채운 글자'로 굳히고 입력칸을 비운다. 그 뒤부터 소리로 이어 간다.
function settleTyped(text, f) {
  f.pos += typedWalk(versChars(text), f.pos, f.typed).lead;
  f.typed = '';
  f.wrongN = 0;
  const input = $('#follow-in');
  if (input) input.value = '';
}

function stopMic() {
  if (rec) { try { rec.stop(); } catch (e) { /* 이미 멈춤 */ } }
}

function toggleMic() {
  const s = ui.session;
  const f = s.cur.follow;
  if (rec) { f.want = false; return stopMic(); }
  if (!SR) return toast('이 브라우저에서는 음성 입력을 쓸 수 없어요');
  f.want = true; // 말이 잠깐 끊겨 인식이 멈춰도, 끌 때까지 알아서 다시 듣는다
  f.quick = 0;
  startRec(f, byId(s.queue[0]).text);
}

function startRec(f, text) {
  settleTyped(text, f);
  const from = f.pos;
  const began = Date.now();
  const r = new SR();
  r.lang = 'ko-KR';
  r.interimResults = true;
  r.continuous = true;
  r.maxAlternatives = 3;
  r.onresult = (e) => {
    let fin = '', inter = '', reach = f.pos;
    const alts = ['', '', '']; // 인식 후보를 여럿 받아, 말씀에 가장 가깝게 들린 것을 쓴다
    for (let i = 0; i < e.results.length; i++) {
      const res = e.results[i];
      if (res.isFinal) fin += res[0].transcript + ' ';
      else inter += res[0].transcript;
      alts.forEach((_, k) => { alts[k] += (res[k] || res[0]).transcript + ' '; });
    }
    alts.forEach((h) => { reach = Math.max(reach, voiceReach(text, from, h)); });
    if (reach > f.pos) { settleTyped(text, f); f.pos = Math.max(f.pos, reach); }
    f.spoken = fin.trim();
    f.interim = inter;
    updateFollow();
  };
  r.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { f.want = false; toast('마이크 사용을 허용해 주세요'); }
    else if (e.error !== 'no-speech' && e.error !== 'aborted') { f.want = false; toast('음성 입력을 쓸 수 없어요. 따라 적어 주세요'); }
  };
  r.onend = () => {
    if (rec === r) rec = null;
    f.spoken = '';
    f.interim = '';
    // 시작하자마자 꺼지는 일이 되풀이되면 그만둔다.
    f.quick = Date.now() - began < 1200 ? (f.quick || 0) + 1 : 0;
    const here = ui.session && ui.session.cur && ui.session.cur.follow === f && $('#follow');
    if (f.want && !f.done && here && f.quick < 3) return startRec(f, text);
    f.want = false;
    updateFollow();
  };
  try {
    r.start();
    rec = r;
  } catch (e) {
    f.want = false;
    toast('음성 입력을 시작하지 못했어요');
  }
  updateFollow();
}

// 이 단계에서 가려지는 낱말들(첫 글자: 두 글자 이상인 말 전부)
function hiddenIdx(c, toks) {
  return toks.map((_, i) => i).filter((i) => (c.mode === 'initial' ? [...toks[i]].length > 1 : c.hidden.has(i)));
}
// 지금 맞힐 차례인 빈칸
function activeIdx(c, toks) {
  const left = hiddenIdx(c, toks).filter((i) => !c.revealed.has(i));
  return left.length ? left[0] : -1;
}

function maskedHtml(v, c) {
  const toks = tokens(v.text);
  const now = activeIdx(c, toks);
  return toks.map((t, i) => {
    const chars = [...t];
    // 첫 글자 연습: 한 글자짜리 말은 가릴 것이 없어 그대로 보여 준다.
    const hide = c.mode === 'initial' ? chars.length > 1 : c.hidden.has(i);
    if (!hide) return `<span class="w">${esc(t)}</span>`;
    if (c.revealed.has(i)) return `<span class="w shown${c.last === i ? ' pop' : ''}">${esc(t)}</span>`;
    const cls = `blank ini${now === i ? ' now' : ''}`;
    if (c.mode === 'initial') return `<span class="${cls}"><b>${esc(chars[0])}</b>${'<i></i>'.repeat(chars.length - 1)}</span>`;
    return `<span class="${cls}">${'<i></i>'.repeat(chars.length)}</span>`;
  }).join(' ');
}

// 첫 글자가 같은 낱말 묶음(성경에 자주 나오는 말). 헷갈리는 보기를 만드는 데 쓴다.
let WORDS = null;
fetch('words.json').then((r) => (r.ok ? r.json() : null)).then((d) => { WORDS = d; }).catch(() => {});

// 첫 글자 퀴즈의 보기 셋: 정답 하나와, 첫 글자가 같은 다른 말 둘
function choicesFor(c, toks, i) {
  if (c.choices[i]) return c.choices[i];
  const t = toks[i];
  const m = t.match(/^([\s\p{P}\p{S}]*)(.*?)([\s\p{P}\p{S}]*)$/u);
  const core = m[2] || t, head = m[2] ? m[1] : '', tail = m[2] ? m[3] : '';
  const cc = [...core];
  let pool = ((WORDS && WORDS[cc[0]]) || '').split(' ').filter((w) => w && w !== core);
  if (pool.length < 2) { // 묶음에 없으면 이 말씀의 다른 말에 첫 글자만 바꿔 만든다
    toks.forEach((o) => {
      const oc = [...o.replace(/^[\s\p{P}\p{S}]+|[\s\p{P}\p{S}]+$/gu, '')];
      const w = cc[0] + oc.slice(1).join('');
      if (oc.length > 1 && w !== core && !pool.includes(w)) pool.push(w);
    });
  }
  // 길이가 비슷한 말을 먼저 고른다.
  pool = shuffle(pool).sort((x, y) => Math.abs([...x].length - cc.length) - Math.abs([...y].length - cc.length));
  const wrong = shuffle(pool.slice(0, 4)).slice(0, 2).map((w) => head + w + tail);
  c.choices[i] = shuffle([t, ...wrong]);
  return c.choices[i];
}

function starLine(miss) {
  if (!miss) return '<b class="stars3">★★★</b> 한 번도 틀리지 않았어요!';
  if (miss <= 2) return '<b class="stars3">★★<s>★</s></b> 잘했어요. 거의 다 맞혔어요.';
  return '<b class="stars3">★<s>★★</s></b> 끝까지 해냈어요. 다시 하면 별을 더 모을 수 있어요.';
}

// 빈칸: 가려진 말 조각 가운데 고르기 / 첫 글자: 보기 셋 가운데 고르기
function gameTray(v, c) {
  const toks = tokens(v.text);
  const now = activeIdx(c, toks);
  if (now < 0) return '';
  const chip = (k, w) => `<button class="chip${c.wrong === k ? ' wrong' : ''}${c.hint && w === toks[now] ? ' hinted' : ''}" data-act="guess" data-k="${k}">${esc(w)}</button>`;
  const chips = c.mode === 'initial'
    ? choicesFor(c, toks, now).map((w, k) => chip(k, w)).join('')
    : c.tray.filter((i) => !c.used.has(i)).map((i) => chip(i, toks[i])).join('');
  const left = hiddenIdx(c, toks).filter((i) => !c.revealed.has(i)).length;
  return `<div class="tray${c.mode === 'initial' ? ' choices' : ''}">${chips}</div>
    <div class="gamebar"><span>남은 빈칸 ${left}</span>${c.combo >= 3 ? `<span class="combo">${c.combo}연속 정답!</span>` : ''}</div>`;
}

function orderHtml(o) {
  const done = o.placed >= o.chunks.length;
  const built = o.chunks.slice(0, o.placed).map(esc).join(' ');
  if (done) return `<div class="verse built">${built}</div><p class="hint">${starLine(o.miss)}</p>`;
  const hintCard = o.hint ? o.cards.find((c) => !o.used.has(c) && o.chunks[c] === o.chunks[o.placed]) : -1;
  const chips = o.cards.filter((c) => !o.used.has(c)).map((c) =>
    `<button class="chip${o.wrong === c ? ' wrong' : ''}${hintCard === c ? ' hinted' : ''}" data-act="pick" data-c="${c}">${esc(o.chunks[c])}</button>`).join('');
  return `<div class="verse built">${built} <span class="caret"></span></div>
    <div class="tray">${chips}</div><p class="hint">${HINTS.order}</p>`;
}

/* ---------- 화면 ---------- */

function weekHtml(w) {
  return `<div class="week">${w.days.map((d) =>
    `<div class="day${d.on ? ' on' : ''}${d.today ? ' today' : ''}"><i></i><span>${d.label}</span></div>`).join('')}</div>`;
}

function viewToday() {
  const w = weekInfo();
  const rev = reviewDue();
  const wait = waiting();
  const nw = todaysNew();
  const doneToday = S.days.includes(today());
  const whole = S.verses.filter(isWhole).length;
  const todo = !!nw || rev.length > 0;
  const freeBtn = S.verses.length ? '<button class="btn ghost" data-act="free-all">자유 연습</button>' : '';
  const moreBtn = wait.length ? '<button class="btn" data-act="more">새 말씀 하나 더 열기</button>' : '';
  let body;
  if (!S.verses.length) {
    body = `<div class="card"><h2>아직 말씀이 없어요</h2>
      <p class="sub">새기고 싶은 말씀을 먼저 추가해 주세요.</p>
      <button class="btn primary" data-act="add">구절 추가</button></div>`;
  } else if (todo && !doneToday) {
    body = `<div class="card"><h2>오늘의 새김</h2>
      ${nw ? `<p class="plan"><b>새 말씀</b> ${esc(nw.ref)}</p>` : ''}
      ${rev.length ? `<p class="plan"><b>다시 볼 말씀</b> ${Math.min(rev.length, SESSION_MAX)}개</p>` : ''}
      <p class="sub">${nw ? '하루 한 말씀. 오늘 이 말씀을 끝까지 외워 봐요.' : '다시 볼 말씀을 떠올려 봐요.'}</p>
      <button class="btn primary" data-act="start">시작하기</button></div>`;
  } else if (todo) {
    body = `<div class="card"><h2>오늘도 새겼어요</h2>
      <p class="sub">남은 말씀 ${rev.length + (nw ? 1 : 0)}개는 지금 해도, 내일 해도 괜찮아요.</p>
      <div class="stack"><button class="btn" data-act="start">이어서 하기</button>${freeBtn}</div></div>`;
  } else if (doneToday) {
    body = `<div class="card"><h2>오늘 새김을 마쳤어요</h2>
      <p class="sub">내일 또 만나요. 더 하고 싶다면 아래에서 골라 보세요.</p>
      <div class="stack">${moreBtn}${freeBtn}</div></div>`;
  } else {
    const next = S.verses.filter((v) => v.started).map((v) => v.due).sort()[0];
    body = `<div class="card"><h2>오늘은 쉬어 가는 날</h2>
      <p class="sub">${next ? `다음 말씀은 ${esc(prettyDate(next))}에 만나요.` : '새길 말씀을 추가해 보세요.'}</p>
      <div class="stack">${moreBtn}${freeBtn}</div></div>`;
  }
  return `<h1>새김</h1><p class="sub">말씀을 마음판에 새기는 시간</p>
    <div class="card weekcard"><div class="weekhead"><b>이번 주 ${w.count}일</b><span class="small">빠진 날이 있어도 괜찮아요</span></div>${weekHtml(w)}</div>
    ${body}
    <div class="stats">
      <div class="stat"><b>${whole}</b><span>새긴 말씀</span></div>
      <div class="stat"><b>${rev.length}</b><span>오늘 다시 볼 말씀</span></div>
      <div class="stat"><b>${wait.length}</b><span>기다리는 말씀</span></div>
    </div>`;
}

function verseItem(v) {
  let meta;
  if (!v.started) meta = '<span>기다리는 말씀</span><span></span>';
  else meta = `<span>${isWhole(v) ? '새긴 말씀' : '새기는 중'}</span><span>${v.due <= today() ? '오늘 다시 보기' : '다시 보기 ' + esc(prettyDate(v.due))}</span>`;
  return `<button class="vitem" data-act="detail" data-id="${esc(v.id)}">
      <div class="ref">${esc(v.ref)}</div>
      <div class="txt">${esc(v.text)}</div>
      <div class="meta">${meta}</div>
    </button>`;
}

function viewVerses() {
  const groups = [
    ['새기는 중', S.verses.filter((v) => v.started && !isWhole(v))],
    ['새긴 말씀', S.verses.filter(isWhole)],
    ['기다리는 말씀', waiting()],
  ];
  const lists = groups.filter(([, list]) => list.length)
    .map(([title, list]) => `<h3>${title} <span>${list.length}</span></h3>${list.map(verseItem).join('')}`).join('');
  return `<h1>구절</h1><p class="sub">기다리는 말씀은 위에서부터 하루에 하나씩 열려요</p>
    <div style="margin-top:14px"><button class="btn primary" data-act="add">+ 구절 추가</button></div>
    ${lists || '<p class="sub" style="margin-top:20px">아직 추가한 구절이 없어요.</p>'}`;
}

function viewDetail() {
  const v = byId(ui.detail);
  let status;
  if (!v.started) status = '아직 열리지 않은 말씀이에요. 차례가 되면 오늘의 새김에 나와요.';
  else if (!isWhole(v)) status = '새기는 중인 말씀이에요.';
  else status = `새긴 말씀이에요. ${v.due <= today() ? '오늘' : esc(prettyDate(v.due)) + '에'} 가볍게 다시 봐요.`;
  return `<button class="back" data-act="back">‹ 구절</button>
    ${tabletHtml(v)}
    <p class="sub" style="text-align:center">${status}</p>
    <div class="stack" style="margin-top:16px">
      ${isWhole(v) ? `<button class="btn primary" data-act="card-open" data-id="${esc(v.id)}">말씀 카드 만들기</button>` : ''}
      <button class="btn${isWhole(v) ? '' : ' primary'}" data-act="free-one" data-id="${esc(v.id)}">연습하기</button>
      <button class="btn" data-act="edit" data-id="${esc(v.id)}">수정</button>
    </div>`;
}

function viewForm() {
  const v = ui.form.id ? byId(ui.form.id) : null;
  const helpers = v ? '' : `<div class="stack" style="margin-top:14px">
      <button class="btn primary" data-act="pick-start">성경에서 찾기 <span class="tag">개역한글</span></button>
      <button class="btn" data-act="paste">복사한 구절 붙여넣기</button>
    </div>
    <p class="small" style="margin-top:10px">개역개정 등 다른 번역은 평소 쓰는 성경 앱에서 구절을 복사해 붙여 넣으세요. 구절 이름과 본문을 알아서 나눠 드려요.</p>
    <h3>직접 입력</h3>`;
  return `<h1>${v ? '구절 수정' : '구절 추가'}</h1>${helpers}
    <label for="f-ref">성경 구절 (예: 요한복음 3:16)</label>
    <input type="text" id="f-ref" maxlength="60" value="${v ? esc(v.ref) : ''}" autocomplete="off">
    <label for="f-text">말씀 본문</label>
    <textarea id="f-text" maxlength="2000" placeholder="사용하시는 성경의 본문을 그대로 입력하세요">${v ? esc(v.text) : ''}</textarea>
    <div class="row">
      <button class="btn" data-act="cancel-form">취소</button>
      <button class="btn primary" data-act="save-verse">저장</button>
    </div>
    ${v ? `<div style="margin-top:22px"><button class="btn ghost danger" data-act="delete" data-id="${esc(v.id)}">구절 삭제</button></div>` : ''}`;
}

function sessionTop(s, n) {
  const pct = Math.round((s.done / s.total) * 100);
  return `<div class="session-top">
      <span class="sub">${n} / ${s.total}${s.free ? ' · 자유 연습' : ''}</span>
      <button data-act="quit">그만하기</button>
    </div>
    <div class="bar"><i style="width:${pct}%"></i></div>`;
}

function viewReward() {
  const s = ui.session;
  const v = byId(s.reward.id);
  return `${sessionTop(s, s.done)}
    ${tabletHtml(v, true)}
    <div class="center" style="padding-top:14px"><div class="big">말씀이 새겨졌어요</div>
      <p class="sub">새긴 말씀에 담아 두었어요. ${esc(prettyDate(v.due))}에 가볍게 다시 봐요.</p></div>
    <div class="stack">
      <button class="btn" data-act="card-open" data-id="${esc(v.id)}">말씀 카드 만들기</button>
      <button class="btn primary" data-act="next">${s.queue.length ? '다음' : '마치기'}</button>
    </div>`;
}

function viewSession() {
  const s = ui.session;
  if (s.reward) return viewReward();
  if (s.finished) {
    return `<div class="center">
        <div class="big">${s.free ? '연습을 마쳤어요' : '오늘 새김을 마쳤어요'}</div>
        <p class="sub">말씀 ${s.done}개 · 이번 주 ${weekInfo().count}일째</p>
      </div>
      <button class="btn primary" data-act="quit">돌아가기</button>`;
  }
  const v = byId(s.queue[0]);
  const c = s.cur;
  const at = s.steps.indexOf(c.mode);
  const done = stepDone(c, v);
  const last = c.mode === 'type' || at === s.steps.length - 1;
  const typeOpen = allStepsDone(s, v);
  // 연습 중인 말씀의 단계만 탭으로 보여 준다. 아직 열리지 않은 단계는 흐리게.
  const tabs = s.free ? MODES : MODES.filter(([k]) => s.steps.includes(k) || k === 'type');
  const modes = tabs.map(([k, label]) => {
    const i = s.steps.indexOf(k);
    const locked = !s.free && (k === 'type' ? !typeOpen : i > s.reached);
    const did = !s.free && k !== c.mode && s.states[k] && stepDone(s.states[k], v);
    return `<button data-act="mode" data-mode="${k}" class="${c.mode === k ? 'on' : ''}${locked ? ' locked' : ''}${did ? ' did' : ''}">${label}</button>`;
  }).join('');
  const stepLabel = !s.free && at >= 0 && s.steps.length > 1 ? `<span class="stepno">${at + 1} / ${s.steps.length} 단계</span>` : '';
  const redoBtn = `<button class="btn" data-act="redo">${c.mode === 'type' ? '다시 적어 보기' : '다시 하기'}</button>`;
  let gradeBtns;
  if (s.free) {
    gradeBtns = `<div class="row">${done ? redoBtn : ''}<button class="btn primary" data-act="pass">다음</button></div>`;
  } else if (at < 0 && c.mode === 'read') {
    gradeBtns = '<div class="row"><button class="btn primary" data-act="pass">다시 해 볼게요</button></div>';
  } else {
    const label = last ? '외웠어요' : c.mode === 'read' ? '읽었어요' : '다음 단계';
    // 새 말씀은 보기 탭으로 돌아가 볼 수 있고, 복습에서는 '한 번 더 볼게요'로 말씀을 다시 본다.
    const side = done || (c.mode === 'type' && c.result) ? redoBtn
      : !s.steps.includes('read') && c.mode !== 'type' ? '<button class="btn" data-act="fail">한 번 더 볼게요</button>' : '';
    gradeBtns = `<div class="row">${side}<button class="btn primary" id="step-next" data-act="pass" data-gate="1"${done || c.mode === 'type' ? '' : ' disabled'}>${label}</button></div>`;
  }

  let body, foot;
  if (c.mode === 'type') {
    if (c.result) {
      const perfect = c.result.score === 1;
      body = `<div class="verse">${c.result.html}</div>
        <p class="hint">${perfect ? '한 글자도 빠짐없이 새겼어요.' : done ? '거의 다 맞았어요. 밑줄 친 곳만 한 번 더 볼까요?' : '밑줄 친 곳을 다시 떠올려 적어 보세요.'}</p>`;
      foot = gradeBtns;
    } else {
      body = `<textarea id="typed" placeholder="말씀을 기억나는 대로 적어 보세요" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></textarea>
        <p class="hint">${HINTS.type}</p>`;
      foot = `<div class="row"><button class="btn primary" data-act="check">확인</button></div>${s.free ? '' : gradeBtns}`;
    }
  } else if (c.mode === 'read') {
    const f = c.follow;
    body = `<div class="followwrap">
        <div class="verse follow${f.done ? ' done' : ''}" id="follow">${followState(v.text, f).html}</div>
        <textarea id="follow-in" aria-label="말씀 따라 적기" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">${esc(f.typed)}</textarea>
      </div>
      <div class="followfoot">
        <p class="hint" id="follow-hint">${esc(followHint(f))}</p>
        ${SR ? `<button class="mic${rec ? ' on' : ''}" id="mic" data-act="mic" aria-label="소리 내어 읽기"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>` : ''}
      </div>`;
    foot = gradeBtns;
  } else if (c.mode === 'order') {
    body = orderHtml(c.order);
    foot = (done ? '' : '<div class="row"><button class="btn ghost" data-act="order-hint">힌트</button></div>') + gradeBtns;
  } else {
    body = `<div class="verse">${maskedHtml(v, c)}</div>${done ? '' : gameTray(v, c)}<p class="hint">${done ? starLine(c.miss) : HINTS[c.mode]}</p>`;
    foot = (done ? '' : `<div class="row"><button class="btn ghost" data-act="guess-hint">힌트</button>${s.free ? '<button class="btn ghost" data-act="reveal-all">모두 보기</button>' : ''}</div>`) + gradeBtns;
  }

  return `${sessionTop(s, s.done + 1)}
    <div class="modes">${modes}</div>
    <div class="card"><div class="vref">${esc(v.ref)}${stepLabel}</div>${body}</div>
    ${foot}`;
}

function viewShare() {
  const list = S.verses.map((v) => `
    <label class="check"><input type="checkbox" name="sh" value="${esc(v.id)}" checked><span>${esc(v.ref)}</span></label>`).join('');
  return `<h1>나눔</h1><p class="sub">같은 말씀을 함께 새겨 보세요</p>
    <div class="card"><h2>구절 묶음 보내기</h2>
      ${list || '<p class="sub">공유할 구절이 없어요.</p>'}
      ${list ? '<div style="margin-top:12px"><button class="btn primary" data-act="do-share">공유 링크 만들기</button></div>' : ''}
      ${ui.shareUrl ? `<label for="share-url">링크 (길게 눌러 복사)</label><textarea id="share-url" readonly style="min-height:80px;font-size:13px">${esc(ui.shareUrl)}</textarea>` : ''}
      <p class="small" style="margin-top:10px">구절 내용만 링크에 담겨요. 내 기록은 보내지 않아요.</p>
    </div>
    <div class="card"><h2>받은 링크로 가져오기</h2>
      <p class="sub">링크를 눌러 열면 자동으로 가져와요. 안 될 때는 아래에 붙여 넣으세요.</p>
      <input type="text" id="paste-url" placeholder="받은 링크 붙여넣기" autocomplete="off">
      <div style="margin-top:10px"><button class="btn" data-act="do-import-paste">가져오기</button></div>
    </div>
    <div class="card"><h2>휴대폰에 앱처럼 설치하기</h2>
      <p class="sub">카카오톡에서 링크를 열었다면 먼저 오른쪽 아래(또는 위) 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요.</p>
      <h3 style="margin-top:14px">iPhone</h3>
      <ol><li>Safari에서 이 페이지를 엽니다.</li><li>아래쪽 공유 버튼(네모에 화살표)을 누릅니다.</li><li>‘홈 화면에 추가’를 고릅니다.</li></ol>
      <h3>안드로이드 (Chrome)</h3>
      <ol><li>Chrome에서 이 페이지를 엽니다.</li><li>오른쪽 위 점 세 개(⋮) 메뉴를 누릅니다.</li><li>‘홈 화면에 추가’ 또는 ‘앱 설치’를 고릅니다.</li></ol>
      <h3>안드로이드 (삼성 인터넷)</h3>
      <ol><li>삼성 인터넷에서 이 페이지를 엽니다.</li><li>아래쪽 줄 세 개(≡) 메뉴를 누릅니다.</li><li>‘현재 페이지 추가’ → ‘홈 화면’을 고릅니다.</li></ol>
      <p class="small" style="margin-top:12px">설치한 뒤에는 홈 화면의 ‘새김’ 아이콘으로 열어 주세요. 기록은 이 기기에만 저장되고, 브라우저 데이터를 지우면 함께 사라져요.</p>
    </div>
    <p class="small" style="text-align:center">새김 버전 ${APP_VERSION}</p>`;
}

function viewImport() {
  const p = ui.pendingImport;
  const have = new Set(S.verses.map(dupKey));
  const fresh = p.v.filter(([ref, text]) => !have.has(dupKey({ ref, text })));
  const items = p.v.map(([ref, text]) => `<div class="vitem"><div class="ref">${esc(ref)}</div><div class="txt">${esc(text)}</div></div>`).join('');
  return `<h1>구절 가져오기</h1>
    <p class="sub">받은 구절 ${p.v.length}개 중 새 구절 ${fresh.length}개</p>
    ${items}
    <div class="row">
      <button class="btn" data-act="cancel-import">취소</button>
      ${fresh.length ? '<button class="btn primary" data-act="confirm-import">내 구절에 추가</button>' : ''}
    </div>`;
}

function render(keepScroll) {
  const full = !!ui.session || !!ui.pendingImport || !!ui.card;
  if (ui.card && !byId(ui.card.id)) ui.card = null;
  document.body.classList.toggle('in-session', full);
  if (ui.detail && !byId(ui.detail)) ui.detail = null;
  let html;
  if (ui.card) html = viewCard();
  else if (ui.pendingImport) html = viewImport();
  else if (ui.session) html = viewSession();
  else if (ui.tab === 'verses') html = ui.pick ? viewPicker() : ui.form ? viewForm() : ui.detail ? viewDetail() : viewVerses();
  else if (ui.tab === 'share') html = viewShare();
  else html = viewToday();
  $('#view').innerHTML = html;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.tab));
  if (ui.card) drawCards();
  if (rec && !$('#follow')) { const cf = ui.session && ui.session.states && ui.session.states.read; if (cf) cf.follow.want = false; stopMic(); } // 보기 화면을 벗어나면 마이크를 끈다
  if (!keepScroll) window.scrollTo(0, 0);
}

/* ---------- 공유 링크 ---------- */

const dupKey = (v) => v.ref.trim() + '|' + v.text.replace(/\s+/g, '');

function b64u(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(str) {
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function encodePack(pack) {
  const bytes = new TextEncoder().encode(JSON.stringify(pack));
  if ('CompressionStream' in window) {
    try {
      const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return 'z' + b64u(new Uint8Array(await new Response(cs).arrayBuffer()));
    } catch (e) { /* 압축을 못 쓰면 그대로 보냄 */ }
  }
  return 'j' + b64u(bytes);
}

async function decodePack(data) {
  const kind = data[0];
  const bytes = unb64u(data.slice(1));
  let json;
  if (kind === 'z') {
    if (!('DecompressionStream' in window)) throw new Error('unsupported');
    const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    json = await new Response(ds).text();
  } else if (kind === 'j') {
    json = new TextDecoder().decode(bytes);
  } else {
    throw new Error('bad');
  }
  const p = JSON.parse(json);
  if (!p || !Array.isArray(p.v)) throw new Error('bad');
  const v = p.v
    .filter((x) => Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'string' && x[1].trim())
    .slice(0, 200)
    .map((x) => [x[0].slice(0, 60).trim() || '구절', x[1].slice(0, 2000).trim()]);
  if (!v.length) throw new Error('empty');
  return { v };
}

async function openPack(data) {
  try {
    ui.pendingImport = await decodePack(data);
  } catch (e) {
    toast(e.message === 'unsupported' ? '이 브라우저에서는 열 수 없는 링크예요' : '공유 링크를 읽지 못했어요');
  }
  render();
}

function checkHash() {
  const m = location.hash.match(/^#p=(.+)$/);
  if (!m) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file:// 등 */ }
  openPack(m[1]);
}

async function doShare() {
  const ids = [...document.querySelectorAll('input[name=sh]:checked')].map((el) => el.value);
  if (!ids.length) return toast('공유할 구절을 골라 주세요');
  const pack = { v: ids.map(byId).filter(Boolean).map((v) => [v.ref, v.text]) };
  const url = location.origin + location.pathname + '#p=' + (await encodePack(pack));
  if (navigator.share) {
    try {
      await navigator.share({ title: '새김 암송 구절', text: `말씀 ${pack.v.length}개를 함께 새겨요`, url });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  ui.shareUrl = url;
  render(true);
  try {
    await navigator.clipboard.writeText(url);
    toast('링크를 복사했어요');
  } catch (e) {
    toast('아래 링크를 길게 눌러 복사하세요');
  }
}

/* ---------- 동작 ---------- */

const ACTIONS = {
  tab(el) { ui.tab = el.dataset.tab; ui.form = null; ui.detail = null; ui.pick = null; ui.shareUrl = ''; render(); },
  start() {
    const nw = todaysNew();
    const ids = reviewDue().slice(0, SESSION_MAX).map((v) => v.id);
    if (nw) ids.unshift(nw.id);
    startSession(ids, false);
  },
  more() { const w = waiting(); if (w.length) startSession([w[0].id], false); },
  'free-all'() {
    const started = S.verses.filter((v) => v.started);
    startSession(shuffle((started.length ? started : S.verses).map((v) => v.id)).slice(0, SESSION_MAX), true);
  },
  'free-one'(el) { startSession([el.dataset.id], true); },
  quit() { ui.session = null; render(); },
  next() { advance(); },
  mode(el) {
    const s = ui.session;
    const m = el.dataset.mode;
    if (!s.free) {
      const i = s.steps.indexOf(m);
      if (i > s.reached || (m === 'type' && !allStepsDone(s, byId(s.queue[0])))) return toast('앞 단계를 먼저 마쳐 주세요');
      if (i >= 0) s.step = i;
    }
    setMode(m, s.free);
    render();
  },
  redo() { setMode(ui.session.cur.mode, true); render(); },
  guess(el) {
    const s = ui.session, c = s.cur;
    const toks = tokens(byId(s.queue[0]).text);
    const now = activeIdx(c, toks);
    if (now < 0) return;
    const k = Number(el.dataset.k);
    const word = c.mode === 'initial' ? choicesFor(c, toks, now)[k] : toks[k];
    if (word === toks[now]) {
      c.revealed.add(now);
      if (c.mode !== 'initial') c.used.add(k);
      c.wrong = -1; c.hint = false; c.combo++; c.last = now;
    } else {
      c.wrong = k; c.miss++; c.combo = 0; c.last = -1;
      buzz();
    }
    render(true);
  },
  'guess-hint'() { const c = ui.session.cur; if (!c.hint) c.miss++; c.hint = true; c.wrong = -1; c.combo = 0; render(true); },
  'reveal-all'() {
    const s = ui.session;
    tokens(byId(s.queue[0]).text).forEach((_, i) => s.cur.revealed.add(i));
    render(true);
  },
  pick(el) {
    const o = ui.session.cur.order;
    const c = Number(el.dataset.c);
    if (o.chunks[c] === o.chunks[o.placed]) { o.used.add(c); o.placed++; o.wrong = -1; o.hint = false; }
    else { o.wrong = c; o.miss++; }
    render(true);
  },
  'order-hint'() { const o = ui.session.cur.order; if (!o.hint) o.miss++; o.hint = true; o.wrong = -1; render(true); },
  check() {
    const typed = $('#typed').value;
    if (!typed.trim()) return toast('말씀을 적어 주세요');
    const s = ui.session;
    s.cur.result = compare(byId(s.queue[0]).text, typed);
    render();
  },
  mic() { toggleMic(); },
  pass() { nextStep(); },
  fail() { peek(); },
  add() { ui.tab = 'verses'; ui.detail = null; ui.pick = null; ui.form = {}; render(); },
  detail(el) { ui.detail = el.dataset.id; render(); },
  back() { ui.detail = null; render(); },
  edit(el) { ui.form = { id: el.dataset.id }; render(); },
  'cancel-form'() { ui.form = null; render(); },
  'save-verse'() {
    let ref = $('#f-ref').value.trim();
    let text = $('#f-text').value.replace(/\s+/g, ' ').trim();
    if (!ref && text) {
      const p = parseClip(text);
      if (p) { ref = p.ref; text = p.text; }
    }
    if (!ref) return toast('성경 구절을 입력해 주세요');
    if (!text) return toast('말씀 본문을 입력해 주세요');
    const v = ui.form.id ? byId(ui.form.id) : null;
    if (v) { v.ref = ref; v.text = text; }
    else S.verses.push(newVerse(ref, text));
    save();
    ui.form = null;
    render();
    toast('저장했어요');
  },
  delete(el) {
    const v = byId(el.dataset.id);
    if (!v || !confirm(`‘${v.ref}’ 구절을 삭제할까요? 새긴 기록도 함께 지워져요.`)) return;
    S.verses = S.verses.filter((x) => x.id !== v.id);
    save();
    ui.form = null;
    ui.detail = null;
    render();
  },
  'do-share'() { doShare(); },
  'do-import-paste'() {
    const m = $('#paste-url').value.trim().match(/#p=([A-Za-z0-9_-]+)/);
    if (!m) return toast('새김 공유 링크가 아니에요');
    openPack(m[1]);
  },
  'confirm-import'() {
    const have = new Set(S.verses.map(dupKey));
    let n = 0;
    ui.pendingImport.v.forEach(([ref, text]) => {
      const k = dupKey({ ref, text });
      if (have.has(k)) return;
      have.add(k);
      S.verses.push(newVerse(ref, text));
      n++;
    });
    save();
    ui.pendingImport = null;
    ui.tab = 'verses';
    render();
    toast(`구절 ${n}개를 추가했어요`);
  },
  'cancel-import'() { ui.pendingImport = null; render(); },
};

/* ---------- 성경에서 찾기 (개역한글) ---------- */

const MERGED = /^\(\d+절에 포함되어 있음\)$/; // 앞 절에 합쳐 번역된 절
const bibleCache = {};

async function loadBook(b) {
  if (!bibleCache[b]) {
    const res = await fetch(`bible/${String(b).padStart(2, '0')}.json`);
    if (!res.ok) throw new Error('load');
    bibleCache[b] = await res.json();
  }
  return bibleCache[b];
}

function findBook(name) {
  const n = name.replace(/\s+/g, '');
  let i = BOOKS.findIndex((b) => b[1] === n || b[0] === n);
  if (i < 0 && n.length >= 2) i = BOOKS.findIndex((b) => b[0].startsWith(n));
  return i + 1; // 1부터, 없으면 0
}

// '요 3:16', '요한복음 3장 16-18절', '시 23' 같은 입력을 읽는다.
function parseRef(q) {
  const m = q.trim().match(/^([가-힣]+)\s*(\d{1,3})\s*(?:(?:[:：]|장|편)\s*(\d{1,3})?\s*절?\s*(?:[-~–]\s*(\d{1,3})\s*절?)?)?$/);
  if (!m) return null;
  const book = findBook(m[1]);
  if (!book) return null;
  const chap = Number(m[2]);
  if (chap < 1 || chap > BOOKS[book - 1][2]) return null;
  const v1 = m[3] ? Number(m[3]) : 0;
  const v2 = m[4] ? Number(m[4]) : v1;
  return { book, chap, v1, v2: Math.max(v1, v2) };
}

// 성경 앱에서 복사한 글에서 구절 이름과 본문을 나눈다.
function parseClip(raw) {
  const s = String(raw).replace(/https?:\/\/\S+/g, ' ').replace(/[“”"「」『』]/g, ' ').replace(/\s+/g, ' ').trim();
  const names = BOOKS.flatMap((b) => [b[0], b[1]]).sort((x, y) => y.length - x.length).join('|');
  const re = new RegExp(`(^|[\\s(\\[<|-])(${names})\\s*(\\d{1,3})\\s*(?:[:：]|장\\s*)\\s*(\\d{1,3})\\s*절?(?:\\s*[-~–]\\s*(\\d{1,3})\\s*절?)?`);
  const m = s.match(re);
  if (!m) return null;
  const book = findBook(m[2]);
  if (!book) return null;
  const ref = `${BOOKS[book - 1][0]} ${Number(m[3])}:${Number(m[4])}${m[5] && Number(m[5]) > Number(m[4]) ? '-' + Number(m[5]) : ''}`;
  const text = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length))
    .replace(/개역개정|개역한글|새번역|쉬운성경|공동번역|현대인의\s*성경|우리말성경|\b(?:KRV|NKRV|RNKSV|KLB|NIV|ESV|KJV)\b/g, ' ')
    .replace(/[()\[\]<>|]/g, ' ')
    .replace(/(^|\s)\d{1,3}(?=\s|$)/g, ' ') // 절 번호
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—.,:]+|[\s\-–—:]+$/g, '')
    .trim();
  return text ? { ref, text } : null;
}

function pickRanges(p) {
  const nums = [...p.sel].sort((x, y) => x - y);
  const ranges = [];
  nums.forEach((n) => {
    const last = ranges[ranges.length - 1];
    if (last && n === last[1] + 1) last[1] = n;
    else ranges.push([n, n]);
  });
  return ranges;
}

async function openChapter(book, chap, v1, v2) {
  const p = ui.pick;
  p.loading = true; p.results = null; p.error = '';
  render();
  try {
    const data = await loadBook(book);
    if (ui.pick !== p) return;
    p.book = book; p.chap = chap; p.verses = data[chap - 1]; p.sel = new Set();
    for (let v = v1 || 0; v && v <= Math.min(v2 || v1, p.verses.length); v++) {
      if (!MERGED.test(p.verses[v - 1])) p.sel.add(v);
    }
  } catch (e) {
    p.error = '말씀을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';
  }
  p.loading = false;
  render();
  const first = document.querySelector('.vrow.sel');
  if (first) first.scrollIntoView({ block: 'center' });
}

async function searchBible(q) {
  const p = ui.pick;
  p.q = q;
  const ref = parseRef(q);
  if (ref) return openChapter(ref.book, ref.chap, ref.v1, ref.v2);
  const key = q.replace(/\s+/g, '');
  if (key.length < 2) return toast('두 글자 이상 입력해 주세요');
  p.loading = true; p.error = '';
  render();
  try {
    const all = await Promise.all(BOOKS.map((_, i) => loadBook(i + 1)));
    if (ui.pick !== p) return;
    const hits = [];
    let count = 0;
    all.forEach((book, bi) => book.forEach((chapter, ci) => chapter.forEach((text, vi) => {
      if (MERGED.test(text)) return;
      if (text.includes(q) || text.replace(/\s+/g, '').includes(key)) {
        count++;
        if (hits.length < 60) hits.push({ b: bi + 1, c: ci + 1, v: vi + 1, text });
      }
    })));
    p.results = { q, count, hits };
  } catch (e) {
    p.error = '말씀을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';
  }
  p.loading = false;
  render();
}

function viewPicker() {
  const p = ui.pick;
  const backLabel = p.results ? '목록으로' : p.chap ? BOOKS[p.book - 1][0] : p.book ? '성경 목록' : '구절 추가';
  let body;
  if (p.loading) {
    body = '<p class="sub" style="margin-top:24px;text-align:center">말씀을 불러오는 중이에요…</p>';
  } else if (p.error) {
    body = `<p class="sub" style="margin-top:24px;text-align:center">${esc(p.error)}</p>`;
  } else if (p.results) {
    const r = p.results;
    body = `<p class="sub" style="margin-top:14px">‘${esc(r.q)}’가 들어간 말씀 ${r.count}개${r.count > r.hits.length ? ` · 처음 ${r.hits.length}개만 보여요` : ''}</p>` +
      r.hits.map((h) => `<button class="vitem" data-act="pick-open" data-b="${h.b}" data-c="${h.c}" data-v="${h.v}">
        <div class="ref">${esc(BOOKS[h.b - 1][0])} ${h.c}:${h.v}</div><div class="txt">${esc(h.text)}</div></button>`).join('');
  } else if (!p.book) {
    const grid = (from, to) => BOOKS.slice(from, to).map((b, i) =>
      `<button class="bk" data-act="pick-book" data-b="${from + i + 1}">${esc(b[0])}</button>`).join('');
    body = `<h3>구약</h3><div class="bks">${grid(0, 39)}</div><h3>신약</h3><div class="bks">${grid(39, 66)}</div>`;
  } else if (!p.chap) {
    const b = BOOKS[p.book - 1];
    let nums = '';
    for (let c = 1; c <= b[2]; c++) nums += `<button class="num" data-act="pick-chap" data-c="${c}">${c}</button>`;
    body = `<h3>${esc(b[0])} · ${b[0] === '시편' ? '편' : '장'}을 고르세요</h3><div class="nums">${nums}</div>`;
  } else {
    const b = BOOKS[p.book - 1];
    const rows = p.verses.map((t, i) => (MERGED.test(t)
      ? `<div class="vrow merged"><b>${i + 1}</b><span>${esc(t)}</span></div>`
      : `<button class="vrow${p.sel.has(i + 1) ? ' sel' : ''}" data-act="pick-toggle" data-v="${i + 1}"><b>${i + 1}</b><span>${esc(t)}</span></button>`)).join('');
    const ranges = pickRanges(p);
    const label = ranges.map(([x, y]) => (x === y ? `${x}절` : `${x}-${y}절`)).join(', ');
    body = `<h3>${esc(b[0])} ${p.chap}${b[0] === '시편' ? '편' : '장'} · 새길 절을 누르세요</h3>
      <div class="vrows">${rows}</div>
      ${p.sel.size ? `<div class="pickbar"><span>${esc(label)}</span><button class="btn primary" data-act="pick-add">추가</button></div>` : ''}`;
  }
  return `<button class="back" data-act="pick-back">‹ ${esc(backLabel)}</button>
    <h1>성경에서 찾기</h1><p class="sub">성경전서 개역한글판 (대한성서공회)</p>
    <div class="searchrow">
      <input type="text" id="pick-q" value="${esc(p.q || '')}" placeholder="요 3:16 또는 찾을 낱말" autocomplete="off" enterkeyhint="search">
      <button class="btn" data-act="pick-search">찾기</button>
    </div>
    ${body}`;
}

Object.assign(ACTIONS, {
  'pick-start'() { ui.pick = { book: 0, chap: 0, verses: [], sel: new Set(), q: '', results: null, loading: false, error: '' }; render(); },
  'pick-back'() {
    const p = ui.pick;
    if (p.error) p.error = '';
    else if (p.results) p.results = null;
    else if (p.chap) { p.chap = 0; p.sel = new Set(); }
    else if (p.book) p.book = 0;
    else ui.pick = null;
    render();
  },
  'pick-book'(el) {
    const b = Number(el.dataset.b);
    if (BOOKS[b - 1][2] === 1) return openChapter(b, 1);
    ui.pick.book = b; ui.pick.chap = 0;
    render();
  },
  'pick-chap'(el) { openChapter(ui.pick.book, Number(el.dataset.c)); },
  'pick-open'(el) { const d = el.dataset; openChapter(Number(d.b), Number(d.c), Number(d.v), Number(d.v)); },
  'pick-toggle'(el) {
    const v = Number(el.dataset.v);
    const sel = ui.pick.sel;
    if (sel.has(v)) sel.delete(v); else sel.add(v);
    render(true);
  },
  'pick-search'() {
    const q = $('#pick-q').value.trim();
    if (!q) return toast('구절(요 3:16)이나 낱말을 입력해 주세요');
    searchBible(q);
  },
  'pick-add'() {
    const p = ui.pick;
    const name = BOOKS[p.book - 1][0];
    const have = new Set(S.verses.map(dupKey));
    let n = 0;
    pickRanges(p).forEach(([x, y]) => {
      const ref = `${name} ${p.chap}:${x}${y > x ? '-' + y : ''}`;
      const text = p.verses.slice(x - 1, y).filter((t) => !MERGED.test(t)).join(' ');
      const k = dupKey({ ref, text });
      if (have.has(k)) return;
      have.add(k);
      S.verses.push(newVerse(ref, text));
      n++;
    });
    save();
    ui.pick = null; ui.form = null;
    render();
    toast(n ? `말씀 ${n}개를 추가했어요` : '이미 있는 말씀이에요');
  },
  async paste() {
    let raw = '';
    try { raw = await navigator.clipboard.readText(); } catch (e) { /* 권한 없음 */ }
    if (!raw.trim()) return toast('본문 칸을 길게 눌러 붙여 넣은 뒤 저장해 주세요');
    const p = parseClip(raw);
    if (!$('#f-text')) return;
    if (p) { $('#f-ref').value = p.ref; $('#f-text').value = p.text; toast('구절 이름과 본문을 나눠 넣었어요'); }
    else { $('#f-text').value = raw.replace(/\s+/g, ' ').trim(); toast('구절 이름을 찾지 못했어요. 직접 적어 주세요'); }
  },
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing && e.target && e.target.id === 'pick-q') {
    e.preventDefault();
    ACTIONS['pick-search']();
  }
});

/* ---------- 말씀 카드: 같은 사진을 다섯 가지 느낌으로 ---------- */

const CARD_W = 1080, CARD_H = 1920;
const CARD_SERIF = '"AppleMyungjo", "Nanum Myeongjo", "Noto Serif KR", "Noto Serif CJK KR", "Batang", serif';
const CARD_SANS = '-apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const CARD_STYLES = [['여백', drawPlain], ['한 켠', drawCorner], ['안개', drawMist], ['밤', drawDusk], ['한 장', drawFrame]];
const PAPER = '#f3f1ea', INK = '#23211d', GREY = '#8c887f';
const PHOTO_KEY = 'saegim.photo'; // 내가 고른 카드 사진(이 기기에만 저장)

/* 카드 사진: 내가 고른 사진이 있으면 그것, 없으면 기본 사진 */
let cardImg = null, cardImgSrc = '', cardImgFailed = '', memPhoto = '';
// 기본 사진 묶음: 말씀마다 이 가운데 하나가 무작위로 정해진다.
const PHOTOS = Array.from({ length: 12 }, (_, i) => `photos/p${String(i + 1).padStart(2, '0')}.webp`);
function customPhoto() {
  if (memPhoto) return memPhoto;
  try { return localStorage.getItem(PHOTO_KEY) || ''; } catch (e) { return ''; }
}
function versePhoto(v) {
  if (!v) return PHOTOS[0];
  if (!(v.photo >= 0 && v.photo < PHOTOS.length)) { v.photo = Math.floor(Math.random() * PHOTOS.length); save(); }
  return PHOTOS[v.photo];
}
function photoSrc() {
  return customPhoto() || versePhoto(ui.card && byId(ui.card.id));
}
function loadCardPhoto() {
  const src = photoSrc();
  if (cardImg && cardImgSrc === src) return Promise.resolve(cardImg);
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => { cardImg = im; cardImgSrc = src; cardImgFailed = ''; resolve(im); };
    im.onerror = () => { cardImgFailed = src; resolve(null); };
    im.src = src;
  });
}

function wrapLines(ctx, text, maxW) {
  const lines = [];
  let line = '';
  text.trim().split(/\s+/).forEach((w) => {
    const t = line ? line + ' ' + w : w;
    if (!line || ctx.measureText(t).width <= maxW) line = t;
    else { lines.push(line); line = w; }
  });
  if (line) lines.push(line);
  return lines;
}

// 말씀을 상자 안에 들어가는 가장 큰 글씨로 놓는다. o: {max, align, valign, lh}
function drawVerse(ctx, text, box, color, o = {}) {
  const lhk = o.lh || 1.8;
  let size = o.max || 72, lines = [];
  for (; size >= 22; size -= 2) {
    ctx.font = `600 ${size}px ${CARD_SERIF}`;
    lines = wrapLines(ctx, text, box.w);
    if (lines.length * size * lhk <= box.h) break;
  }
  const lh = size * lhk;
  const top = o.valign === 'top' ? box.y : box.y + (box.h - lines.length * lh) / 2;
  const left = o.align === 'left';
  ctx.textAlign = left ? 'left' : 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  lines.forEach((l, i) => ctx.fillText(l, left ? box.x : box.x + box.w / 2, top + lh * (i + 0.5)));
  return { top, bottom: top + lines.length * lh, size };
}

function txt(ctx, text, x, y, size, color, o = {}) {
  ctx.font = `${o.weight || 400} ${size}px ${o.serif ? CARD_SERIF : CARD_SANS}`;
  ctx.fillStyle = color;
  ctx.textAlign = o.align || 'center';
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${o.spacing || 0}px`;
  ctx.fillText(text, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

// 사진을 상자에 꽉 차게(넘치는 부분은 잘라서) 그린다.
function cover(ctx, img, x, y, w, h) {
  if (!img) { ctx.fillStyle = '#1b1d24'; ctx.fillRect(x, y, w, h); return; }
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

function vgrad(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([p, c]) => g.addColorStop(p, c));
  return g;
}

function cardDate(v) {
  const [y, m, d] = (v.started || today()).split('-').map(Number);
  return `${y}. ${m}. ${d}`;
}
const BRAND = '새김';

// 여백: 사진 없이 종이 위에 말씀만
function drawPlain(ctx, v) {
  ctx.save();
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, CARD_W, CARD_H);
  const r = drawVerse(ctx, v.text, { x: 130, y: 520, w: 820, h: 760 }, INK);
  ctx.fillStyle = GREY; ctx.fillRect(510, r.bottom + 34, 60, 2);
  txt(ctx, v.ref, 540, r.bottom + 92, 38, GREY);
  txt(ctx, cardDate(v), 540, 1716, 30, '#aaa69c', { spacing: 2 });
  txt(ctx, BRAND, 540, 1790, 30, '#b9b5ab', { serif: true, spacing: 16 });
  ctx.restore();
}

// 한 켠: 왼쪽 위에 말씀, 오른쪽 아래에 사진
function drawCorner(ctx, v, img) {
  ctx.save();
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, CARD_W, CARD_H);
  txt(ctx, cardDate(v), 110, 150, 32, INK, { align: 'left', spacing: 2 });
  const r = drawVerse(ctx, v.text, { x: 110, y: 240, w: 860, h: 560 }, INK, { align: 'left', valign: 'top', max: 64 });
  txt(ctx, v.ref, 110, r.bottom + 56, 38, GREY, { align: 'left' });
  cover(ctx, img, 500, 990, 470, 760);
  txt(ctx, BRAND, 110, 1716, 30, '#b9b5ab', { serif: true, align: 'left', spacing: 16 });
  ctx.restore();
}

// 안개: 위쪽은 안개처럼 밝고, 아래로 갈수록 사진이 드러난다
function drawMist(ctx, v, img) {
  ctx.save();
  ctx.fillStyle = '#e9e7e1'; ctx.fillRect(0, 0, CARD_W, CARD_H);
  cover(ctx, img, 0, 640, CARD_W, CARD_H - 640);
  ctx.fillStyle = vgrad(ctx, 638, 1180, [[0, 'rgba(233, 231, 225, 1)'], [0.12, 'rgba(233, 231, 225, .96)'], [0.45, 'rgba(228, 226, 220, .6)'], [1, 'rgba(226, 224, 218, 0)']]);
  ctx.fillRect(0, 638, CARD_W, 542);
  ctx.fillStyle = vgrad(ctx, 1560, CARD_H, [[0, 'rgba(0, 0, 0, 0)'], [1, 'rgba(0, 0, 0, .45)']]);
  ctx.fillRect(0, 1560, CARD_W, CARD_H - 1560);
  txt(ctx, cardDate(v), 540, 150, 32, INK, { spacing: 2 });
  const r = drawVerse(ctx, v.text, { x: 130, y: 220, w: 820, h: 440 }, INK, { max: 60 });
  txt(ctx, v.ref, 540, r.bottom + 50, 36, '#6f6b63');
  txt(ctx, BRAND, 540, 1800, 30, 'rgba(255, 255, 255, .75)', { serif: true, spacing: 16 });
  ctx.restore();
}

// 밤: 위에는 사진, 아래 어둠 속에 흰 말씀
function drawDusk(ctx, v, img) {
  ctx.save();
  ctx.fillStyle = '#07080c'; ctx.fillRect(0, 0, CARD_W, CARD_H);
  cover(ctx, img, 0, 0, CARD_W, 1180);
  ctx.fillStyle = 'rgba(4, 5, 9, .22)'; ctx.fillRect(0, 0, CARD_W, 1180);
  ctx.fillStyle = vgrad(ctx, 760, 1182, [[0, 'rgba(7, 8, 12, 0)'], [1, 'rgba(7, 8, 12, 1)']]);
  ctx.fillRect(0, 760, CARD_W, 424);
  txt(ctx, cardDate(v), 540, 150, 32, 'rgba(255, 255, 255, .85)', { spacing: 2 });
  const r = drawVerse(ctx, v.text, { x: 130, y: 1170, w: 820, h: 440 }, '#f6f2e8', { max: 60 });
  txt(ctx, v.ref, 540, r.bottom + 50, 36, 'rgba(246, 242, 232, .62)');
  txt(ctx, BRAND, 540, 1800, 30, 'rgba(246, 242, 232, .45)', { serif: true, spacing: 16 });
  ctx.restore();
}

// 한 장: 살짝 기울어진 즉석사진 한 장
function drawFrame(ctx, v, img) {
  ctx.save();
  ctx.fillStyle = '#f1f0ea'; ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.save();
  ctx.translate(540, 870);
  ctx.rotate(-2.2 * Math.PI / 180);
  ctx.shadowColor = 'rgba(40, 36, 28, .22)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 22;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-440, -540, 880, 1080);
  ctx.shadowColor = 'transparent';
  cover(ctx, img, -400, -500, 800, 760);
  const r = drawVerse(ctx, v.text, { x: -390, y: 286, w: 780, h: 168 }, INK, { max: 40, lh: 1.6 });
  txt(ctx, v.ref, 0, Math.min(r.bottom + 26, 506), 26, GREY);
  ctx.restore();
  txt(ctx, cardDate(v), 540, 1716, 30, '#aaa69c', { spacing: 2 });
  txt(ctx, BRAND, 540, 1790, 30, '#b9b5ab', { serif: true, spacing: 16 });
  ctx.restore();
}

function drawCards() {
  const v = ui.card && byId(ui.card.id);
  if (!v) return;
  const src = photoSrc();
  if (cardImgSrc !== src && cardImgFailed !== src) {
    loadCardPhoto().then(() => { if (ui.card) drawCards(); }); // 사진이 준비되면 다시 그린다
  }
  const img = cardImgSrc === src ? cardImg : null;
  const big = $('#card-big');
  if (big) CARD_STYLES[ui.card.style][1](big.getContext('2d'), v, img);
  document.querySelectorAll('canvas[data-thumb]').forEach((cv) => {
    const ctx = cv.getContext('2d');
    ctx.setTransform(cv.width / CARD_W, 0, 0, cv.height / CARD_H, 0, 0);
    CARD_STYLES[Number(cv.dataset.thumb)][1](ctx, v, img);
  });
}

function viewCard() {
  const v = byId(ui.card.id);
  const custom = !!customPhoto();
  const thumbs = CARD_STYLES.map(([name], i) => `<button class="thumb${ui.card.style === i ? ' on' : ''}" data-act="card-pick" data-i="${i}">
      <canvas width="162" height="288" data-thumb="${i}"></canvas><span>${name}</span></button>`).join('');
  return `<button class="back" data-act="card-close">‹ 돌아가기</button>
    <h1>말씀 카드</h1><p class="sub">${esc(v.ref)} · 말씀마다 다른 사진, 다섯 가지 느낌</p>
    <canvas id="card-big" class="cardbig tall" width="${CARD_W}" height="${CARD_H}" aria-label="${esc(v.ref)} 말씀 카드"></canvas>
    <div class="thumbs five">${thumbs}</div>
    <div class="stack">
      <button class="btn primary" data-act="card-save">저장하기</button>
      <div class="row" style="margin-top:0">
        ${custom ? '<button class="btn ghost" data-act="card-photo-reset">기본 사진으로</button>' : '<button class="btn" data-act="card-shuffle">다른 사진</button>'}
        <button class="btn" data-act="card-photo">내 사진 고르기</button>
      </div>
    </div>
    <input type="file" id="card-file" accept="image/*" hidden>
    <p class="small" style="text-align:center;margin-top:10px">휴대폰에서는 공유 창이 열려요. ‘이미지 저장’을 누르면 사진첩에 담겨요. 고른 사진은 이 기기에만 저장돼요.</p>`;
}

// 고른 사진을 적당한 크기로 줄여 이 기기에 저장해 둔다.
function useCardPhoto(file) {
  const url = URL.createObjectURL(file);
  const im = new Image();
  im.onload = () => {
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.round(im.naturalWidth * k);
    cv.height = Math.round(im.naturalHeight * k);
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url);
    const data = cv.toDataURL('image/jpeg', 0.86);
    memPhoto = '';
    try { localStorage.setItem(PHOTO_KEY, data); }
    catch (e) { memPhoto = data; toast('사진이 커서 이번에만 쓸 수 있어요'); }
    render(true);
  };
  im.onerror = () => { URL.revokeObjectURL(url); toast('사진을 열지 못했어요'); };
  im.src = url;
}

async function saveCard() {
  const v = byId(ui.card.id);
  const cv = $('#card-big');
  const blob = await new Promise((resolve) => cv.toBlob(resolve, 'image/png'));
  if (!blob) return toast('카드를 만들지 못했어요');
  const name = `새김-${v.ref.replace(/[^0-9A-Za-z가-힣]+/g, '-')}.png`;
  // 휴대폰: 공유 창(이미지 저장·카톡 등). PC: 파일로 내려받기.
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare) {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  toast('카드를 저장했어요');
}

Object.assign(ACTIONS, {
  'card-open'(el) { ui.card = { id: el.dataset.id, style: 0 }; render(); },
  'card-pick'(el) { ui.card.style = Number(el.dataset.i); render(true); },
  'card-close'() { ui.card = null; render(); },
  'card-save'() { saveCard(); },
  'card-shuffle'() {
    const v = byId(ui.card.id);
    if (!v) return;
    const cur = v.photo;
    do { v.photo = Math.floor(Math.random() * PHOTOS.length); } while (v.photo === cur);
    save();
    render(true);
  },
  'card-photo'() { const f = $('#card-file'); if (f) f.click(); },
  'card-photo-reset'() {
    memPhoto = '';
    try { localStorage.removeItem(PHOTO_KEY); } catch (e) { /* 무시 */ }
    render(true);
  },
});

document.addEventListener('change', (e) => {
  if (e.target && e.target.id === 'card-file' && e.target.files && e.target.files[0]) useCardPhoto(e.target.files[0]);
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) fn(el);
});

document.addEventListener('input', (e) => {
  if (e.target && e.target.id === 'follow-in') { blockFollow(e.target); updateFollow(); }
});

window.addEventListener('hashchange', checkHash);

render();
checkHash();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // 새 버전이 준비되면 화면을 한 번 새로 고친다(암송 중에는 방해하지 않는다).
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded || ui.session) return;
    reloaded = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      reg.update().catch(() => {});
      // 앱을 다시 화면에 띄울 때마다 새 버전이 있는지 확인한다.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    })
    .catch(() => {});
}
