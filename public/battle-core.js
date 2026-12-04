// Логика батла городов. Работает и на сервере (server.js), и в демо-режиме страницы battle.html.
// getCfg() возвращает настройки батла, emit(kind, data) сообщает о событиях, saved — сохранённое состояние.
window.BattleCore = function (getCfg, emit, saved) {
  const s = Object.assign({ running: false, endsAt: 0, nextAt: 0, round: 0, scores: {}, wins: {}, likeAcc: 0, imgs: {}, teams: {}, stopped: false }, saved || {});
  s.teams = s.teams || {};
  const norm = (x) => String(x || '').toLowerCase().replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
  const list = (str) => String(str || '').split(',').map(norm).filter(Boolean);
  const matches = (str, ev) => { const n = list(str); return n.includes(norm(ev.gift)) || n.includes(String(ev.giftId)); };
  const cities = () => getCfg().cities || [];
  const top = () => {
    let best = null, bs = 0, tie = false;
    for (const c of cities()) {
      const v = s.scores[c.id] || 0;
      if (v > bs) { best = c; bs = v; tie = false; } else if (v === bs && v > 0) tie = true;
    }
    return { city: best, score: bs, tie };
  };
  const out = (kind, data) => emit(kind, data || {}, s);

  const api = {
    state: () => s,
    start(now) {
      const cfg = getCfg();
      s.running = true; s.stopped = false; s.round += 1; s.scores = {}; s.nextAt = 0;
      s.endsAt = now + Math.max(0.1, Number(cfg.duration) || 4) * 60000;
      out('start', { round: s.round });
    },
    // Стоп: раунд останавливается, и новые раунды сами не начинаются, пока не нажмут «Старт»
    stop() { s.running = false; s.nextAt = 0; s.stopped = true; out('stop'); },
    finish(now) {
      if (!s.running) return;
      s.running = false;
      const t = top();
      if (t.city && !t.tie) { s.wins[t.city.id] = (s.wins[t.city.id] || 0) + 1; out('win', { city: t.city.id, score: t.score }); }
      else out('draw', { score: t.score });
      const cfg = getCfg();
      // следующий раунд сам — только если в этом были подарки (иначе ждём первый подарок)
      s.nextAt = cfg.autoRestart && !s.stopped && t.score > 0 ? now + Math.max(3, Number(cfg.pause) || 15) * 1000 : 0;
      out('state');
    },
    resetWins(nick) { s.wins = {}; out('resetWins', { nick: nick || '' }); },
    resetRound() { s.running = false; s.scores = {}; s.nextAt = 0; s.likeAcc = 0; out('state'); },
    // Зритель пишет в чат название города — вступает в его команду
    chat(ev) {
      const cfg = getCfg();
      if (!cfg.chatTeams) return;
      const txt = String(ev.text || '').toLowerCase().replace(/ё/g, 'е');
      const key = ev.user || ev.nick;
      if (!key) return;
      const city = cities().find((c) => [c.name, ...list(c.alias)].some((a) => { a = String(a).toLowerCase().replace(/ё/g, 'е'); return a.length >= 4 && txt.includes(a); }));
      if (!city || s.teams[key] === city.id) return;
      s.teams[key] = city.id;
      out('team', { city: city.id, nick: ev.nick || key });
    },
    gift(ev, now) {
      const cfg = getCfg();
      if (matches(cfg.resetGift, ev)) { api.resetWins(ev.nick); return; }
      let city = cities().find((c) => matches(c.gift, ev));
      let n = Math.max(1, Number(ev.count) || 1) * Math.max(1, Number(cfg.pointsPerGift) || 1);
      if (!city && cfg.chatTeams) {
        const id = s.teams[ev.user || ev.nick];
        city = cities().find((c) => c.id === id);
        n = Math.max(1, Number(ev.count) || 1) * Math.max(1, Number(ev.coins) || 1); // любой подарок: 1 монета = 1 очко
      }
      if (!city) return;
      if (ev.img) s.imgs[city.id] = ev.img;
      if (!s.running) {
        if (!cfg.autoStart || s.nextAt || s.stopped) return; // пауза между раундами или батл остановлен
        api.start(now);
      }
      s.scores[city.id] = (s.scores[city.id] || 0) + n;
      out('point', { city: city.id, n, nick: ev.nick || '' });
    },
    like(n) {
      const per = Math.max(1, Number(getCfg().likePenalty) || 5000);
      s.likeAcc += Math.max(0, Number(n) || 0);
      let changed = false;
      while (s.likeAcc >= per) {
        s.likeAcc -= per;
        const t = top();
        if (s.running && t.city) { s.scores[t.city.id] -= 1; out('penalty', { city: t.city.id }); changed = true; }
      }
      if (!changed) out('likes');
    },
    tick(now) {
      if (s.running && now >= s.endsAt) api.finish(now);
      else if (!s.running && s.nextAt && now >= s.nextAt) api.start(now);
    }
  };
  return api;
};
