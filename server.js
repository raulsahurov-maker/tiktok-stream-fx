// TikTok Stream FX — сервер для многих стримеров.
// У каждого стримера своя «комната» по нику TikTok: /u/<ник>/ — панель, /u/<ник>/overlay.html и /u/<ник>/battle.html — оверлеи.
// Панель защищена секретным ключом, оверлеи открываются без ключа (только показывают).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(DIR, 'public');
const DATA = process.env.DATA_DIR || path.join(DIR, 'data');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || (process.env.RENDER || process.env.PORT ? '0.0.0.0' : '127.0.0.1');
const MAX_ROOMS = Number(process.env.MAX_ROOMS) || 300;
const IDLE_MS = 10 * 60 * 1000; // через 10 минут без зрителей-оверлеев и панели отключаемся от TikTok
try { fs.mkdirSync(DATA, { recursive: true }); } catch {}

// ---------- общие файлы: настройки по умолчанию и логика батла ----------
const ctx = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync(path.join(PUB, 'defaults.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(PUB, 'battle-core.js'), 'utf8'), ctx);
const DEFAULTS = JSON.parse(JSON.stringify(ctx.window.FX_DEFAULTS));
const fixCities = (b) => {
  // подарки, которых нет в TikTok (были в прошлых версиях), меняем на настоящие
  if (Array.isArray(b.cities)) b.cities = b.cities.map((c) => {
    const def = DEFAULTS.battle.cities.find((d) => d.id === c.id);
    return def && DEFAULTS.oldCityGifts?.[c.id] === c.gift ? { ...c, gift: def.gift } : c;
  });
  return b;
};
const withDefaults = (c = {}) => ({ ...DEFAULTS, ...c, oldCityGifts: undefined, boss: { ...DEFAULTS.boss, ...(c.boss || {}) }, battle: fixCities({ ...DEFAULTS.battle, ...(c.battle || {}) }) });
const clone = (o) => JSON.parse(JSON.stringify(o));

const cleanId = (s) => String(s || '').trim().replace(/^@/, '').toLowerCase();
const validId = (s) => /^[a-z0-9._]{2,30}$/.test(s);
const hash = (k) => crypto.createHash('sha256').update(String(k)).digest('hex');

// ---------- комнаты ----------
const rooms = new Map();

function roomFile(id) { return path.join(DATA, id + '.json'); }
function loadRoom(id) {
  try { return JSON.parse(fs.readFileSync(roomFile(id), 'utf8')); } catch { return null; }
}

function getRoom(id, create) {
  let r = rooms.get(id);
  if (r) return r;
  const saved = loadRoom(id);
  if (!saved && !create) return null;
  if (!saved && rooms.size >= MAX_ROOMS) return null;
  r = {
    id,
    keyHash: saved?.keyHash || null,
    config: withDefaults(saved?.config || clone(DEFAULTS)),
    status: { state: 'offline', username: id, error: '', viewers: 0, gifts: [] },
    clients: new Set(),
    conn: null, wanted: false, retryTimer: null, lastActive: Date.now(), saveT: null
  };
  const savedBattle = saved?.battle ? { wins: saved.battle.wins || {}, round: saved.battle.round || 0, imgs: saved.battle.imgs || {}, teams: saved.battle.teams || {}, stopped: !!saved.battle.stopped } : null;
  r.battle = ctx.window.BattleCore(() => r.config.battle, (kind, data, state) => {
    send(r, { t: 'battle', kind, data, state, now: Date.now() });
    persist(r);
  }, savedBattle);
  rooms.set(id, r);
  return r;
}

function persist(r) {
  clearTimeout(r.saveT);
  r.saveT = setTimeout(() => {
    const st = r.battle.state();
    const data = { keyHash: r.keyHash, config: r.config, battle: { wins: st.wins, round: st.round, imgs: st.imgs, teams: st.teams, stopped: st.stopped } };
    fs.writeFile(roomFile(r.id), JSON.stringify(data), () => {});
  }, 1000);
}

function send(r, obj) {
  const s = JSON.stringify(obj);
  r.clients.forEach((c) => c.readyState === 1 && c.send(s));
}
const setStatus = (r, patch) => { Object.assign(r.status, patch); send(r, { t: 'status', status: r.status }); };

function onEvent(r, ev) {
  r.lastActive = Date.now();
  send(r, { t: 'event', ev });
  if (ev.type === 'gift') r.battle.gift(ev, Date.now());
  else if (ev.type === 'like') r.battle.like(ev.likes);
  else if (ev.type === 'chat') r.battle.chat(ev);
}

setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) {
    r.battle.tick(now);
    // никто не смотрит — отключаемся от TikTok и выгружаем комнату из памяти
    if (r.clients.size === 0 && now - r.lastActive > IDLE_MS) {
      disconnectTikTok(r, true);
      clearTimeout(r.saveT); persistNow(r);
      rooms.delete(r.id);
    }
  }
}, 250);
function persistNow(r) {
  const st = r.battle.state();
  try { fs.writeFileSync(roomFile(r.id), JSON.stringify({ keyHash: r.keyHash, config: r.config, battle: { wins: st.wins, round: st.round, imgs: st.imgs, teams: st.teams, stopped: st.stopped } })); } catch {}
}

