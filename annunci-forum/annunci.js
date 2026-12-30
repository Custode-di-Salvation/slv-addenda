/* Salvation GDR: annunci role nel menu.
   Legge gli annunci [APERTA] dal topic "Ricerca rapida & spunti" e aggiunge al menu la voce
   "Annunci" con il numero dei non letti e la tendina. Nessun database: i letti restano nel browser. */
(function () {
  'use strict';
  if (window.slvAnnunci) return;
  var CFG = Object.assign({ topic: 63186644, sezione: 9147253, minuti: 15 }, window.SLV_ANNUNCI || {});
  var nick = document.querySelector('.menuwrap .left li.menu a[class*="user"]');
  var MID = nick ? (nick.className.match(/user(\d+)/) || [])[1] : '';
  var K_DATI = 'slvAnnunciDati2_' + CFG.topic, K_LETTI = 'slvAnnunciLetti_' + (MID || 'ospite');
  var URL_TOPIC = '/?t=' + CFG.topic;
  var TIPI = { r: ['Ricerca role', '\\f002'], g: ['Role di gruppo', '\\f0c0'], s: ['Spunto / trama', '\\f52d'] };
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
  function estrai(doc, st) {
    var out = [];
    doc.querySelectorAll('li.post').forEach(function (li) {
      var pid = (li.id.match(/\d+/) || [])[0], celle = li.querySelectorAll('table.color td');
      var td = celle[celle.length - 1], n = li.querySelector('.nick a'), q = li.querySelector('.when');
      if (!pid || !td) return;
      var teste = [].slice.call(td.childNodes).map(function (x) { return x.nodeType === 1 && x.textContent.match(TESTA); }).filter(Boolean);
      if (!teste.length) { var m = td.textContent.match(TESTA); if (m) teste = [m]; }
      teste.forEach(function (m) {
        if (/^CHIUS/i.test(m[3])) return;
        var tit = m[2].replace(/\s+/g, ' ').trim();
        out.push({
          id: pid + '-' + tit.toLowerCase().replace(/[^a-z0-9]+/g, '-'), pid: +pid, st: st,
          tipo: /^RIC/i.test(m[1]) ? 'r' : /^GAN/i.test(m[1]) ? 's' : 'g', titolo: tit,
          autore: n ? n.textContent.trim() : '', mid: n ? (n.getAttribute('href').match(/MID=(\d+)/) || [])[1] || '' : '',
          data: q ? (q.title || q.textContent).replace(/^\D+/, '').split(',')[0] : ''
        });
      });
    });
    return out;
  }
  function pagina(st) {
    return fetch(URL_TOPIC + (st ? '&st=' + st : ''), { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.arrayBuffer();
    }).then(function (b) { /* il forum non è in UTF-8 */
      return new DOMParser().parseFromString(new TextDecoder(document.characterSet).decode(b), 'text/html');
    });
  }
  function carica(forza) {
    var c = leggi(K_DATI);
    if (c && c.v) { dati = c.v; disegna(); }
    if (!forza && c && Date.now() - c.t < CFG.minuti * 60000) return Promise.resolve();
    return pagina(0).then(function (doc) {
      if (!doc.querySelector('li.post')) throw new Error('topic non leggibile');
      var altre = {};
      doc.querySelectorAll('a[href*="st="]').forEach(function (a) {
        var h = a.getAttribute('href'), m = h.match(/[?&]st=(\d+)/);
        if (m && +m[1] && new RegExp('[?&]t=' + CFG.topic + '(&|$)').test(h)) altre[m[1]] = 1;
      });
      return Promise.all(Object.keys(altre).slice(0, 10).map(function (s) {
        return pagina(s).then(function (d) { return estrai(d, +s); });
      })).then(function (r) { return [].concat.apply(estrai(doc, 0), r); });
    }).then(function (v) {
      v.sort(function (a, b) { return b.pid - a.pid; });
      dati = v; scrivi(K_DATI, { t: Date.now(), v: v }); disegna();
    }).catch(function () {});
  }

  /* ---------- menu ---------- */
  var CSS = ':host{all:initial}*{box-sizing:border-box}a{color:inherit;text-decoration:none}button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;letter-spacing:inherit;text-transform:inherit}' +
    '.w{font-family:"DM Mono",monospace;color:#ccc;text-align:left;line-height:1.4;width:340px;background:#16171a;border:1px solid #26282d;border-top:2px solid #9a1e24;border-radius:0 0 6px 6px;padding:2px 16px 14px;box-shadow:0 12px 30px #000a}' +
    '.l{max-height:min(420px,60vh);overflow-y:auto;scrollbar-width:thin;scrollbar-color:#33363d transparent}' +
    '.r{display:flex;align-items:center;gap:12px;border-bottom:1px solid #26282d}.r a{flex:1;min-width:0;padding:10px 0}.r a:hover .tt{color:#fff}.r.v a{opacity:.5}' +
    '.tp{font-size:9px;letter-spacing:1.1px;text-transform:uppercase;color:#8e93a3}.tp::before,.s::before{font-family:"Font Awesome 7 Free","Font Awesome 6 Free","Font Awesome 5 Free";font-weight:900;letter-spacing:0}.tp::before{content:var(--g);color:#9a1e24;margin-right:7px}' +
    Object.keys(TIPI).map(function (k) { return '.t-' + k + '{--g:"' + TIPI[k][1] + '"}'; }).join('') +
    '.tt{font:700 14px/1.3 Cinzel,serif;color:#d6d6d7;margin:4px 0 3px}.d{font-size:9px;color:#8e93a3}' +
    '.s{flex:none;width:28px;height:28px;border-radius:4px;color:#8e93a3;font-size:12px}.s::before{content:"\\f00c"}.v .s{opacity:.6}.v .s::before{content:"\\f2ea"}.s:hover{background:#26282d;color:#fff;opacity:1}' +
    '.g{display:flex;gap:8px;margin-top:12px}.b{flex:1;background:#26282d;color:#d6d6d7;border-radius:4px;padding:8px 2px;font-size:9px;letter-spacing:.6px;text-transform:uppercase;text-align:center;white-space:nowrap}.b:hover{background:#33363d}.b.k{background:#9a1e24;color:#fff}.b.k:hover{background:#b3262d}' +
    '.n{font-size:11px;color:#8e93a3;padding:14px 0 4px;margin:0}button:focus-visible,a:focus-visible{outline:1px solid #8e93a3;outline-offset:-1px}';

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
    tendina.addEventListener('click', function (e) {
      var x = e.target.closest('[data-tutti],[data-segna],[data-vai]');
      if (!x) return;
      if (x.hasAttribute('data-tutti')) segna(dati.map(function (a) { return a.id; }), true);
      else if (x.dataset.vai) segna([x.dataset.vai], true);
      else segna([x.dataset.segna], letti().indexOf(x.dataset.segna) < 0);
    });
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
      return '<div class="r' + (n || mio ? '' : ' v') + '"><a data-vai="' + esc(a.id) + '" href="' + URL_TOPIC + (a.st ? '&st=' + a.st : '') + '#entry' + a.pid + '"><span class="tp t-' + a.tipo + '">' + TIPI[a.tipo][0] + '</span>' +
        '<div class="tt">' + esc(a.titolo) + '</div><div class="d">' + (mio ? 'Tuo annuncio' : esc(a.autore)) + ' · ' + esc(a.data) + '</div></a>' +
        (mio ? '' : '<button class="s" data-segna="' + esc(a.id) + '" title="' + t + '" aria-label="' + t + '"></button>') + '</div>';
    }).join('') || '<p class="n">Nessun annuncio aperto.</p>') + '</div><div class="g">' +
      (nn ? '<button class="b" data-tutti>Segna tutti letti</button>' : '<a class="b" href="' + URL_TOPIC + '">Apri il topic</a>') +
      (MID ? '<a class="b k" href="/?act=Post&CODE=02&f=' + CFG.sezione + '&t=' + CFG.topic + '">Pubblica</a>' : '') + '</div>';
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
    if (!creaMenu()) return;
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
