// Owner pranks: harmless, short-lived screen effects the server owner can send to a player from the owner dashboard.
// Shared by Leo's games (same file in each repo). No game state is touched here: each game applies its own money / jail
// actions and calls OwnerFX.run() for the rest. Every effect cleans itself up.
(function () {
  'use strict';
  if (window.OwnerFX) return;
  const css = `
  @keyframes ofx-wobble{0%{transform:rotate(0) skew(0)}25%{transform:rotate(1.6deg) skew(2deg)}50%{transform:rotate(-1.2deg) skew(-2deg) scale(1.02)}75%{transform:rotate(1deg) skew(1deg)}100%{transform:rotate(0) skew(0)}}
  @keyframes ofx-float{from{transform:translateY(0) rotate(0)}to{transform:translateY(-120vh) rotate(360deg)}}
  @keyframes ofx-pop{0%{transform:translate(-50%,-50%) scale(.2);opacity:0}15%{transform:translate(-50%,-50%) scale(1.08);opacity:1}85%{opacity:1}100%{transform:translate(-50%,-50%) scale(1);opacity:0}}
  @keyframes ofx-shake{0%,100%{transform:translate(0,0)}20%{transform:translate(-9px,5px)}40%{transform:translate(8px,-6px)}60%{transform:translate(-6px,-4px)}80%{transform:translate(7px,6px)}}
  .ofx-layer{position:fixed;inset:0;pointer-events:none;z-index:2147483646;overflow:hidden}
  .ofx-banner{position:fixed;left:50%;top:42%;transform:translate(-50%,-50%);z-index:2147483647;pointer-events:none;background:#120c06ee;color:#ffe2a8;border:3px solid #e0a44a;border-radius:14px;padding:22px 30px;max-width:80vw;text-align:center;font:700 24px/1.3 Georgia,serif;box-shadow:0 10px 50px #000a;animation:ofx-pop var(--d,6s) ease forwards}
  .ofx-banner small{display:block;font:600 12px system-ui;letter-spacing:.2em;color:#e0a44a;margin-bottom:8px;text-transform:uppercase}`;
  const st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);
  const root = () => document.documentElement;
  const layer = () => { const d = document.createElement('div'); d.className = 'ofx-layer'; document.body.appendChild(d); return d; };
  const later = (ms, fn) => setTimeout(fn, ms);
  function banner(text, title, secs) { const b = document.createElement('div'); b.className = 'ofx-banner'; b.style.setProperty('--d', (secs || 6) + 's'); b.innerHTML = `<small>${esc(title || 'A message from the owner')}</small>`; b.appendChild(document.createTextNode(text)); document.body.appendChild(b); later((secs || 6) * 1000, () => b.remove()); }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function styleFor(ms, prop, val) { const el = root(), old = el.style[prop]; el.style[prop] = val; later(ms, () => { el.style[prop] = old; }); }
  function floaters(chars, n, secs) {
    const L = layer();
    for (let i = 0; i < n; i++) { const s = document.createElement('div'); s.textContent = chars[i % chars.length]; const dur = 4 + Math.random() * 5; s.style.cssText = `position:absolute;left:${Math.random() * 100}vw;top:${100 + Math.random() * 30}vh;font-size:${28 + Math.random() * 46}px;animation:ofx-float ${dur}s linear ${Math.random() * secs * 0.7}s forwards`; L.appendChild(s); }
    later(secs * 1000 + 9000, () => L.remove());
  }
  const FX = {
    message: a => banner(String(a.text || '').slice(0, 280) || '…', 'A message from the owner', 8),
    flip: () => { banner('Whoops. Gravity has been reversed for 30 seconds.', 'The owner', 4); styleFor(30000, 'transform', 'rotate(180deg)'); },
    drunk: () => { banner('You feel a little… wobbly.', 'The owner', 4); styleFor(30000, 'animation', 'ofx-wobble 1.6s ease-in-out infinite'); styleFor(30000, 'filter', 'blur(1.2px) hue-rotate(40deg) saturate(1.6)'); },
    ducks: () => { banner('🦆 DUCK MIGRATION 🦆', 'The owner', 3); floaters(['🦆', '🐤', '🦆'], 70, 14); },
    tiny: () => { banner('Honey, I shrunk your screen.', 'The owner', 3); styleFor(20000, 'transform', 'scale(.4)'); styleFor(20000, 'transformOrigin', '0 0'); },
    crash: () => {
      const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#0a3fa8;color:#fff;font:18px/1.6 monospace;padding:12vh 10vw';
      d.innerHTML = ':(<br><br>Your game ran into a problem and needs to restart.<br>We\'re just collecting some error info.<br><br>0% complete<br><br><small>Stop code: SKILL_ISSUE</small>'; document.body.appendChild(d);
      let p = 0; const t = setInterval(() => { p = Math.min(100, p + 7 + Math.random() * 15 | 0); d.innerHTML = d.innerHTML.replace(/\d+% complete/, p + '% complete'); }, 300);
      later(4200, () => { clearInterval(t); d.innerHTML = '<div style="font:700 42px system-ui;text-align:center;margin-top:20vh">jk 😜<br><small style="font-size:16px;opacity:.8">— the owner</small></div>'; later(1600, () => d.remove()); });
    },
    clown: () => {
      banner('A clown is following you now. 🤡', 'The owner', 3);
      const c = document.createElement('div'); c.textContent = '🤡'; c.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;font-size:42px;left:50vw;top:50vh;transition:left .5s ease-out,top .5s ease-out'; document.body.appendChild(c);
      const mv = e => { c.style.left = e.clientX + 18 + 'px'; c.style.top = e.clientY + 18 + 'px'; }; addEventListener('pointermove', mv);
      const hop = setInterval(() => { if (Math.random() < 0.3) { c.style.left = Math.random() * 90 + 'vw'; c.style.top = Math.random() * 90 + 'vh'; } }, 1200);
      later(40000, () => { removeEventListener('pointermove', mv); clearInterval(hop); c.remove(); });
    },
    shake: a => { banner(a.text || 'EARTHQUAKE!', 'The owner', 3); styleFor(6000, 'animation', 'ofx-shake .12s linear infinite'); },
    rain: a => { floaters(a.chars || ['💸', '💵', '🪙'], 60, 10); banner(a.text || 'It\'s raining money! (none of it is real)', 'The owner', 4); },
    confetti: () => { floaters(['🎉', '🎊', '✨', '🥳'], 80, 8); banner('Congratulations! You did absolutely nothing!', 'The owner', 5); },
  };
  // the pranks every game offers, for the dashboard's menu (games add their own on top)
  const PRANKS = [
    { id: 'message', label: '📣 Send a message', args: [{ name: 'text', label: 'Message', type: 'text' }] },
    { id: 'flip', label: '🙃 Flip their screen (30 s)' },
    { id: 'drunk', label: '🥴 Make them wobbly (30 s)' },
    { id: 'ducks', label: '🦆 Duck migration' },
    { id: 'tiny', label: '🔍 Shrink their screen (20 s)' },
    { id: 'crash', label: '💀 Fake crash screen' },
    { id: 'clown', label: '🤡 Clown follows their cursor (40 s)' },
    { id: 'shake', label: '🌋 Earthquake' },
    { id: 'confetti', label: '🎉 Confetti for nothing' },
  ];
  window.OwnerFX = { run(id, args) { const f = FX[id]; if (f) { try { f(args || {}); } catch (e) { console.warn('ownerfx', e); } return true; } return false; }, banner, PRANKS };
})();
