/* Salvation GDR: annunci role nel menu.
   Legge gli annunci [APERTA] dal topic "Ricerca rapida & spunti" e aggiunge al menu la voce
   "Annunci" con il numero dei non letti e la tendina. Nessun database: i letti restano nel browser. */
(function () {
  'use strict';
  if (window.slvAnnunci) return;
  var CFG = Object.assign({ topic: 63186644, sezione: 9147253 }, window.SLV_ANNUNCI || {});
  var nick = document.querySelector('.menuwrap .left li.menu a[class*="user"]');
  var MOBILE = !nick && !!document.getElementById('nav-title');
  var MID = nick ? (nick.className.match(/user(\d+)/) || [])[1] : '';
  /* global ff_mid */
  if (MOBILE && typeof ff_mid !== 'undefined' && +ff_mid > 0) MID = String(+ff_mid);
  var K_DATI = 'slvAnnunciDati2_' + CFG.topic, K_LETTI = 'slvAnnunciLetti_' + (MID || 'ospite');
  var BASE = MOBILE ? '/m/' : '/', URL_TOPIC = BASE + '?t=' + CFG.topic;
  var TIPI = { r: 'Ricerca role', g: 'Role di gruppo', s: 'Spunto / trama' };
  var TESTA = /^\s*(RICERCA ROLE|GANCIO SPUNTO\s*\/\s*TRAMA|PROPOSTA\s*\/\s*INVITO ROLE DI GRUPPO)\s*[×x]\s*([\s\S]+?)\s*\[\s*(APERT[AO]|CHIUS[AO])\s*\]/i;
  var dati = [], voce, tendina;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function leggi(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function scrivi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function letti() { var l = leggi(K_LETTI); return Array.isArray(l) ? l : []; }
  function nuovo(a, l) { return !(MID && a.mid === MID) && l.indexOf(a.id) < 0; }
  function segna(ids, si) {
    var l = letti().filter(function (x) { return ids.indexOf(x) < 0; });
    scrivi(K_LETTI, (si ? l.concat(ids) : l).slice(-500));
    disegna();
  }

  /* ---------- lettura del topic ---------- */
  /* Si legge dall'API del forum, non dalla pagina: aprendo la pagina il forum segnava l'utente
     come "Sta leggendo: Ricerca rapida" anche se era altrove. */
  function estrai(msg, st) {
    var out = [];
    msg.forEach(function (p) {
      var td = new DOMParser().parseFromString(p.content, 'text/html').body, pid = String(p.id);
      var teste = [].slice.call(td.childNodes).map(function (x) { return x.nodeType === 1 && x.textContent.match(TESTA); }).filter(Boolean);
      if (!teste.length) { var m = td.textContent.match(TESTA); if (m) teste = [m]; }
      teste.forEach(function (m) {
        if (/^CHIUS/i.test(m[3])) return;
        var tit = m[2].replace(/\s+/g, ' ').trim();
        out.push({
          id: pid + '-' + tit.toLowerCase().replace(/[^a-z0-9]+/g, '-'), pid: +pid, st: st,
          tipo: /^RIC/i.test(m[1]) ? 'r' : /^GAN/i.test(m[1]) ? 's' : 'g', titolo: tit,
          autore: new DOMParser().parseFromString(p.user.nickname, 'text/html').body.textContent.trim(), mid: String(p.user.id),
          data: new Date(p.info.date).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })
        });
      });
    });
    return out;
  }
  function pagina(st) {
    return fetch('/api.php?t=' + CFG.topic + '&cookie=1' + (st ? '&st=' + st : ''), { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }
  /* Ultime 4 di notte passate, ora italiana. */
  function ultimeQuattro() {
    var ora = Date.now(), p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(ora).forEach(function (x) { p[x.type] = +x.value; });
    return ora - ((p.hour + 20) % 24 * 3600 + p.minute * 60 + p.second) * 1000;
  }
  /* Una lettura al giorno, dalle 4 in poi. Se fallisce si riprova dopo due ore. */
  function carica(forza) {
    var c = leggi(K_DATI), k = K_DATI + '_errore';
    if (c && c.v) { dati = c.v; disegna(); }
    if (!forza && ((c && c.t >= ultimeQuattro()) || Date.now() - (leggi(k) || 0) < 72e5)) return Promise.resolve();
    return pagina(0).then(function (j) {
      if (!j.messages || !j.messages.length) throw new Error('topic non leggibile');
      var passo = j.messages.length, altre = [];
      for (var i = 1; i < j.info.pages && i <= 10; i++) altre.push(i * passo);
      return Promise.all(altre.map(function (s) {
        return pagina(s).then(function (d) { return estrai(d.messages, s); });
      })).then(function (r) { return [].concat.apply(estrai(j.messages, 0), r); });
    }).then(function (v) {
      v.sort(function (a, b) { return b.pid - a.pid; });
      dati = v; scrivi(K_DATI, { t: Date.now(), v: v }); disegna();
    }).catch(function () { scrivi(k, Date.now()); });
  }

  /* ---------- menu ---------- */
  /* stesso aspetto dei sottomenu della skin (.menu ul) */
  var CSS = ':host{all:initial}*{box-sizing:border-box}a{color:inherit;text-decoration:none}button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;letter-spacing:inherit;text-align:left}' +
    '.w{background:#0d0e10;border:1px solid rgba(255,255,255,.02);border-top:0;border-radius:10px;box-shadow:0 10px 32px rgba(0,0,0,.8);padding:10px 0;min-width:240px;max-width:340px;font:9px/19.456px "Open Sans",sans-serif;letter-spacing:1px;color:#888;text-align:left}' +
    '.l{max-height:min(400px,60vh);overflow-y:auto;scrollbar-width:thin;scrollbar-color:#33363d transparent}' +
    '.r{display:flex;align-items:center;border-radius:6px}.r a{flex:1;min-width:0;padding:3px 6px 6px 15px;line-height:16px}.r.n a{color:#d6d6d7}.r span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.d{font:7.5px/10px "DM Mono",monospace;letter-spacing:.5px;color:#666}' +
    '.s{flex:none;width:34px;height:34px;display:flex;align-items:center;justify-content:center;letter-spacing:0}.s::before{font:900 9px/1 "Font Awesome 7 Free","Font Awesome 6 Free","Font Awesome 5 Free";content:""}' +
    '.n .s::before{content:"";width:5px;height:5px;border-radius:50%;background:#9a1e24}' +
    '.r:hover,.r:focus-within,.v:hover,.v:focus-visible{background:#9a1e24;color:#f0e8e8}.r:hover a,.r:focus-within a,.r:hover .d,.r:focus-within .d{color:#f0e8e8}' +
    '.r:hover .s::before,.r:focus-within .s::before{content:"\\f2ea";width:auto;height:auto;background:none}.n:hover .s::before,.n:focus-within .s::before{content:"\\f00c"}' +
    '.s:hover{color:#fff;background:rgba(0,0,0,.18);border-radius:6px}a:focus,button:focus{outline:none}a:focus-visible,button:focus-visible{outline:1px solid #f0e8e8;outline-offset:-2px;border-radius:6px}' +
    '.f{border-top:1px solid rgba(255,255,255,.06);margin:7px 15px}.v{display:block;width:100%;padding:3px 15px;border-radius:6px}.o{padding:3px 15px;margin:0}';

  /* versione mobile: icona nella barra in alto e riquadro che si apre al tocco */
  var CSS_M = '.w{max-width:none;min-width:0;border-top:1px solid #9a1e24;border-radius:0 0 10px 10px;font-size:14px;line-height:20px;letter-spacing:.6px}.l{max-height:60vh}' +
    '.r a{padding:9px 6px 10px 18px;line-height:20px}.d{font-size:11px;line-height:15px}.s{width:52px;height:52px;color:#666}.r .s::before,.r:hover .s::before,.r:focus-within .s::before{content:"\\f2ea";font-size:13px;width:auto;height:auto;background:none;border-radius:0}' +
    '.n .s,.r.n:hover .s{color:#d6d6d7}.r.n .s::before,.r.n:hover .s::before,.r.n:focus-within .s::before{content:"\\f00c";font-size:15px}.r.n a span:first-child::after{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#9a1e24;margin-left:8px;vertical-align:middle}' +
    '.r:hover,.r:focus-within,.v:hover{background:none;color:inherit}.r:hover a,.r:focus-within a{color:#888}.r.n:hover a,.r.n:focus-within a{color:#d6d6d7}.r:hover .d,.r:focus-within .d{color:#666}.r a:active,.v:active{background:#9a1e24;color:#f0e8e8!important}.s:hover{background:none}.v{padding:11px 18px}.f{margin:6px 18px}.o{padding:12px 18px}';

  function creaMobile() {
    var tit = document.getElementById('nav-title');
    if (!tit) return false;
    var st = document.createElement('style');
    st.textContent = '#slv-ann-btn{position:relative;width:40px;height:46px;padding:0;background:none;border:0;color:#d3dfe7;cursor:pointer}#slv-ann-btn::before{content:"\\f0a1";font:900 16px/46px "Font Awesome 7 Free","Font Awesome 6 Free","Font Awesome 5 Free"}' +
      '#slv-ann-btn .slv-n{position:absolute;top:6px;left:23px;min-width:14px;width:auto;height:14px;margin:0;padding:0 4px;box-sizing:border-box;border-radius:7px;background:#9a1e24;color:#fff;font:700 9px/14px "Open Sans",sans-serif;text-align:center}#slv-ann-btn .slv-n:empty{display:none}' +
      '#slv-ann-tend{display:none;position:fixed;z-index:1001;top:48px;left:8px;right:8px;max-width:420px;margin:0 0 0 auto}#slv-ann-tend.su{display:block}';
    document.head.appendChild(st);
    voce = document.createElement('li');
    voce.id = 'slv-ann-voce';
    voce.innerHTML = '<button type="button" id="slv-ann-btn" title="Annunci role" aria-label="Annunci role" aria-expanded="false"><span class="slv-n"></span></button>';
    var destra = document.getElementById('side_right_button'), ld = destra && destra.closest('li');
    if (ld) ld.before(voce); else tit.after(voce);
    var h = document.createElement('div'), b = voce.querySelector('button');
    h.id = 'slv-ann-tend';
    document.body.appendChild(h);
    tendina = h.attachShadow({ mode: 'open' });
    tendina.innerHTML = '<style>' + CSS + CSS_M + '</style><div class="w"></div>';
    tendina.addEventListener('click', clic);
    var apri = function (si) { h.classList.toggle('su', si); b.setAttribute('aria-expanded', si); };
    b.addEventListener('click', function (e) { e.stopPropagation(); apri(!h.classList.contains('su')); });
    document.addEventListener('click', function (e) { if (e.target !== h) apri(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') apri(false); });
    tendina.addEventListener('click', function (e) { if (e.target.closest('a')) apri(false); });
    return true;
  }
  function clic(e) {
    var x = e.target.closest('[data-tutti],[data-segna],[data-vai]');
    if (!x) return;
    if (x.hasAttribute('data-tutti')) segna(dati.map(function (a) { return a.id; }), true);
    else if (x.dataset.vai) segna([x.dataset.vai], true);
    else segna([x.dataset.segna], letti().indexOf(x.dataset.segna) < 0);
  }

  function creaMenu() {
    var ul = document.querySelector('.menuwrap ul.left');
    if (!ul) return false;
    var st = document.createElement('style');
    st.textContent = '#slv-ann-voce .slv-n{background:#9a1e24;color:#fff;border-radius:8px;padding:0 5px;margin-left:6px;font-size:9px;line-height:14px;letter-spacing:0}#slv-ann-voce .slv-n:empty{display:none}' +
      '#slv-ann-tend{display:none;position:fixed;z-index:999}#slv-ann-voce:hover #slv-ann-tend,#slv-ann-voce:focus-within #slv-ann-tend{display:block}@media(max-width:768px),(hover:none){#slv-ann-tend{display:none!important}}' +
      '.menuwrap.slv-stretto .left > li > a{letter-spacing:1px!important;padding-left:5px!important;padding-right:5px!important}' +
      /* portafoglio: icona grigia senza tondo rosso, per non sembrare una notifica */
      'body .menuwrap #foxwallet{color:#8e93a3!important;font-weight:400!important}body .menuwrap #foxwallet:hover{color:#d6d6d7!important}' +
      'body .menuwrap #foxwallet::before{content:"\\f555"!important;font:900 12px/20px "Font Awesome 7 Free","Font Awesome 6 Free","Font Awesome 5 Free"!important;background:none!important;color:inherit!important;width:auto!important;border-radius:0!important}';
    document.head.appendChild(st);
    voce = document.createElement('li');
    voce.className = 'menu'; voce.id = 'slv-ann-voce';
    voce.innerHTML = '<a href="' + URL_TOPIC + '">Annunci<span class="slv-n"></span></a><div id="slv-ann-tend"></div>';
    var li = [].slice.call(ul.children), cerca = function (r) { return li.filter(function (l) { return r.test(l.textContent); })[0]; };
    var media = cerca(/^\s*Media/i), amm = cerca(/^\s*Amministrazione/i);
    if (media) media.after(voce); else if (amm) amm.before(voce); else ul.appendChild(voce);
    var h = voce.querySelector('#slv-ann-tend');
    tendina = h.attachShadow({ mode: 'open' });
    tendina.innerHTML = '<style>' + CSS + '</style><div class="w"></div>';
    tendina.addEventListener('click', clic);
    var posto = function () {
      var r = voce.getBoundingClientRect();
      h.style.left = Math.max(4, Math.min(r.left, innerWidth - 350)) + 'px'; h.style.top = r.bottom + 'px';
    };
    voce.addEventListener('mouseenter', posto); voce.addEventListener('focusin', posto);
    return true;
  }
  function disegna() {
    var l = letti(), nn = dati.filter(function (a) { return nuovo(a, l); }).length;
    voce.querySelector('.slv-n').textContent = nn || '';
    var lista = tendina.querySelector('.l'), su = lista ? lista.scrollTop : 0;
    tendina.querySelector('.w').innerHTML = '<div class="l">' + (dati.map(function (a) {
      var n = nuovo(a, l), mio = MID && a.mid === MID, t = n ? 'Segna come letto' : 'Segna come non letto';
      return '<div class="r' + (n ? ' n' : '') + '"><a data-vai="' + esc(a.id) + '" href="' + URL_TOPIC + (a.st ? '&st=' + a.st : '') + '#entry' + a.pid + '" title="' + esc(a.titolo) + '"><span>' + esc(a.titolo) + '</span>' +
        '<span class="d">' + TIPI[a.tipo] + ' · ' + (mio ? 'Tuo annuncio' : esc(a.autore)) + '</span></a>' +
        (mio ? '' : '<button class="s" data-segna="' + esc(a.id) + '" title="' + t + '" aria-label="' + t + '"></button>') + '</div>';
    }).join('') || '<p class="o">Nessun annuncio aperto</p>') + '</div><div class="f"></div>' +
      (nn ? '<button class="v" data-tutti>Segna tutti come letti</button>' : '<a class="v" href="' + URL_TOPIC + '">Apri il topic</a>') +
      (MID ? '<a class="v" href="' + BASE + '?act=Post&CODE=02&f=' + CFG.sezione + '&t=' + CFG.topic + '">Pubblica un annuncio</a>' : '');
    tendina.querySelector('.l').scrollTop = su;
  }

  /* portafoglio a destra, accanto alle icone. Sotto i 1340px resta dove lo mette il suo script. */
  function sistemaMenu() {
    var sx = document.querySelector('.menuwrap ul.left'), dx = document.querySelector('.menuwrap ul.right');
    var b = document.getElementById('foxwallet'), li = b && b.closest('li');
    if (!sx || !dx) return;
    var largo = !matchMedia('(max-width: 1340px)').matches;
    if (li && largo && dx.firstElementChild !== li) dx.insertBefore(li, dx.firstElementChild);
    /* se le due parti non stanno su una riga, stringe un po' le voci */
    sx.parentNode.classList.remove('slv-stretto');
    if (largo && dx.getBoundingClientRect().top > sx.getBoundingClientRect().top + 8) sx.parentNode.classList.add('slv-stretto');
  }

  function via() {
    if (!(MOBILE ? creaMobile() : creaMenu())) return;
    var dopo = function () { setTimeout(sistemaMenu, 0); };
    sistemaMenu(); addEventListener('load', dopo); addEventListener('resize', dopo);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(dopo);
    disegna(); dopo();
    addEventListener('storage', function (e) { if (e.key === K_LETTI) disegna(); });
    /* aprendo il topic l'elenco si aggiorna subito */
    var qui = new RegExp('[?&]t=' + CFG.topic + '(&|#|$)').test(location.href);
    var parti = function () { carica(qui); };
    if (window.requestIdleCallback) requestIdleCallback(parti, { timeout: 3000 }); else setTimeout(parti, 800);
  }
  window.slvAnnunci = { aggiorna: function () { return carica(true); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', via); else via();
})();