// ---------- TikTok LIVE ----------
// Список подарков TikTok (номер → название, цена, картинка). Без него подарок приходит только с номером.
// Берём напрямую у TikTok (бесплатно), кэш общий для всех комнат, обновляется раз в 6 часов.
const GIFTS = new Map();
const giftRooms = new Map(); // roomId|'' → время загрузки
const giftLoads = new Map(); // roomId|'' → промис
function loadGifts(roomId, force) {
  const k = roomId ? String(roomId) : '';
  const at = giftRooms.get(k) || 0;
  if (!force && at && Date.now() - at < 6 * 3600 * 1000) return Promise.resolve();
  if (force && Date.now() - at < 60 * 1000) return Promise.resolve(); // не чаще раза в минуту
  if (giftLoads.has(k)) return giftLoads.get(k);
  const pr = (async () => {
    const url = `https://webcast.tiktok.com/webcast/gift/list/?aid=1988&app_language=en&app_name=tiktok_web&device_platform=web_pc${k ? '&room_id=' + k : ''}`;
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' }, signal: AbortSignal.timeout(15000) });
    const j = await r.json();
    const d = j?.data || {};
    // подарки комнаты лежат и в общем списке, и в страницах/вкладках панели подарков
    const list = [...(d.gifts || []), ...((d.pages || []).flatMap((pg) => pg.gifts || []))];
    for (const g of list) if (g?.id != null) GIFTS.set(String(g.id), { name: String(g.name || '').trim(), coins: g.diamond_count || 0, type: g.type, img: g.image?.url_list?.[0] || g.icon?.url_list?.[0] || '' });
    giftRooms.set(k, Date.now());
    console.log(`  Подарки${k ? ' комнаты ' + k : ''}: ${list.length}, всего известно ${GIFTS.size}`);
  })().catch((e) => console.warn('Список подарков не загрузился:', e.message)).finally(() => giftLoads.delete(k));
  giftLoads.set(k, pr);
  return pr;
}
// Превращает сырое событие подарка в { gift, giftId, coins, img, streaking }
function normGift(d) {
  const det = d.giftDetails || {}, ext = d.extendedGiftInfo || {};
  const info = GIFTS.get(String(d.giftId)) || {};
  const type = det.giftType ?? ext.type ?? info.type;
  return {
    gift: det.giftName || ext.name || info.name || `Gift ${d.giftId}`,
    giftId: d.giftId,
    coins: det.diamondCount || ext.diamond_count || info.coins || 0,
    img: det.giftImage?.giftPictureUrl || ext.image?.url_list?.[0] || info.img || '',
    known: !!(det.giftName || ext.name || info.name),
    typeKnown: type != null,
    streaking: type === 1 && !d.repeatEnd // серия ещё идёт — ждём её конца
  };
}
const who = (d) => {
  const u = d?.user || {};
  const pic = u.profilePicture || {};
  return { user: u.uniqueId || '', nick: u.nickname || u.uniqueId || 'Аноним', avatar: (pic.urls || pic.url || [])[0] || '' };
};

function disconnectTikTok(r, manual) {
  if (manual) r.wanted = false;
  clearTimeout(r.retryTimer);
  if (r.conn) { try { r.conn.removeAllListeners?.(); r.conn.disconnect(); } catch {} r.conn = null; }
  if (manual) setStatus(r, { state: 'offline', error: '' });
}
function scheduleRetry(r) {
  clearTimeout(r.retryTimer);
  if (r.wanted) r.retryTimer = setTimeout(() => connectTikTok(r), 20000);
}

