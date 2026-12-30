/* Salvation: chiusura role e 15 $ automatici.
   Gira solo nel browser di fox. e Custode. Nessun messaggio nel forum. */
(function () {
  'use strict';
  var C = Object.assign({
    api: 'https://salvation-portafoglio.salvation-newsboard-bridge.workers.dev/role-auto',
    staff: [12570644, 12614624],
    custode: 12614624,
    richieste: 63315686,
    categorie: [9147254, 9147255, 9147256, 9147257],
    escluse: [9152770, 9161796],
    pausaMin: 20,
    maxPerGiro: 10
  }, window.SLV_ROLE_AUTO || {});
  var io = typeof ff_mid === 'undefined' ? 0 : Number(ff_mid);
  if (C.staff.indexOf(io) < 0) return;
  var K = 'slv_role_auto_', ora = Date.now();
  if (ora - Number(localStorage.getItem(K + 'giro') || 0) < C.pausaMin * 6e4) return;
  localStorage.setItem(K + 'giro', ora);

  function api(q) {
    return fetch('/api.php?' + q + '&coo' + 'kie=1', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('forum ' + r.status);
      return r.json();
    });
  }
  function server(azione, dati) {
    return fetch(C.api, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign({ azione: azione, user: io }, dati || {}))
    }).then(function (r) { if (!r.ok) throw new Error('server ' + r.status); return r.json(); });
  }
  function testo(h) {
    var d = new DOMParser().parseFromString(String(h).replace(/<br\s*\/?>|<\/(p|div|li)>/gi, '$&\n'), 'text/html');
    return (d.body.textContent || '').replace(/\u00a0/g, ' ');
  }
  async function leggiTopic(t) {
    var a = await api('t=' + t), m = a.messages || [], per = m.length, p;
    if (!a.info || !per) throw new Error('topic ' + t);
    for (p = 1; p < Number(a.info.pages || 1); p++) m = m.concat((await api('t=' + t + '&st=' + p * per)).messages || []);
    a.tutti = m;
    return a;
  }
  /* sezioni di gioco, comprese le sottosezioni; con le discussioni se servono */
  async function sezioni(conTopic) {
    var viste = {}, topic = {}, coda = C.categorie.slice();
    while (coda.length) {
      var f = Number(coda.shift());
      if (viste[f] || C.escluse.indexOf(f) >= 0) continue;
      viste[f] = 1;
      var a = await api('f=' + f), th = a.threads || [], per = th.length;
      (a.subsections || []).forEach(function (s) { coda.push(s.id); });
      if (!conTopic) continue;
      for (var p = 1; p < Number(a.info.pages || 1) && per; p++) th = th.concat((await api('f=' + f + '&st=' + p * per)).threads || []);
      th.forEach(function (t) { topic[t.id] = t; });
    }
    return { id: viste, topic: Object.values(topic) };
  }
  /* richieste "Chiusura role" di un messaggio: [{t, vuoto}] */
  function richieste(html) {
    var out = [];
    String(html).split(/(?=Link\s+role\s*:)/i).slice(1).forEach(function (b, i, tutti) {
      var prima = i ? tutti[i - 1] : String(html).split(/Link\s+role\s*:/i)[0];
      if (/riapertura/i.test(testo(prima).slice(-80))) return;
      var capo = b.split(/Partecipanti\s*:/i)[0], t = capo.match(/[?&;]t=(\d+)/);
      var sp = testo(b).match(/Spunto\s*:([\s\S]*)$/i);
      if (!t || !sp) return;
      var s = sp[1].replace(/Chiusura\s+role\s*$/i, '').replace(/[\s\/\\\-–—.]+/g, '');
      out.push({ t: Number(t[1]), vuoto: !s || /^(nessuno|no|n\/?a)$/i.test(s) });
    });
    return out;
  }
  function limite() {
    var d = new Date(); d.setMonth(d.getMonth() - 5); d.setDate(d.getDate() - 1); return d;
  }
  /* quanti PG sono scritti nella descrizione "A & B | data | luogo" */
  function attesi(desc) {
    return testo(testo(desc)).split('|')[0].split(/\s(?:&|e|\+)\s|,/).filter(function (x) { return x.trim(); }).length;
  }
  function attendi(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function chiudi(t, f) {
    var s = document.querySelector('input[name=s]');
    if (!s) throw new Error('chiave assente');
    await fetch('/', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ act: 'Mod', f: f, st: 0, s: s.value, t: t, CODE: '00' }) });
    for (var i = 0; i < 3; i++) {
      await attendi(1200);
      if ((await api('t=' + t)).info.state === 'closed') return true;
    }
    return false;
  }
  /* +1 ai messaggi del Centro logistico già evasi; quelli non riusciti si riprovano al giro dopo */
  function daSegnare(v) {
    if (v) localStorage.setItem(K + 'piu', JSON.stringify(v));
    try { return JSON.parse(localStorage.getItem(K + 'piu')) || []; } catch (e) { return []; }
  }
  async function segna(r) {
    var resto = [];
    for (var id of daSegnare()) {
      var m = r.tutti.filter(function (x) { return Number(x.id) === id; })[0], p = m && m.info && m.info.points;
      if (!p || Number(p.voted) || Number(p.points) > 0 || Number(m.user.id) === io) continue;
      try {
        var q = await fetch('/?t=' + C.richieste + '&a=' + encodeURIComponent(p.cancel_code) + '&v=1', {
          method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest' },
          body: new URLSearchParams({ act: 'Post', CODE: '04', f: r.info.section_id })
        });
        if (!q.ok) throw new Error('voto ' + q.status);
      } catch (e) { resto.push(id); }
    }
    daSegnare(resto);
  }
  async function gestisci(t, motivo, ammesse) {
    var a = await leggiTopic(t), i = a.info;
    if (i.state !== 'open') return false;
    var aut = [];
    a.tutti.forEach(function (m) { var u = Number(m.user.id); if (u && u !== C.custode && aut.indexOf(u) < 0) aut.push(u); });
    var dati = { t: t, titolo: testo(i.title), motivo: motivo, partecipanti: aut };
    var no = '';
    if (!ammesse[Number(i.section_id)]) no = 'Il link non porta a una role';
    else if (Number(i.pinned)) no = 'Discussione in evidenza';
    else if (aut.length < 2) no = 'Ha scritto un solo utente';
    else if (motivo === 'ferma') {
      if (new Date(i.last_post_time) > limite()) return false;
      if (attesi(i.desc) > aut.length) no = 'Forse qualcuno non ha mai risposto';
    }
    if (no) { await server('controlla', Object.assign(dati, { nota: no })); return false; }
    var p = await server('prenota', dati);
    if (!p.ok) return false;
    if (await chiudi(t, i.section_id)) return (await server('paga', { t: t })).ok !== false;
    return false;
  }

  async function giro() {
    var st = await server('stato');
    if (!st.attivo) return;
    var fatte = {}, ok = {}, n = 0, x;
    (st.gestite || []).forEach(function (t) { fatte[t] = 1; });
    /* role prenotate ma rimaste a metà */
    for (x of st.sospese || []) {
      fatte[x] = 1;
      var i = (await api('t=' + x)).info;
      if (i.state === 'closed' || await chiudi(x, i.section_id)) ok[x] = (await server('paga', { t: x })).ok !== false;
    }
    var amm = null;
    var r = await leggiTopic(C.richieste);
    for (var m of r.tutti) {
      if (Number(m.user.id) === C.custode) continue;
      var lista = richieste(m.content);
      for (var q of lista) {
        if (!q.vuoto || fatte[q.t] || n >= C.maxPerGiro) continue;
        fatte[q.t] = 1;
        amm = amm || (await sezioni(false)).id;
        try { if (await gestisci(q.t, 'richiesta', amm)) { n++; ok[q.t] = true; } } catch (e) { console.warn('[role-auto]', q.t, e); }
      }
      /* il +1 parte solo se tutte le role del messaggio sono state chiuse e pagate dal bot */
      if (lista.length && lista.every(function (y) { return ok[y.t]; })) daSegnare(daSegnare().concat(Number(m.id)));
    }
    await segna(r);
    /* role ferme: una volta al giorno */
    var oggi = new Date().toDateString();
    if (localStorage.getItem(K + 'ferme') === oggi) return;
    var s = await sezioni(true), l = limite();
    for (var t of s.topic) {
      if (t.info.status !== 'open' || Number(t.info.pinned) || Number(t.info.start.id) === C.custode) continue;
      if (fatte[t.id] || new Date(t.info.last.date) > l || n >= C.maxPerGiro) continue;
      try { if (await gestisci(Number(t.id), 'ferma', s.id)) n++; } catch (e) { console.warn('[role-auto]', t.id, e); }
    }
    localStorage.setItem(K + 'ferme', oggi);
  }
  function via() { giro().catch(function (e) { console.warn('[role-auto]', e); }); }
  var corsa = function () { setTimeout(via, 4000); };
  if (navigator.locks) corsa = function () { setTimeout(function () { navigator.locks.request('slv_role_auto', { ifAvailable: true }, function (k) { return k ? giro().catch(function (e) { console.warn('[role-auto]', e); }) : null; }); }, 4000); };
  if (window.SLV_ROLE_AUTO_PROVA) window.SLV_ROLE_AUTO_PROVA({ richieste: richieste, attesi: attesi, limite: limite, giro: giro });
  else corsa();
})();
