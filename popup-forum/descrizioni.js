/* Descrizioni al passaggio del mouse.
   - nel testo dei post (o nell'ambito in data-ambito) riconosce i nomi dell'indice;
   - nel quest code bastano i nomi di più parole; quelli di una parola, le abilità e i tratti vogliono le [quadre];
   - fuori dal quest code vogliono le quadre anche caratteristiche, avversioni e doni;
   - fra quadre sono ammessi livello e specializzazione: [Mirare 3], [Manualità: elettronica].
   data-escludi aggiunge elementi in cui non cercare.
   Fonti: elenco generato dall'Addenda a ogni pubblicazione; sul forum principale oggetti e doni
   sono letti dalle pagine del negozio. La copia accanto a questo file serve solo se una fonte non risponde. */
(function () {
  'use strict';
  if (window.slvDescrizioni) return;
  window.slvDescrizioni = true;
  var script = document.currentScript;
  var AMBITO = script.getAttribute('data-ambito') || '.post table.color, .quest-code';
  var ESCLUSI = 'a,button,script,style,textarea,input,select,pre,code,.code,.slv-voce,.slv-box' + (script.getAttribute('data-escludi') ? ',' + script.getAttribute('data-escludi') : '');
  var COPIA = script.src.replace(/[^\/]*$/, ''), ADDENDA = /\/descrizioni\/$/.test(COPIA) ? COPIA : 'https://slv-addenda.netlify.app/descrizioni/';
  var FORUM = 'https://salvation.forumcommunity.net', DURATA = 10 * 60 * 1000;
  var BASE = ADDENDA, testi = {}, voci = [];
  var perNome = new Map(), frasi = [], box, attivo = null, bloccato = false, tApri, tChiudi;

  // Un carattere in ingresso produce 0 o più caratteri: "dove" riporta alla posizione originale.
  function norma(testo) {
    var out = '', dove = [];
    for (var i = 0; i < testo.length; i++) {
      var c = testo[i].normalize('NFD').replace(/[\u0300-\u036f\u02be\u02bf\u00ad]/g, '').toLowerCase()
        .replace(/[\u2018\u2019\u02bc`\u00b4]/g, "'").replace(/\s/g, ' ');
      if (c === ' ' && out.slice(-1) === ' ') continue;
      for (var j = 0; j < c.length; j++) { out += c[j]; dove.push(i); }
    }
    dove.push(testo.length);
    return { t: out, dove: dove };
  }
  // Nell'Addenda la pagina di una voce non rimanda a sé stessa.
  var h1 = ADDENDA === COPIA && document.querySelector('h1'), PROPRIO = h1 ? chiave(h1.textContent) : '';
  function chiave(s) { return norma(s).t.trim(); }
  function cerca(s) {
    var k = chiave(s);
    if (perNome.has(k)) return k;
    k = k.replace(/\s*(?:[+\-\u2013,(]\s*)?(?:lv|lvl|liv|livello)?\.?\s*[+]?\d+\s*\)?$/, '');
    if (perNome.has(k)) return k;
    k = k.split(':')[0].trim();
    return perNome.has(k) ? k : null;
  }

  function trova(testo, frase) {
    var n = norma(testo), esiti = [], m;
    var quadre = /\[([^\[\]]{2,90})\]/g;
    while ((m = quadre.exec(n.t))) {
      var k = cerca(m[1]);
      if (k) esiti.push([n.dove[m.index], n.dove[m.index + m[0].length - 1] + 1, k]);
    }
    if (frase) {
      frase.lastIndex = 0;
      while ((m = frase.exec(n.t))) {
        var da = m.index + m[1].length, a = da + m[2].length;
        var x = n.dove[da], y = n.dove[a - 1] + 1;
        frase.lastIndex = a;
        if (!esiti.some(function (e) { return x < e[1] && y > e[0]; })) esiti.push([x, y, m[2]]);
      }
    }
    return esiti.sort(function (p, q) { return p[0] - q[0]; });
  }

  function segna(radice) {
    var w = document.createTreeWalker(radice, NodeFilter.SHOW_TEXT, null), nodi = [], n;
    while ((n = w.nextNode())) {
      if (n.nodeValue.trim().length > 1 &&
        !n.parentElement.closest(ESCLUSI)) nodi.push(n);
    }
    nodi.forEach(function (nodo) {
      var testo = nodo.nodeValue, esiti = trova(testo, frasi[nodo.parentElement.closest('.quest-code') ? 1 : 2]);
      if (PROPRIO) esiti = esiti.filter(function (e) { return e[2] !== PROPRIO; });
      if (!esiti.length) return;
      var f = document.createDocumentFragment(), p = 0;
      esiti.forEach(function (e) {
        f.append(testo.slice(p, e[0]));
        var s = document.createElement('span');
        s.className = 'slv-voce'; s.tabIndex = 0; s.setAttribute('role', 'button');
        s.setAttribute('aria-haspopup', 'dialog'); s.dataset.voce = e[2];
        s.textContent = testo.slice(e[0], e[1]);
        f.append(s); p = e[1];
      });
      f.append(testo.slice(p));
      // Nei contenitori flex (es. il titolo dell'azione) i pezzi sciolti perderebbero gli spazi.
      if (/flex|grid/.test(getComputedStyle(nodo.parentElement).display)) {
        var unico = document.createElement('span'); unico.append(f); f = unico;
      }
      nodo.replaceWith(f);
    });
  }

  function crea(tag, classe, testo) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo) e.textContent = testo;
    return e;
  }
  function carica(gruppo) {
    if (!testi[gruppo]) {
      testi[gruppo] = fetch(BASE + 'testi/' + gruppo + '.json').then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      });
      testi[gruppo].catch(function () { delete testi[gruppo]; });
    }
    return testi[gruppo];
  }
  function riempi(parte, v) {
    var st = Object.keys(v.s || {});
    if (st.length) {
      var dl = crea('dl', 'slv-dati');
      st.forEach(function (k) {
        var r = crea('div'), dd = crea('dd');
        dd.innerHTML = v.s[k]; r.append(crea('dt', '', k), dd); dl.append(r);
      });
      parte.append(dl);
    }
    var d = crea('div', 'slv-testo'); d.lang = 'it'; d.innerHTML = v.d; parte.append(d);
    var a = crea('a', 'slv-link', 'Apri la pagina'); a.href = v.u; a.target = '_blank'; a.rel = 'noopener';
    parte.append(a);
  }
  function apri(span, fisso) {
    clearTimeout(tChiudi); clearTimeout(tApri);
    if (attivo === span && !box.hidden) { bloccato = bloccato || fisso; return; }
    attivo = span; bloccato = !!fisso;
    box.textContent = '';
    var x = crea('button', 'slv-x', '\u00d7');
    x.type = 'button'; x.setAttribute('aria-label', 'Chiudi'); x.addEventListener('click', chiudi);
    var corpo = crea('div', 'slv-corpo');
    (perNome.get(span.dataset.voce) || []).forEach(function (v) {
      var parte = crea('div', 'slv-parte'), attesa = crea('div', 'slv-attesa', 'Carico la descrizione\u2026');
      parte.append(crea('div', 'slv-cat', v[1]), crea('div', 'slv-nome', v[0][0]), attesa);
      corpo.append(parte);
      carica(v[2]).then(function (t) { attesa.remove(); riempi(parte, t[v[3]]); }, function () {
        attesa.textContent = 'Descrizione non disponibile, riprova.';
      }).then(function () { if (attivo === span) posiziona(); });
    });
    box.append(x, corpo);
    box.setAttribute('aria-label', span.textContent);
    box.hidden = false;
    posiziona();
  }
  function posiziona() {
    if (box.hidden || !attivo) return;
    var r = attivo.getClientRects()[0] || attivo.getBoundingClientRect(), m = 10;
    var W = document.documentElement.clientWidth, H = window.innerHeight;
    var sotto = H - r.bottom - m * 2, sopra = r.top - m * 2, giu = sotto >= 320 || sotto >= sopra;
    box.style.maxHeight = Math.max(160, Math.min(460, giu ? sotto : sopra)) + 'px';
    box.style.left = Math.max(m, Math.min(r.left, W - box.offsetWidth - m)) + 'px';
    box.style.top = Math.max(m, giu ? r.bottom + 6 : r.top - box.offsetHeight - 6) + 'px';
  }
  function chiudi() { clearTimeout(tApri); box.hidden = true; attivo = null; bloccato = false; }
  function traPoco() { clearTimeout(tChiudi); if (!bloccato) tChiudi = setTimeout(chiudi, 250); }
  function voce(e) { return e.target.closest && e.target.closest('.slv-voce'); }

  function eventi() {
    document.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var s = voce(e);
      if (s) {
        clearTimeout(tChiudi); clearTimeout(tApri);
        (perNome.get(s.dataset.voce) || []).forEach(function (v) { carica(v[2]); });
        if (s !== attivo) tApri = setTimeout(function () { apri(s); }, 150);
      } else if (box.contains(e.target)) { clearTimeout(tChiudi); clearTimeout(tApri); }
    });
    document.addEventListener('pointerout', function (e) {
      if (e.pointerType === 'touch') return;
      if (voce(e) || box.contains(e.target)) { clearTimeout(tApri); traPoco(); }
    });
    // In cattura: dentro un <summary> il clic deve aprire la descrizione, non la tendina.
    document.addEventListener('click', function (e) {
      var s = voce(e);
      if (s) { e.preventDefault(); e.stopPropagation(); apri(s, true); }
      else if (!box.hidden && !box.contains(e.target)) chiudi();
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !box.hidden) chiudi();
      var s = voce(e);
      if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); apri(s, true); }
    });
    window.addEventListener('scroll', function (e) { if (!box.contains(e.target)) posiziona(); }, true);
    window.addEventListener('resize', posiziona);
  }

  var CSS = '.slv-voce{border-bottom:1px dotted #8e93a3;cursor:help}.slv-voce:hover,.slv-voce:focus-visible{color:#9a1e24;outline:0}' +
    '.slv-box{position:fixed;z-index:99999;box-sizing:border-box;width:min(440px,calc(100vw - 20px));display:flex;flex-direction:column;background:#131417;color:#c9c9cd;border:1px solid rgba(255,255,255,.12);border-top:2px solid #9a1e24;border-radius:4px;box-shadow:0 14px 40px rgba(0,0,0,.65);font:13px/1.6 "Open Sans",sans-serif;text-align:left;letter-spacing:0;text-transform:none}' +
    '.slv-box[hidden]{display:none}.slv-corpo{overflow-y:auto;overscroll-behavior:contain;padding:16px 18px}' +
    '.slv-x{position:absolute;top:6px;right:12px;width:28px;height:28px;padding:0;border:0;background:#131417;color:#aaaaaf;font-size:20px;line-height:1;cursor:pointer}.slv-x:hover{color:#fff}' +
    '.slv-cat{font:10px/1.4 "DM Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#95959f;padding-right:30px}' +
    '.slv-nome{font:600 20px/1.3 Cinzel,Georgia,serif;color:#e4e4e5;margin:2px 0 12px;padding-right:30px}' +
    '.slv-dati{margin:0 0 12px;padding:8px 0;border:solid rgba(255,255,255,.1);border-width:1px 0}.slv-dati>div{display:flex;gap:10px}.slv-dati dt{flex:0 0 96px;color:#95959f;font-weight:400}.slv-dati dt::first-letter{text-transform:uppercase}.slv-dati dd{margin:0;color:#e4e4e5}' +
    '.slv-testo{text-align:justify;hyphens:auto}.slv-testo p{margin:0 0 10px}.slv-testo ul,.slv-testo ol{margin:0 0 10px;padding-left:20px}.slv-testo li{position:relative;margin-bottom:6px}.slv-testo ul{list-style:none}.slv-testo ul>li::before{content:"\\25b8";color:#9a1e24;position:absolute;left:-20px}.slv-testo h2,.slv-testo h3,.slv-testo h4{font:600 14px/1.4 Cinzel,Georgia,serif;color:#9a1e24;text-align:left;margin:16px 0 6px;padding:0}.slv-testo h4{color:#e4e4e5}.slv-testo a{color:#9a1e24;text-decoration:underline}.slv-testo img{max-width:100%;height:auto}.slv-testo table{display:block;overflow-x:auto}.slv-testo .step-item{display:flex;gap:10px}.slv-testo .step-number{color:#9a1e24;font-weight:700}.slv-testo .step-content{flex:1;min-width:0}.slv-testo .latin{font-style:italic}.slv-attesa{color:#95959f}.slv-parte+.slv-parte{margin-top:18px;padding-top:16px;border-top:1px solid rgba(255,255,255,.1)}.slv-testo strong,.slv-testo b{color:#e4e4e5}' +
    '.slv-link{display:inline-block;margin:10px 0 4px;color:#9a1e24;text-decoration:underline}';

  function elenco(base) {
    return fetch(base + 'indice.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function indicizza() {
    var libere = { 1: new Set(), 2: new Set() };
    perNome = new Map();
    voci.forEach(function (v) {
      v[0].forEach(function (nome) {
        var k = chiave(nome);
        if (!perNome.has(k)) perNome.set(k, []);
        if (perNome.get(k).indexOf(v) < 0) perNome.get(k).push(v);
        if (v[4]) libere[1].add(k);
        if (v[4] === 2) libere[2].add(k);
      });
    });
    // frasi[1] vale nel quest code, frasi[2] nel resto del post.
    [1, 2].forEach(function (dove) {
      var nomi = Array.from(libere[dove]).sort(function (a, b) { return b.length - a.length; })
        .map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
      frasi[dove] = nomi.length ? new RegExp('(^|[^\\p{L}\\p{N}])(' + nomi.join('|') + ')(?![\\p{L}\\p{N}])', 'gu') : null;
    });
  }

  // --- Negozio e doni letti dal forum. Stesse regole di genera.js. ---
  var VUOTE = ' il lo la i gli le l un uno una di a da in con su per tra fra e ed o del dello della dei degli delle dell al allo alla ai agli alle all dal dalla dall nel nello nella nell sul sulla sull ';
  function significative(n) {
    return (n.match(/[\p{L}\p{N}\p{M}]+/gu) || []).filter(function (p) { return VUOTE.indexOf(' ' + p.toLowerCase() + ' ') < 0; }).length;
  }
  function nomiDi(nome) {
    var nomi = [nome], base = nome.replace(/\s*\([^)]*\)\s*$/, '').trim();
    if (base && base !== nome) nomi.push(base);
    if (nome.indexOf(' / ') > 0) nome.split(' / ').forEach(function (x) { if (significative(x) > 1) nomi.push(x.trim()); });
    return { nomi: nomi, piuParole: significative(base) > 1 };
  }
  function testoSicuro(t) { var d = document.createElement('div'); d.textContent = t; return d.innerHTML; }
  // Restano solo i tag di formattazione, senza attributi.
  function pulito(nodo) {
    return Array.from(nodo.childNodes).map(function (n) {
      if (n.nodeType === 3) return testoSicuro(n.nodeValue);
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return '';
      var t = n.tagName.toLowerCase();
      if (t === 'br') return '<br>';
      return /^(b|strong|i|em|u|p|ul|ol|li)$/.test(t) ? '<' + t + '>' + pulito(n) + '</' + t + '>' : pulito(n);
    }).join('').replace(/\s+/g, ' ');
  }
  function leggiDoni() {
    return fetch('/?pag=negoziodoni').then(function (r) { return r.text(); }).then(function (h) {
      return JSON.parse(h.match(/const catalog=(\[[\s\S]*?\}\]);?/)[1]).map(function (o) {
        var s = { 'punti anomalia': String(o.anom) };
        if (o.bolt) s.energia = String(o.bolt);
        return { n: o.name, c: 'Dono di Salvation', s: s, u: FORUM + '/?pag=negoziodoni',
          d: o.description.split('\n').map(function (p) { return '<p>' + testoSicuro(p) + '</p>'; }).join('') };
      });
    });
  }
  function oggetto(e) {
    var titolo = e.querySelector('.es-item-title'), desc = e.querySelector('.es-item-description'), s = {}, pezzi = [], n;
    var w = document.createTreeWalker(e, 4);
    while ((n = w.nextNode())) {
      if (n.nodeValue.trim() && !titolo.contains(n) && !desc.contains(n) && !n.parentElement.closest('.es-action-quantity,button,script,style')) pezzi.push(n.nodeValue);
    }
    var r = pezzi.join(' ').replace(/\s+/g, ' ').trim(), costo = r.match(/(\d[\d.]*) ?\$$/);
    if (costo) r = r.slice(0, costo.index).trim();
    var m = r.match(/^(.*?)\s*((?:fascia|condizione|effetto)\b.*)?$/);
    if (m && m[1]) s.portata = testoSicuro(m[1]);
    if (m && m[2]) s[m[2].indexOf('fascia') ? 'effetto' : 'danno'] = testoSicuro(m[2]);
    if (costo) s.costo = costo[1] + ' $';
    return { n: titolo.textContent.trim(), c: 'Negozio \u00b7 ' + e.getAttribute('data-cat'), s: s, d: pulito(desc).trim(), u: FORUM + '/?pag=shop' };
  }
  // Il negozio disegna gli oggetti con uno script: si apre la pagina in un riquadro nascosto e si legge quando è completa.
  function leggiOggetti() {
    return new Promise(function (ok, no) {
      var f = document.createElement('iframe'), prima = 0, inizio = Date.now();
      f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
      f.style.cssText = 'position:fixed;left:-9999px;top:0;width:1200px;height:800px;visibility:hidden;border:0';
      f.src = '/?pag=shop';
      document.body.append(f);
      var giro = setInterval(function () {
        var trovati = [], esito;
        try {
          trovati = Array.from(f.contentDocument.querySelectorAll('.es-item-details:not(.shop-ghost-card)'));
          if (trovati.length && trovati.length === prima) esito = trovati.map(oggetto);
          prima = trovati.length;
        } catch (e) { clearInterval(giro); f.remove(); no(e); return; }
        if (esito) { clearInterval(giro); f.remove(); ok(esito); }
        else if (Date.now() - inizio > 25000) { clearInterval(giro); f.remove(); no(new Error('negozio non letto')); }
      }, 1500);
    });
  }
  function sostituisci(gruppo, lista, dopo) {
    if (!lista.length) return;
    testi[gruppo] = Promise.resolve(lista);
    voci = voci.filter(function (v) { return v[2] !== gruppo; }).concat(lista.map(function (o, i) {
      var x = nomiDi(o.n);
      return [x.nomi, o.c, gruppo, i, x.piuParole ? (gruppo === 'doni' ? 1 : 2) : 0];
    }));
    indicizza(); dopo();
  }
  function dalVivo(dopo) {
    if (location.origin !== FORUM || window.top !== window) return;
    [['doni', leggiDoni], ['oggetti', leggiOggetti]].forEach(function (x) {
      var posto = 'slv-descrizioni-' + x[0], salvato = null;
      try { salvato = JSON.parse(localStorage.getItem(posto)); } catch (e) {}
      if (salvato && salvato.v) sostituisci(x[0], salvato.v, dopo);
      if (salvato && Date.now() - salvato.t < DURATA) return;
      x[1]().then(function (v) {
        if (!v.length) return;
        sostituisci(x[0], v, dopo);
        try { localStorage.setItem(posto, JSON.stringify({ t: Date.now(), v: v })); } catch (e) {}
      }).catch(function (e) { console.warn('Descrizioni SLV, fonte non letta:', x[0], e); });
    });
  }

  function avvia() {
    // Se i post arrivano dopo (versione mobile), si parte quando compaiono.
    if (!document.querySelector(AMBITO)) {
      new MutationObserver(function (_, o) {
        if (document.querySelector(AMBITO)) { o.disconnect(); avvia(); }
      }).observe(document.body, { childList: true, subtree: true });
      return;
    }
    elenco(ADDENDA).catch(function () { BASE = COPIA; return elenco(COPIA); }).then(function (tutte) {
      voci = tutte;
      indicizza();
      document.head.append(crea('style', '', CSS));
      box = crea('div', 'slv-box'); box.hidden = true; box.setAttribute('role', 'dialog');
      document.body.append(box);
      eventi();
      function tutti() { document.querySelectorAll(AMBITO).forEach(segna); }
      tutti();
      dalVivo(tutti);
      var t;
      new MutationObserver(function (ms) {
        if (ms.every(function (m) { return box.contains(m.target); })) return;
        clearTimeout(t); t = setTimeout(tutti, 300);
      }).observe(document.body, { childList: true, subtree: true });
    }).catch(function (e) { console.warn('Descrizioni SLV non caricate:', e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia); else avvia();
})();