async function connectTikTok(r) {
  disconnectTikTok(r, false);
  r.wanted = true;
  setStatus(r, { state: 'connecting', error: '' });
  // enableExtendedGiftInfo НЕ включаем: у бесплатного сервиса подписи это платная функция, и подключение падает.
  // Название, цена и картинка подарка и так приходят в giftDetails каждого подарка.
  const c = new TikTokLiveConnection(r.id, { enableExtendedGiftInfo: process.env.EXTENDED_GIFTS === '1', signApiKey: process.env.EULER_API_KEY || undefined });
  r.conn = c;
  const emit = (ev) => onEvent(r, ev);

  const pending = new Map();
  const sendGift = (d) => {
    const g = normGift(d);
    if (!r.status.gifts.includes(g.gift)) setStatus(r, { gifts: [g.gift, ...r.status.gifts].slice(0, 40) });
    emit({ type: 'gift', ...who(d), gift: g.gift, giftId: g.giftId, count: d.repeatCount || 1, coins: g.coins, img: g.img });
  };
  c.on(WebcastEvent.GIFT, async (d) => {
    let g = normGift(d);
    if (!g.known) { await loadGifts(c.roomId, true); g = normGift(d); } // незнакомый подарок — подгружаем список этой комнаты
    if (g.streaking) return;
    if (g.typeKnown) return sendGift(d);
    // тип подарка неизвестен: ждём конца серии, чтобы не посчитать её дважды
    const k = `${d.user?.uniqueId}|${d.giftId}|${d.groupId || ''}`;
    const prev = pending.get(k); if (prev) clearTimeout(prev);
    if (d.repeatEnd) { pending.delete(k); return sendGift(d); }
    pending.set(k, setTimeout(() => { pending.delete(k); sendGift(d); }, 2500));
  });
  c.on(WebcastEvent.LIKE, (d) => emit({ type: 'like', ...who(d), likes: d.likeCount || 1, total: d.totalLikeCount || 0 }));
  c.on(WebcastEvent.FOLLOW, (d) => emit({ type: 'follow', ...who(d) }));
  c.on(WebcastEvent.SHARE, (d) => emit({ type: 'share', ...who(d) }));
  c.on(WebcastEvent.CHAT, (d) => emit({ type: 'chat', ...who(d), text: d.comment || '' }));
  c.on(WebcastEvent.ROOM_USER, (d) => { if (d.viewerCount != null) setStatus(r, { viewers: d.viewerCount }); });
  c.on(WebcastEvent.STREAM_END, () => { setStatus(r, { state: 'offline', error: 'Стрим завершён' }); scheduleRetry(r); });
  c.on(ControlEvent.DISCONNECTED, () => {
    if (r.conn !== c) return;
    setStatus(r, { state: 'offline', error: 'Соединение потеряно, переподключаюсь…' });
    scheduleRetry(r);
  });

  try {
    loadGifts(); // общий список подарков — параллельно с подключением
    await c.connect();
    if (r.conn !== c) return;
    await loadGifts(c.roomId); // подарки именно этой комнаты (региона стримера)
    setStatus(r, { state: 'live', error: '' });
    console.log(`✔ @${r.id} подключён`);
  } catch (e) {
    if (r.conn !== c) return;
    const offline = e?.name === 'UserOfflineError' || /offline|not live|isn't online|not online/i.test(e?.message || '');
    const limit = /rate.?limit|429|DEVICE_BLOCKED/i.test(e?.message || '');
    const paid = /Business plan|requires a .* plan|pricing/i.test(e?.message || '');
    const msg = paid ? 'Сервис подключения требует платный тариф для этой функции. Сообщи владельцу сайта.' : offline ? 'Стрим сейчас не идёт. Как только начнёшь эфир — подключусь сам.'
      : limit ? 'TikTok временно не пустил подключение. Пробую снова через 20 секунд — обычно со 2–3 раза получается.'
      : `Не удалось подключиться: ${e?.message || e}`;
    console.warn(`✖ @${r.id}: ${e?.name || 'Error'}: ${e?.message || e}`);
    setStatus(r, { state: 'offline', error: msg });
    scheduleRetry(r);
  }
}

