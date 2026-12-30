/* Salvation GDR: annunci role.
   Legge gli annunci [APERTA] dal topic "Ricerca rapida & spunti", mette la voce nel menu
   con il numero dei non letti e riempie la pagina personalizzata <div id="slv-annunci"></div>.
   Nessun database: i letti restano nel browser (localStorage). */
(function () {
  'use strict';
  if (window.slvAnnunci) return;
  var CFG = Object.assign({ topic: 63186644, sezione: 9147253, pagina: '/?pag=annunci', minuti: 15 }, window.SLV_ANNUNCI || {});
  var nick = document.querySelector('.menuwrap .left li.menu a[class*="user"]');
  var MID = nick ? (nick.className.match(/user(\d+)/) || [])[1] : '';
  var K_DATI = 'slvAnnunciDati1_' + CFG.topic, K_LETTI = 'slvAnnunciLetti_' + (MID || 'ospite');
  var TIPI = {
    r: { n: 'Ricerca role', p: 'Ricerche', i: '\\f002' },
    g: { n: 'Role di gruppo', p: 'Gruppo', i: '\\f0c0' },
    s: { n: 'Spunto / trama', p: 'Spunti', i: '\\f52d' }
  };
  var TESTA = /^\s*(RICERCA ROLE|GANCIO SPUNTO\s*\/\s*TRAMA|PROPOSTA\s*\/\s*INVITO ROLE DI GRUPPO)\s*[×x]\s*([\s\S]+?)\s*\[\s*(APERT[AO]|CHIUS[AO])\s*\]/i;
  var dati = [], filtro = 'tutti', aperto = '';

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function leggi(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function scrivi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function letti() { var l = leggi(K_LETTI); return Array.isArray(l) ? l : []; }
  function mio(a) { return !!MID && a.mid === MID; }
  function nuovo(a, l) { return !mio(a) && (l || letti()).indexOf(a.id) < 0; }
  function segna(ids, si) {
    var l = letti().filter(function (x) { return ids.indexOf(x) < 0; });
    if (si) l = l.concat(ids);
    scrivi(K_LETTI, l.slice(-500));
    disegna();
  }

  /* ---------- lettura del topic ---------- */
  function pulisci(nodi) {
    var d = document.implementation.createHTMLDocument('').createElement('div');
    nodi.forEach(function (n) { d.appendChild(n.cloneNode(true)); });
    d.querySelectorAll('script,style,iframe,object,embed,form').forEach(function (e) { e.remove(); });
    d.querySelectorAll('*').forEach(function (e) {
      [].slice.call(e.attributes).forEach(function (a) {
        if (/^on|^id$|^class$/i.test(a.name) || /^\s*javascript:/i.test(a.value)) e.removeAttribute(a.name);
      });
    });
    var vuoto = function (n) { return n && (/^(BR|HR)$/.test(n.nodeName) || (n.nodeType === 3 && !n.textContent.trim())); };
    while (vuoto(d.firstChild)) d.firstChild.remove();
    while (vuoto(d.lastChild)) d.lastChild.remove();
    return d;
  }
  function riassunto(d) {
    var c = d.cloneNode(true);
    c.querySelectorAll('br,hr').forEach(function (b) { b.replaceWith('\n'); });
    var t = c.textContent, m = t.match(/(?:Scenario\s*\/\s*obiettivo|Contesto|Tipo di role di gruppo)\s*:\s*([\s\S]*?)(?=\n\s*•|$)/i);
    t = (m && m[1].trim() ? m[1] : t).replace(/\s+/g, ' ').trim();
    return t.length > 230 ? t.slice(0, 230).replace(/\s+\S*$/, '') + '…' : t;
  }
  function estrai(doc, st) {
    var out = [];
    doc.querySelectorAll('li.post').forEach(function (li) {
      var pid = (li.id.match(/\d+/) || [])[0], celle = li.querySelectorAll('table.color td');
      var td = celle[celle.length - 1], n = li.querySelector('.nick a'), q = li.querySelector('.when');
      if (!pid || !td) return;
      var blocchi = [], b = null;
      [].slice.call(td.childNodes).forEach(function (x) {
        var m = x.nodeType === 1 && x.textContent.match(TESTA);
        if (m) blocchi.push(b = { m: m, nodi: [] }); else if (b) b.nodi.push(x);
      });
      if (!blocchi.length) {
        var m = td.textContent.match(TESTA);
        if (m) blocchi.push({ m: m, nodi: [].slice.call(td.childNodes) });
      }
      var av = li.querySelector('a.avatar img');
      blocchi.forEach(function (b) {
        if (/^CHIUS/i.test(b.m[3])) return;
        var tit = b.m[2].replace(/\s+/g, ' ').trim(), corpo = pulisci(b.nodi);
        out.push({
          id: pid + '-' + tit.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          pid: pid, st: st, tipo: /^RIC/i.test(b.m[1]) ? 'r' : /^GAN/i.test(b.m[1]) ? 's' : 'g',
          titolo: tit, testo: riassunto(corpo), html: corpo.innerHTML,
          autore: n ? n.textContent.trim() : '', mid: n ? (n.href.match(/MID=(\d+)/) || [])[1] || '' : '',
          avatar: av ? av.src : '', data: q ? (q.title || q.textContent).replace(/^\D+/, '').split(',')[0] : ''
        });
      });
    });
    return out;
  }
  function pagina(st) {
    return fetch('/?t=' + CFG.topic + (st ? '&st=' + st : ''), { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (t) { return new DOMParser().parseFromString(t, 'text/html'); });
  }
  function carica(forza) {
    var c = leggi(K_DATI);
    if (c && c.v) { dati = c.v; disegna(); }
    if (!forza && c && Date.now() - c.t < CFG.minuti * 60000) return Promise.resolve();
    return pagina(0).then(function (doc) {
      var altre = {};
      doc.querySelectorAll('a[href*="st="]').forEach(function (a) {
        var h = a.getAttribute('href'), m = h.match(/[?&]st=(\d+)/);
        if (m && +m[1] && h.indexOf('t=' + CFG.topic) > -1) altre[m[1]] = 1;
      });
      if (!doc.querySelector('li.post')) throw new Error('topic non leggibile');
      return Promise.all(Object.keys(altre).slice(0, 10).map(function (s) {
        return pagina(s).then(function (d) { return estrai(d, +s); });
      })).then(function (r) { return [].concat.apply(estrai(doc, 0), r); });
    }).then(function (v) {
      v.sort(function (a, b) { return b.pid - a.pid; });
      dati = v; scrivi(K_DATI, { t: Date.now(), v: v }); disegna();
    }).catch(function () {
      if (!c && radice) { radice.querySelector('.lista').innerHTML = '<p class="vuoto">Non riesco a leggere gli annunci. Aprili dal <a href="/?t=' + CFG.topic + '">topic</a>.</p>'; }
    });
  }

  /* ---------- stile ---------- */
  var BASE = '*{box-sizing:border-box}a{color:inherit;text-decoration:none}button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;letter-spacing:inherit;text-transform:inherit}' +
    ':host{all:initial}.w{font-family:"DM Mono",monospace;color:#ccc;text-align:left;line-height:1.4}' +
    '.i::before{font-family:"Font Awesome 7 Free","Font Awesome 6 Free","Font Awesome 5 Free";font-weight:900;font-style:normal;color:#9a1e24;margin-right:7px;letter-spacing:0;content:var(--g)}' +
    Object.keys(TIPI).map(function (k) { return '.t-' + k + '{--g:"' + TIPI[k].i + '"}'; }).join('') +
    '.tp{font-size:9px;letter-spacing:1.1px;text-transform:uppercase;color:#8e93a3}.tt{font-family:Cinzel,serif;font-weight:700;color:#d6d6d7}' +
    '.pt{display:inline-block;width:7px;height:7px;border-radius:50%;background:#9a1e24;flex:none}' +
    '.b{display:inline-block;background:#26282d;color:#d6d6d7;border-radius:4px;padding:8px 12px;font-size:9px;letter-spacing:1px;text-transform:uppercase;text-align:center;white-space:nowrap}.b:hover{background:#33363d}.b.k{background:#9a1e24;color:#fff}.b.k:hover{background:#b3262d}.b.k.i::before{color:#fff}' +
    'button:focus-visible,a:focus-visible{outline:1px solid #8e93a3;outline-offset:2px}';
  var CSS_MENU = BASE + '.w{width:330px;background:#16171a;border:1px solid #26282d;border-top:2px solid #9a1e24;border-radius:0 0 6px 6px;padding:4px 16px 14px;box-shadow:0 12px 30px #000a}' +
    '.r{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #26282d}.r:hover .tt{color:#fff}.r .tt{font-size:14px;margin-top:5px;white-space:normal}.r.l{opacity:.55}.g{display:flex;gap:8px;margin-top:12px}.g .b{flex:1;padding:8px 4px}.vuoto{font-size:11px;color:#8e93a3;padding:14px 0 4px;margin:0}';
  var CSS_PAG = BASE + '.w{max-width:1192px;margin:0 auto;padding:18px;background:#0d0e10;border-radius:10px}' +
    '.cima{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin-bottom:16px}.cima h1{font:700 24px Cinzel,serif;color:#d6d6d7;margin:0;flex:1 1 auto;letter-spacing:.5px}' +
    '.fl{display:flex;flex-wrap:wrap;gap:8px 20px;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid #26282d;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:#8e93a3}.fl button{padding:3px 0;border-bottom:1px solid transparent}.fl button:hover{color:#d6d6d7}.fl .on{color:#fff;border-color:#9a1e24}' +
    '.c{background:#16171a;border-radius:6px;margin-bottom:8px;border-left:2px solid #26282d}.c.n{border-left-color:#9a1e24}' +
    '.h{display:grid;grid-template-columns:44px 1fr auto;gap:16px;width:100%;padding:15px 18px;text-align:left;align-items:center;text-transform:none;letter-spacing:0}.h img,.h .na{width:44px;height:44px;border-radius:4px;object-fit:cover;object-position:top;background:#26282d;display:block}' +
    '.h .tt{font-size:17px;margin:5px 0 4px;display:flex;align-items:center;gap:9px}.h:hover .tt{color:#fff}.tx{font:13px/1.5 "Open Sans",sans-serif;color:#aaa}.a .h .tx{display:none}' +
    '.m{font-size:10px;color:#8e93a3;text-align:right;line-height:1.8}.m b{color:#ccc;font-weight:400}' +
    '.co{padding:0 18px 18px 78px}.co .tx{font-size:13.5px;line-height:1.65;color:#bbb;text-align:justify;overflow-wrap:anywhere}.co .tx a{color:#c9ccd6;border-bottom:1px solid #8e93a3}.co .tx mark{background:none;color:#c9ccd6}.co img{max-width:100%}.az{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}' +
    '.vuoto{font:13px "Open Sans",sans-serif;color:#8e93a3;padding:26px 0;text-align:center;margin:0}.vuoto a{color:#ccc;border-bottom:1px solid #9a1e24}' +
    '@media(max-width:640px){.w{padding:12px}.h{grid-template-columns:1fr;gap:6px;padding:13px 14px}.h img,.h .na{display:none}.m{text-align:left}.co{padding:0 14px 14px}}';

  /* ---------- voce nel menu ---------- */
  var voce, tendina, radice;
  function creaMenu() {
    var ul = document.querySelector('.menuwrap ul.left') || document.querySelector('.menuwrap .left');
    if (!ul || document.getElementById('slv-ann-voce')) return;
    var st = document.createElement('style');
    st.textContent = '#slv-ann-voce .slv-n{background:#9a1e24;color:#fff;border-radius:8px;padding:0 5px;margin-left:6px;font-size:9px;line-height:14px;letter-spacing:0}#slv-ann-voce .slv-n:empty{display:none}' +
      '#slv-ann-tend{display:none;position:fixed;z-index:999}#slv-ann-voce:hover #slv-ann-tend,#slv-ann-voce:focus-within #slv-ann-tend{display:block}@media(max-width:768px){#slv-ann-tend{display:none!important}}' +
      /* portafoglio: icona grigia senza tondo rosso, per non sembrare una notifica */
      'body .menuwrap #foxwallet{color:#8e93a3!important;font-weight:400!important;gap:7px}body .menuwrap #foxwallet:hover{color:#d6d6d7!important}' +
      'body .menuwrap #foxwallet::before{content:"\\f555"!important;font:900 12px/20px "Font Awesome 7 Free","Font Awesome 6 Free","Font Awesome 5 Free"!important;background:none!important;color:inherit!important;width:auto!important;border-radius:0!important}';
    document.head.appendChild(st);
    voce = document.createElement('li');
    voce.className = 'menu'; voce.id = 'slv-ann-voce';
    voce.innerHTML = '<a href="' + esc(CFG.pagina) + '">Annunci<span class="slv-n"></span></a><div id="slv-ann-tend"></div>';
    var li = [].slice.call(ul.children), media = li.filter(function (l) { return /^\s*Media/i.test(l.textContent); })[0],
      amm = li.filter(function (l) { return /^\s*Amministrazione/i.test(l.textContent); })[0];
    if (media) media.after(voce); else if (amm) amm.before(voce); else ul.appendChild(voce);
    var h = voce.querySelector('#slv-ann-tend');
    tendina = h.attachShadow({ mode: 'open' });
    tendina.innerHTML = '<style>' + CSS_MENU + '</style><div class="w"></div>';
    tendina.addEventListener('click', function (e) {
      if (e.target.closest('[data-tutti]')) segna(dati.map(function (a) { return a.id; }), true);
    });
    var posto = function () {
      var r = voce.getBoundingClientRect();
      h.style.left = Math.max(4, Math.min(r.left, innerWidth - 340)) + 'px'; h.style.top = r.bottom + 'px';
    };
    voce.addEventListener('mouseenter', posto); voce.addEventListener('focusin', posto);
  }

  /* ---------- pagina ---------- */
  function creaPagina() {
    var el = document.getElementById('slv-annunci');
    if (!el || el.shadowRoot) return;
    radice = el.attachShadow({ mode: 'open' });
    radice.innerHTML = '<style>' + CSS_PAG + '</style><div class="w"><div class="cima"><h1>Annunci role</h1><button class="b" data-tutti>Segna tutti come letti</button>' +
      '<a class="b k i" style="--g:\'\\2b\'" href="/?act=Post&CODE=02&f=' + CFG.sezione + '&t=' + CFG.topic + '">Pubblica un annuncio</a></div><div class="fl"></div><div class="lista"><p class="vuoto">Carico gli annunci…</p></div></div>';
    radice.addEventListener('click', function (e) {
      var x = e.target.closest('[data-f],[data-apri],[data-tutti],[data-segna]');
      if (!x) return;
      if (x.dataset.f) { filtro = x.dataset.f; disegna(); }
      else if (x.dataset.apri) { aperto = aperto === x.dataset.apri ? '' : x.dataset.apri; if (aperto) segna([aperto], true); else disegna(); }
      else if (x.dataset.segna) { var a = x.dataset.segna; if (letti().indexOf(a) > -1) { aperto = ''; segna([a], false); } else segna([a], true); }
      else segna(dati.map(function (a) { return a.id; }), true);
    });
    var daHash = function () {
      var m = location.hash.match(/^#a-(.+)/);
      if (m) { aperto = decodeURIComponent(m[1]); filtro = 'tutti'; segna([aperto], true); }
    };
    addEventListener('hashchange', daHash); daHash();
  }

  function disegna() {
    var l = letti(), nn = dati.filter(function (a) { return nuovo(a, l); }).length;
    if (voce) {
      voce.querySelector('.slv-n').textContent = nn || '';
      var ord = dati.filter(function (a) { return nuovo(a, l); }).concat(dati.filter(function (a) { return !nuovo(a, l); })).slice(0, 5);
      tendina.querySelector('.w').innerHTML = (ord.map(function (a) {
        return '<a class="r' + (nuovo(a, l) ? '' : ' l') + '" href="' + esc(CFG.pagina) + '#a-' + encodeURIComponent(a.id) + '"><span><span class="tp i t-' + a.tipo + '">' + TIPI[a.tipo].n + '</span><div class="tt">' + esc(a.titolo) + '</div></span>' + (nuovo(a, l) ? '<span class="pt"></span>' : '') + '</a>';
      }).join('') || '<p class="vuoto">Nessun annuncio aperto.</p>') +
        '<div class="g">' + (nn ? '<button class="b" data-tutti>Segna letti</button>' : '') + '<a class="b k" href="' + esc(CFG.pagina) + '">Vedi tutti</a></div>';
    }
    if (!radice) return;
    var conta = function (k) { return dati.filter(function (a) { return a.tipo === k; }).length; };
    var fl = [['tutti', 'Tutti', dati.length], ['nuovi', 'Non letti', nn]].concat(Object.keys(TIPI).map(function (k) { return [k, TIPI[k].p, conta(k)]; }));
    radice.querySelector('.fl').innerHTML = fl.map(function (f) { return '<button data-f="' + f[0] + '" class="' + (filtro === f[0] ? 'on' : '') + '">' + f[1] + ' ' + f[2] + '</button>'; }).join('');
    radice.querySelector('.cima [data-tutti]').style.visibility = nn ? '' : 'hidden';
    var v = dati.filter(function (a) { return filtro === 'tutti' || (filtro === 'nuovi' ? nuovo(a, l) || a.id === aperto : a.tipo === filtro); });
    radice.querySelector('.lista').innerHTML = v.map(function (a) {
      var n = nuovo(a, l), ap = a.id === aperto;
      return '<div class="c' + (n ? ' n' : '') + (ap ? ' a' : '') + '"><button class="h" data-apri="' + esc(a.id) + '" aria-expanded="' + ap + '">' +
        (a.avatar ? '<img src="' + esc(a.avatar) + '" alt="">' : '<span class="na"></span>') +
        '<span><span class="tp i t-' + a.tipo + '">' + TIPI[a.tipo].n + '</span><div class="tt">' + esc(a.titolo) + (n ? '<span class="pt" title="Non letto"></span>' : '') + '</div><div class="tx">' + esc(a.testo) + '</div></span>' +
        '<span class="m"><b>' + esc(a.autore) + '</b><br>' + esc(a.data) + '</span></button>' +
        (ap ? '<div class="co"><div class="tx">' + a.html + '</div><div class="az">' +
          (mio(a) ? '<a class="b k" href="/?act=Post&CODE=08&f=' + CFG.sezione + '&t=' + CFG.topic + '&p=' + a.pid + '">Modifica o chiudi</a>'
            : (a.mid ? '<a class="b k" href="/?act=Msg&CODE=04&MID=' + a.mid + '">Scrivi un MP</a>' : '')) +
          '<a class="b" href="/?t=' + CFG.topic + (a.st ? '&st=' + a.st : '') + '#entry' + a.pid + '">Vai al post</a>' +
          (mio(a) ? '' : '<button class="b" data-segna="' + esc(a.id) + '">Segna come non letto</button>') + '</div></div>' : '') + '</div>';
    }).join('') || '<p class="vuoto">' + (filtro === 'nuovi' ? 'Hai letto tutti gli annunci.' : 'Nessun annuncio aperto.') + '</p>';
  }

  function via() {
    creaMenu(); creaPagina();
    addEventListener('storage', function (e) { if (e.key === K_LETTI) disegna(); });
    var qui = new RegExp('[?&]t=' + CFG.topic + '(&|#|$)').test(location.href);
    var parti = function () { carica(qui || !!radice); };
    if (radice) parti(); else if (window.requestIdleCallback) requestIdleCallback(parti, { timeout: 3000 }); else setTimeout(parti, 800);
  }
  window.slvAnnunci = { aggiorna: function () { return carica(true); }, estrai: estrai };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', via); else via();
})();
