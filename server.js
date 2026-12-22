// Virtual lamp lighting: live server. No dependencies: node server.js
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const KEY = process.env.HOST_KEY || crypto.randomBytes(4).toString('hex');
const PAGE = fs.readFileSync(path.join(__dirname, 'index.html'));
const MAX_GUESTS = 2000;

// the guests seated on stage, first seat nearest the lamp; the host changes names and characters
let CAST = [{name: 'Chief Guest', look: 'chief'}, {name: 'Marie Curie', look: 'curie'}, {name: 'C. V. Raman', look: 'raman'}, {name: 'Kalpana Chawla', look: 'chawla'}], castSet = false;
let S = fresh();
function fresh() {
  return {v: Date.now(), title: 'Next Gen Learning Ecosystems', sub: '25 – 26 February 2027', n: 5, together: true,
    lit: [], call: null, all: null, cdEnd: 0, hostHeld: false, ended: false,
    music: {kind: null, on: false, at: 0, duck: false, songId: null}};
}
const guests = new Map();   // id -> {name, x, y, held, conns, seen}
const clients = new Set();  // {res, host, g}
let host = {x: null, y: null};
let song = null; // {id, type, buf}
let posDirty = false, cdTimer = null, lastCheer = 0;

const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n);
const num = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null; };
const lastW = () => S.together && S.n > 1 ? S.n - 1 : -1;
const nextFree = () => { for (let i = 0; i < S.n; i++) if (!S.lit[i] && i !== lastW()) return i; return -1; };
const holders = () => [...guests.values()].filter(g => g.held).length + (S.hostHeld ? 1 : 0);
const rid = () => crypto.randomBytes(5).toString('hex');

// Host PIN checks, with a lockout after repeated wrong tries from one address.
const fails = new Map(); // ip -> {n, until}
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
function checkKey(req, key) {
  if (!key) return false;
  const ip = ipOf(req), f = fails.get(ip), now = Date.now();
  if (f && f.until > now) return 'locked';
  const a = Buffer.from(String(key)), b = Buffer.from(KEY);
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (ok) { fails.delete(ip); return true; }
  const n = (f && f.until <= now && f.n >= 5 ? 0 : (f ? f.n : 0)) + 1;
  fails.set(ip, {n, until: n >= 5 ? now + 10 * 60 * 1000 : 0});
  return false;
}
setInterval(() => { const now = Date.now(); for (const [ip, f] of fails) if (f.until && f.until < now) fails.delete(ip); }, 60000);

function pub() {
  return {v: S.v, title: S.title, sub: S.sub, n: S.n, together: S.together, lit: S.lit, call: S.call, all: S.all, ended: S.ended, cast: CAST, castSet,
    cdLeft: S.cdEnd ? Math.max(0, S.cdEnd - Date.now()) : 0, hostHeld: S.hostHeld, holders: holders(),
    online: [...guests.values()].filter(g => g.conns > 0).length, music: S.music, now: Date.now()};
}
const roster = () => [...guests].map(([id, g]) => ({id, name: g.name, on: g.conns > 0}));
function send(c, ev, d) { try { c.res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); } catch (e) {} }
function bcast() {
  S.v = Date.now();
  const p = pub(), r = roster();
  for (const c of clients) { send(c, 'state', p); if (c.host) send(c, 'roster', r); }
  posDirty = true;
}
function positions() {
  const c = [], h = [];
  if (S.call) {
    const src = S.call.gid === 'host' ? host : guests.get(S.call.gid);
    if (src && src.x != null) c.push({id: S.call.gid, x: src.x, y: src.y, name: S.call.name});
  }
  if (S.all) {
    for (const [id, g] of guests) {
      if (g.held) h.push(id);
      else if (g.conns > 0 && g.x != null && c.length < 150) c.push({id, x: g.x, y: g.y});
    }
    if (S.hostHeld) h.push('host'); else if (host.x != null) c.push({id: 'host', x: host.x, y: host.y});
  }
  return {c, h};
}
setInterval(() => { if (!posDirty) return; posDirty = false; const p = positions(); for (const c of clients) send(c, 'pos', p); }, 100);
setInterval(() => { for (const c of clients) { try { c.res.write(': ping\n\n'); } catch (e) {} } }, 20000);
setInterval(() => { const t = Date.now() - 30 * 60 * 1000; for (const [id, g] of guests) if (g.conns <= 0 && g.seen < t) guests.delete(id); }, 60000);

function lightWick(i, name) {
  if (i == null || i < 0 || i >= S.n || S.lit[i] || i === lastW()) i = nextFree();
  if (i === -1) return;
  S.lit[i] = {name: clean(name, 60) || 'Guest', seat: S.call ? S.call.seat : -1};
  S.call = null; host.x = host.y = null; for (const g of guests.values()) g.x = g.y = null; bcast();
}
function endAll() { S.all = null; S.cdEnd = 0; S.hostHeld = false; for (const g of guests.values()) g.held = false; clearTimeout(cdTimer); }