// ---------- диагностика: /diag?u=ник — по шагам проверяет подключение к TikTok ----------
let diagBusy = false;
async function diag(u, ext) {
  const steps = [];
  const step = async (name, fn) => {
    const t0 = Date.now();
    try { const v = await fn(); steps.push({ step: name, ok: true, ms: Date.now() - t0, value: typeof v === 'object' ? JSON.stringify(v).slice(0, 300) : v }); return v; }
    catch (e) { steps.push({ step: name, ok: false, ms: Date.now() - t0, error: `${e?.name || 'Error'}: ${e?.message || e}`.slice(0, 600), cause: String(e?.exception?.message || e?.cause?.message || '').slice(0, 300) }); return undefined; }
  };
  const c = new TikTokLiveConnection(u, { enableExtendedGiftInfo: !!ext, signApiKey: process.env.EULER_API_KEY || undefined });
  await step('giftCache', async () => { await loadGifts(); return GIFTS.size; });
  await step('fetchIsLive', () => c.fetchIsLive());
  await step('fetchRoomId', () => c.fetchRoomId());
  const st = await step('connect', () => Promise.race([c.connect(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout 25s')), 25000))]));
  if (st) {
    let got = 0, gift = null;
    c.on(WebcastEvent.CHAT, () => got++); c.on(WebcastEvent.LIKE, () => got++); c.on(WebcastEvent.ROOM_USER, () => got++);
    c.on(WebcastEvent.GIFT, (d) => { got++; if (!gift) { const det = d.giftDetails || {}; gift = { norm: normGift(d), id: d.giftId, name: det.giftName, coins: det.diamondCount, type: det.giftType, repeatEnd: d.repeatEnd, count: d.repeatCount, keys: Object.keys(d).filter(k => d[k] != null && d[k] !== '' && d[k] !== 0).join(','), detKeys: Object.keys(det).filter(k => det[k]).join(','), raw: JSON.stringify(d, (k, v) => typeof v === 'bigint' ? String(v) : v).slice(0, 2500) }; } });
    await new Promise((res) => setTimeout(res, 15000));
    steps.push({ step: 'events in 15s', ok: got > 0, value: got, gift });
  }
  try { c.disconnect(); } catch {}
  // прямой запрос списка подарков у TikTok, без платного сервиса
  const rid = c.roomId || steps.find((x) => x.step === 'fetchRoomId')?.value;
  if (rid) await step('giftListDirect', async () => {
    const r = await fetch(`https://webcast.tiktok.com/webcast/gift/list/?aid=1988&app_language=en&app_name=tiktok_web&device_platform=web_pc&room_id=${rid}`, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' } });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
    const g = j?.data?.gifts || [];
    return { status: r.status, len: t.length, gifts: g.length, sample: g.slice(0, 5).map((x) => [x.id, x.name, x.diamond_count]) };
  });
  const room = rooms.get(u);
  return { user: u, ext: !!ext, room: room ? { state: room.status.state, error: room.status.error, clients: room.clients.size, owner: !!room.keyHash } : null, apiKey: !!process.env.EULER_API_KEY, node: process.version, steps };
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
function serveFile(res, file, extraHeaders = {}) {
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Не найдено'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...extraHeaders });
    res.end(buf);
  });
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  if (p === '/ping') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (p === '/' || p === '/index.html') return serveFile(res, path.join(PUB, 'start.html'));
  if (p === '/gifts.json') {
    return loadGifts().then(() => {
      const list = [...GIFTS.entries()].map(([id, g]) => ({ id, name: g.name, coins: g.coins, img: g.img })).sort((a, b) => a.coins - b.coins || a.name.localeCompare(b.name));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'max-age=600' }); res.end(JSON.stringify(list));
    });
  }
  if (p === '/diag') {
    const u = cleanId(url.searchParams.get('u'));
    if (!validId(u)) { res.writeHead(400); return res.end('u=ник'); }
    if (diagBusy) { res.writeHead(429); return res.end('busy'); }
    diagBusy = true;
    return diag(u, url.searchParams.get('ext') === '1').then((d) => { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(d, null, 2)); })
      .catch((e) => { res.writeHead(500); res.end(String(e)); }).finally(() => { diagBusy = false; });
  }
    if (p === '/robots.txt') return serveFile(res, path.join(PUB, 'robots.txt'));
  const m = p.match(/^\/u\/([^/]+)(\/.*)?$/);
  if (m) {
    const id = cleanId(m[1]);
    if (!validId(id)) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Неверный ник'); }
    if (!m[2]) { res.writeHead(302, { Location: `/u/${id}/` }); return res.end(); }
    let f = m[2] === '/' ? '/index.html' : m[2];
    const file = path.normalize(path.join(PUB, f));
    if (!file.startsWith(PUB) || f === '/start.html') { res.writeHead(403); return res.end(); }
    // оверлеи и панель не должны попадать в поиск
    return serveFile(res, file, { 'X-Robots-Tag': 'noindex' });
  }
  // общие файлы (скрипты) для стартовой страницы
  const file = path.normalize(path.join(PUB, p));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  serveFile(res, file);
});

