'use strict';
// The owner's back door: a tiny HTTP API the owner dashboard (on the same Docker network) uses to act on players —
// ban, kick, money, and harmless pranks. Off unless OWNER_KEY is set; every call must carry that key. The public proxy
// never forwards /__owner (Caddy answers it with 404), so this is reachable only from the dashboard's container.
// Shared by Leo's games (same file in each repo); each game supplies its own actions and how to apply them.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PRANKS = [
  { id: 'message', label: '📣 Send a message', args: [{ name: 'text', label: 'Message to show them', type: 'text' }] },
  { id: 'flip', label: '🙃 Flip their screen (30 s)' },
  { id: 'drunk', label: '🥴 Make them wobbly (30 s)' },
  { id: 'ducks', label: '🦆 Duck migration' },
  { id: 'tiny', label: '🔍 Shrink their screen (20 s)' },
  { id: 'crash', label: '💀 Fake crash screen' },
  { id: 'clown', label: '🤡 Clown follows their cursor (40 s)' },
  { id: 'shake', label: '🌋 Earthquake' },
  { id: 'confetti', label: '🎉 Confetti for nothing' },
];
const PRANK_IDS = new Set(PRANKS.map(p => p.id));

module.exports = function ownerApi({ dataDir, actions, act, kick, isOnline, deliver, online, log }) {
  const KEY = process.env.OWNER_KEY || '';
  const file = path.join(dataDir, 'owner.json');
  let st = { bans: {}, queue: {} };
  try { st = Object.assign(st, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch (e) { }
  const save = () => { try { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(file + '.tmp', JSON.stringify(st)); fs.renameSync(file + '.tmp', file); } catch (e) { (log || console.log)('owner save failed', e.message); } };
  const keyOk = req => { const k = Buffer.from(String(req.headers['x-owner-key'] || '')), want = Buffer.from(KEY); return KEY.length >= 16 && k.length === want.length && crypto.timingSafeEqual(k, want); };
  const LIST = () => [
    ...actions,
    { id: 'kick', label: '👢 Kick (disconnect them)', group: 'Moderation' },
    { id: 'ban', label: '⛔ Ban', group: 'Moderation', confirm: 'Ban this player? They will be refused every time they connect.' },
    { id: 'unban', label: '✅ Unban', group: 'Moderation' },
    ...PRANKS.map(p => Object.assign({ group: 'Pranks' }, p)),
  ];
  // a prank (or any client-side action) for someone who is offline waits until they next connect
  function queue(uid, item) { (st.queue[uid] = st.queue[uid] || []).push(Object.assign({ at: Date.now() }, item)); st.queue[uid] = st.queue[uid].slice(-10); save(); }
  const api = {
    enabled: !!KEY,
    isBanned: uid => !!(uid && st.bans[uid]),
    banReason: 'You have been banned from this server by the owner.',
    // call right after a player is welcomed: anything that was waiting for them
    flush(uid) { const q = st.queue[uid]; if (!q || !q.length) return; delete st.queue[uid]; save(); setTimeout(() => { for (const it of q) deliver(uid, it); }, 3000); },
    handle(req, res) {
      if (!/^\/(crimson-ronin\/)?__owner(\/|$)/.test(req.url || '')) return false;
      const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
      if (!KEY || !keyOk(req)) { out(404, { ok: false }); return true; }
      const sub = req.url.replace(/^\/(crimson-ronin\/)?__owner/, '');
      // who is playing right now (names only), for the player tracker on the Duck Games front page
      if (req.method === 'GET' && sub.startsWith('/online')) { let list = []; try { list = (online ? online() : []).filter(p => p && !api.isBanned(p.uid)).map(p => ({ uid: String(p.uid), name: String(p.name || '').slice(0, 40) })); } catch (e) { } out(200, { ok: true, players: list }); return true; }
      if (req.method === 'GET' && sub.startsWith('/actions')) { out(200, { ok: true, actions: LIST(), bans: Object.keys(st.bans), queued: Object.fromEntries(Object.entries(st.queue).map(([k, v]) => [k, v.length])) }); return true; }
      if (req.method !== 'POST' || !sub.startsWith('/act')) { out(404, { ok: false }); return true; }
      let body = '';
      req.on('data', c => { body += c; if (body.length > 16384) req.destroy(); });
      req.on('end', () => {
        let m; try { m = JSON.parse(body); } catch (e) { return out(400, { ok: false, msg: 'bad json' }); }
        const uid = String(m.uid || '').slice(0, 120), id = String(m.action || ''), args = m.args && typeof m.args === 'object' ? m.args : {};
        if (!uid || !LIST().some(a => a.id === id)) return out(400, { ok: false, msg: 'unknown player or action' });
        try {
          (log || console.log)(`owner: ${id} -> ${uid}`);
          if (id === 'ban') { st.bans[uid] = { at: Date.now() }; save(); kick(uid, api.banReason); return out(200, { ok: true, msg: 'Banned.' }); }
          if (id === 'unban') { delete st.bans[uid]; save(); return out(200, { ok: true, msg: 'Unbanned.' }); }
          if (id === 'kick') { const was = kick(uid, 'The owner kicked you from the server.'); return out(200, { ok: true, msg: was ? 'Kicked.' : 'They are not online.' }); }
          if (PRANK_IDS.has(id)) {
            const item = { kind: 'fx', action: id, args: { text: args.text ? String(args.text).slice(0, 280) : undefined } };
            if (isOnline(uid)) { deliver(uid, item); return out(200, { ok: true, msg: 'Sent.' }); }
            queue(uid, item); return out(200, { ok: true, msg: 'They are offline: it will hit them when they next play.' });
          }
          Promise.resolve(act(uid, id, args, { queue: item => queue(uid, item) })).then(r => out(200, Object.assign({ ok: true }, r || {})), e => out(500, { ok: false, msg: e.message }));
        } catch (e) { out(500, { ok: false, msg: e.message }); }
      });
      return true;
    },
  };
  return api;
};