function act(b, isHost) {
  const t = b.t, g = typeof b.g === 'string' && /^[a-z0-9]{6,24}$/.test(b.g) ? b.g : null;
  const me = g && guests.get(g);
  // guest actions
  if (t === 'name' && me) { me.name = clean(b.name, 60); bcast(); return {ok: true}; }
  if (t === 'pos' && me) {
    const x = num(b.x, 0, 600), y = num(b.y, 0, 660);
    if (x != null && y != null && !me.held && ((S.call && S.call.gid === g) || S.all)) { me.x = x; me.y = y; posDirty = true; }
    return {ok: true};
  }
  if (t === 'light' && me) {
    if (!S.call || S.call.gid !== g) return {ok: false, error: 'not your turn'};
    lightWick(num(b.wick, 0, 8), S.call.name); return {ok: true};
  }
  if (t === 'hold' && me) {
    if (!S.all || S.cdEnd) return {ok: false, error: 'not open'};
    me.held = true; bcast(); return {ok: true};
  }
  if (t === 'cheer' && (me || isHost)) {
    const now = Date.now(), who = me || host;
    if (now - (who.cheer || 0) < 1200 || now - lastCheer < 60) return {ok: false, error: 'slow down'};
    who.cheer = lastCheer = now;
    const d = {name: isHost ? 'Host' : (me.name || 'Guest')};
    for (const c of clients) send(c, 'cheer', d);
    return {ok: true};
  }
  if (!isHost) return {ok: false, error: 'host only'};
  // host actions
  switch (t) {
    case 'cfg': {
      if (b.title != null) S.title = clean(b.title, 80);
      if (b.sub != null) S.sub = clean(b.sub, 100);
      if (b.n != null) { S.n = num(Math.round(b.n), 1, 9) || 5; S.lit = S.lit.slice(0, S.n); if (S.call && S.call.wick >= S.n) S.call = null; }
      if (b.together != null) { S.together = !!b.together; endAll(); }
      if (S.all && S.all.wick !== lastW()) endAll();
      break;
    }
    case 'cast': {
      if (!Array.isArray(b.cast)) break;
      CAST = CAST.map((c, i) => { const n = b.cast[i]; return n && typeof n === 'object' ? {name: clean(n.name, 60), look: /^[a-z]{1,12}$/.test(n.look) ? n.look : c.look} : c; });
      castSet = true; break;
    }
    case 'call': {
      const w = nextFree(); if (w === -1 || S.all || S.ended) break;
      const seat = [0, 1, 2, 3].includes(b.seat) ? b.seat : -1;
      if (seat !== -1 && S.lit.some(L => L && L.seat === seat)) return {ok: false, error: 'already lit'};
      const tgt = b.gid === 'host' ? {name: b.name} : guests.get(b.gid);
      if (!tgt) break;
      if (seat !== -1) { S.call = {id: rid(), gid: b.gid, name: CAST[seat].name || 'Guest', wick: w, seat}; break; }
      S.call = {id: rid(), gid: b.gid === 'host' ? 'host' : b.gid, name: clean(b.gid === 'host' ? b.name : tgt.name, 60) || 'Guest', wick: w, seat: -1};
      break;
    }
    case 'cancel': S.call = null; break;
    case 'hostpos': {
      const x = num(b.x, 0, 600), y = num(b.y, 0, 660);
      if (x != null && y != null) { host.x = x; host.y = y; posDirty = true; }
      return {ok: true};
    }
    case 'hostlight': {
      if (S.all) break;
      if (S.call && S.call.gid !== 'host') break;
      lightWick(num(b.wick, 0, 8), S.call ? S.call.name : (clean(b.name, 60) || 'Host'));
      return {ok: true};
    }
    case 'openall': if (!S.ended && lastW() !== -1 && !S.lit[lastW()]) { S.call = null; endAll(); for (const g of guests.values()) g.x = g.y = null; host.x = host.y = null; S.all = {id: rid(), wick: lastW()}; } break;
    case 'hosthold': if (S.all && !S.cdEnd) S.hostHeld = true; break;
    case 'cancelall': endAll(); break;
    case 'go': {
      if (!S.all || S.cdEnd) break;
      S.cdEnd = Date.now() + 3500;
      cdTimer = setTimeout(() => {
        if (!S.all) return;
        const n = holders(), w = S.all.wick; endAll();
        S.lit[w] = {name: `Everyone · ${Math.max(1, n)}`}; bcast();
      }, 3500);
      break;
    }
    case 'reset': endAll(); S.lit = []; S.call = null; S.ended = false; break;
    case 'end': endAll(); S.call = null; S.ended = true; S.music.on = false; break;
    case 'reopen': S.ended = false; break;
    case 'music': {
      const m = S.music;
      if (b.kind === 'song' || b.kind === 'drone') {
        if (b.kind === 'song' && !song) break;
        const turnOn = !!b.on;
        if (turnOn && (!m.on || m.kind !== b.kind)) m.at = Date.now();
        m.kind = b.kind; m.on = turnOn;
      }
      if (b.duck != null) m.duck = !!b.duck;
      break;
    }
    default: return {ok: false, error: 'unknown'};
  }
  bcast(); return {ok: true};
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'GET' && (u.pathname === '/' || u.pathname === '/host')) {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}); return res.end(PAGE);
  }
  if (req.method === 'GET' && u.pathname === '/events') {
    const isHost = checkKey(req, u.searchParams.get('key')) === true;
    let g = u.searchParams.get('g');
    if (!g || !/^[a-z0-9]{6,24}$/.test(g)) g = null;
    if (g && !isHost) {
      if (!guests.has(g)) { if (guests.size >= MAX_GUESTS) { res.writeHead(503); return res.end('full'); } guests.set(g, {name: '', x: null, y: null, held: false, conns: 0, seen: Date.now()}); }
      const gg = guests.get(g); gg.conns++; gg.seen = Date.now();
    }
    res.writeHead(200, {'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no'});
    const c = {res, host: isHost, g: isHost ? null : g};
    clients.add(c);
    send(c, 'hello', {host: isHost});
    send(c, 'state', pub()); if (isHost) send(c, 'roster', roster());
    send(c, 'pos', positions());
    if (c.g) bcast();
    req.on('close', () => { clients.delete(c); const gg = c.g && guests.get(c.g); if (gg) { gg.conns--; gg.seen = Date.now(); if (gg.conns <= 0) { gg.x = gg.y = null; } bcast(); } });
    return;
  }
  if (req.method === 'POST' && u.pathname === '/verify') {
    let body = '';
    req.on('data', d => { body += d; if (body.length > 1024) req.destroy(); });
    req.on('end', () => {
      let b = {}; try { b = JSON.parse(body); } catch (e) {}
      const r = checkKey(req, b && b.key);
      res.writeHead(200, {'Content-Type': 'application/json'}); res.end(JSON.stringify({ok: r === true, locked: r === 'locked'}));
    });
    return;
  }
  if (req.method === 'POST' && u.pathname === '/act') {
    let body = '';
    req.on('data', d => { body += d; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      let b; try { b = JSON.parse(body); } catch (e) { res.writeHead(400); return res.end('{}'); }
      const out = act(b || {}, !!(b && b.key) && checkKey(req, b.key) === true);
      res.writeHead(out.ok ? 200 : 403, {'Content-Type': 'application/json'}); res.end(JSON.stringify(out));
    });
    return;
  }
  if (req.method === 'POST' && u.pathname === '/song') {
    if (checkKey(req, req.headers['x-key']) !== true) { res.writeHead(403); return res.end('{}'); }
    const chunks = []; let size = 0, tooBig = false;
    req.on('data', d => { size += d.length; if (size > 25 * 1024 * 1024) { tooBig = true; req.destroy(); } else chunks.push(d); });
    req.on('end', () => {
      if (tooBig) return;
      const type = String(req.headers['content-type'] || 'audio/mpeg');
      if (!/^audio\//.test(type)) { res.writeHead(400); return res.end('{"ok":false}'); }
      song = {id: rid(), type, buf: Buffer.concat(chunks)};
      S.music.songId = song.id; if (S.music.kind === 'song') S.music.on = false;
      bcast();
      res.writeHead(200, {'Content-Type': 'application/json'}); res.end(JSON.stringify({ok: true, id: song.id}));
    });
    req.on('close', () => { if (tooBig) { try { res.writeHead(413); res.end('{"ok":false,"error":"too big"}'); } catch (e) {} } });
    return;
  }
  const lm = /^\/logos\/([a-z]+)\.png$/.exec(u.pathname);
  if (req.method === 'GET' && lm) {
    fs.readFile(path.join(__dirname, 'logos', lm[1] + '.png'), (err, buf) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, {'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400'}); res.end(buf);
    });
    return;
  }
  if (req.method === 'GET' && u.pathname === '/song') {
    if (!song) { res.writeHead(404); return res.end(); }
    const total = song.buf.length, m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    const head = {'Content-Type': song.type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400'};
    if (m) {
      let a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : total - 1;
      if (!m[1] && m[2]) { a = Math.max(0, total - +m[2]); b = total - 1; }
      if (a >= total || a > b) { res.writeHead(416, {'Content-Range': `bytes */${total}`}); return res.end(); }
      b = Math.min(b, total - 1);
      res.writeHead(206, Object.assign(head, {'Content-Range': `bytes ${a}-${b}/${total}`, 'Content-Length': b - a + 1}));
      return res.end(song.buf.subarray(a, b + 1));
    }
    res.writeHead(200, Object.assign(head, {'Content-Length': total})); return res.end(song.buf);
  }
  res.writeHead(404); res.end('Not found');
});
server.listen(PORT, () => {
  console.log(`Lamp lighting running on port ${PORT}`);
  console.log(`Guests open:  /`);
  console.log(process.env.HOST_KEY ? 'Host PIN: set from HOST_KEY' : `Host PIN (random, set HOST_KEY to choose your own): ${KEY}`);
});