// ---------- WebSocket ----------
const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
server.on('upgrade', (req, socket, head) => {
  const pathname = new URL(req.url, 'http://x').pathname;
  if (process.env.WS_DEBUG) console.log('upgrade', pathname, req.headers.upgrade, req.headers['sec-websocket-version']);
  if (pathname !== '/ws') { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});
wss.on('connection', (ws, req) => {
  const q = new URL(req.url, 'http://x').searchParams;
  const id = cleanId(q.get('room'));
  if (!validId(id)) return ws.close(1008, 'bad room');
  const role = q.get('role') === 'panel' ? 'panel' : 'overlay';
  const r = getRoom(id, true); // оверлей тоже создаёт комнату: после перезапуска сервера OBS подключится сам
  if (!r) { ws.send(JSON.stringify({ t: 'noroom' })); return ws.close(); }
  ws.isOwner = false;
  r.clients.add(ws); r.lastActive = Date.now();
  ws.send(JSON.stringify({ t: 'config', config: r.config }));
  ws.send(JSON.stringify({ t: 'status', status: r.status }));
  ws.send(JSON.stringify({ t: 'battle', kind: 'state', data: {}, state: r.battle.state(), now: Date.now() }));
  ws.on('close', () => { r.clients.delete(ws); r.lastActive = Date.now(); });
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    r.lastActive = Date.now();
    if (m.t === 'hello') {
      const k = String(m.key || '');
      if (k.length < 16) return ws.send(JSON.stringify({ t: 'denied' }));
      if (!r.keyHash) { r.keyHash = hash(k); persist(r); }
      if (hash(k) !== r.keyHash) return ws.send(JSON.stringify({ t: 'denied' }));
      ws.isOwner = true;
      // сервер мог перезапуститься и забыть настройки — берём их из браузера стримера
      if (m.restore && m.config && Array.isArray(m.config.rules) && !loadRoom(r.id)?.config) {
        r.config = withDefaults(m.config); persist(r); send(r, { t: 'config', config: r.config });
      }
      return ws.send(JSON.stringify({ t: 'welcome' }));
    }
    if (!ws.isOwner) return; // всё остальное — только владельцу
    if (m.t === 'connect') connectTikTok(r);
    else if (m.t === 'disconnect') disconnectTikTok(r, true);
    else if (m.t === 'saveConfig' && m.config && Array.isArray(m.config.rules)) {
      r.config = withDefaults(m.config); persist(r); send(r, { t: 'config', config: r.config });
    }
    else if (m.t === 'test' && m.ev && typeof m.ev.type === 'string') onEvent(r, { ...m.ev, test: true });
    else if (m.t === 'reset') send(r, { t: 'reset', what: m.what });
    else if (m.t === 'battleCmd') {
      const now = Date.now(), b = r.battle;
      ({ start: () => b.start(now), finish: () => b.finish(now), stop: () => b.stop(), resetWins: () => b.resetWins(''), resetRound: () => b.resetRound() })[m.cmd]?.();
    }
  });
});

// пинг, чтобы обрывы соединений замечались
setInterval(() => wss.clients.forEach((ws) => { if (ws.readyState === 1) ws.ping(); }), 30000);

// ---------- не даём бесплатному Render уснуть ----------
// Render усыпляет сервис без входящих запросов ~15 минут. Сервер сам заходит на свой внешний адрес каждые 10 минут.
const SELF_URL = process.env.KEEPALIVE_URL || process.env.RENDER_EXTERNAL_URL;
if (SELF_URL && process.env.KEEPALIVE !== 'off') {
  const ping = () => fetch(SELF_URL.replace(/\/$/, '') + '/ping').catch((e) => console.warn('keepalive:', e.message));
  setInterval(ping, 10 * 60 * 1000);
  setTimeout(ping, 30 * 1000);
  console.log('  Не засыпаю: пингую', SELF_URL);
}

loadGifts();
server.listen(PORT, HOST, () => {
  console.log(`\n  TikTok Stream FX запущен: http://localhost:${PORT}\n`);
});
