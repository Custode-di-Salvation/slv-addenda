/* Descrizioni al passaggio del mouse.
   - nel testo dei post (o nell'ambito in data-ambito) riconosce i nomi dell'indice;
   - nel quest code bastano i nomi di più parole; quelli di una parola, le abilità e i tratti vogliono le [quadre];
   - fuori dal quest code vogliono le quadre anche caratteristiche, avversioni e doni;
   - fra quadre sono ammessi livello e specializzazione: [Mirare 3], [Manualità: elettronica].
   data-escludi aggiunge elementi in cui non cercare.
   Fonti: elenco generato dall'Addenda a ogni pubblicazione; oggetti dall'Emporio; doni, sul forum principale,
   dalla loro pagina. La copia accanto a questo file serve solo se una fonte non risponde.
   Nei post valgono anche gli oggetti personalizzati dall'autore del post (profilo, Acquisti > Personalizza). */
(function () {
  'use strict';
  if (window.slvDescrizioni) return;
  window.slvDescrizioni = true;
  var script = document.currentScript;
  var AMBITO = script.getAttribute('data-ambito') || '.post table.color, .quest-code';
  var ESCLUSI = 'a,button,script,style,textarea,input,select,pre,code,.code,.slv-voce,.slv-box' + (script.getAttribute('data-escludi') ? ',' + script.getAttribute('data-escludi') : '');
  var COPIA = script.src.replace(/[^\/]*$/, ''), ADDENDA = /\/descrizioni\/$/.test(COPIA) ? COPIA : 'https://slv-addenda.netlify.app/descrizioni/';
  var FORUM = 'https://salvation.forumcommunity.net', DURATA = 10 * 60 * 1000;
  var EMPORIO = script.getAttribute('data-emporio') || 'https://salvation-portafoglio.salvation-newsboard-bridge.workers.dev/descrizioni/';
  var articoli = new Map(), personali = {};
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
  // Oggetti personalizzati dall'autore del post in cui si trova l'elemento.
  function autore(e) {
    var post = e.closest('.post'), m = post && post.className.match(/(?:^|\s)box_m(\d+)/);
    return m ? m[1] : '';
  }
  function suoi(e) { return personali[autore(e)] || null; }
  function cerca(s, p) {
    var k = chiave(s);
    if (s.includes(':')) {
      var prefix=chiave(s.slice(0,s.lastIndexOf(':')));
      if (perNome.has(prefix) || (p && p.nomi.has(prefix))) return prefix;
    }
    if (perNome.has(k) || (p && p.nomi.has(k))) return k;
    k = k.replace(/\s*(?:[+\-\u2013,(]\s*)?(?:lv|lvl|liv|livello)?\.?\s*[+]?\d+\s*\)?$/, '');
    if (perNome.has(k)) return k;
    k = k.split(':')[0].trim();
    return perNome.has(k) ? k : null;
  }

  // [Oggetto: Nome PG], anche con il solo nome: sceglie la versione di quel PG.
  function sceltoPg(righe, scritto) {
    var i = scritto.lastIndexOf(':'), c = i < 0 ? '' : chiave(scritto.slice(i + 1));
    if (!c) return null;
    var x = righe.find(function (x) { return chiave(x.pg) === c; }) ||
      righe.find(function (x) { return chiave(x.pg).split(/[ '-]/).indexOf(c) >= 0; });
    return x ? x.pg : null;
  }
  function mostraPg(s, pg) {
    s.dataset.pg = pg;
    s.textContent = s.textContent.slice(1, s.textContent.lastIndexOf(':')).trim();
  }
  // Le voci già segnate prima che arrivassero gli oggetti personali.
  function scegliPg() {
    document.querySelectorAll('.post .slv-voce:not([data-pg])').forEach(function (s) {
      var p = suoi(s), t = s.textContent, righe = p && p.nomi.get(s.dataset.voce);
      var pg = righe && /^\[.+:.+\]$/.test(t) ? sceltoPg(righe, t.slice(1, -1)) : null;
      if (pg) mostraPg(s, pg);
    });
  }
  function trova(testo, frase, p) {
    var n = norma(testo), esiti = [], m;
    var quadre = /\[([^\[\]]{2,90})\]/g;
    while ((m = quadre.exec(n.t))) {
      var k = cerca(m[1], p), pg = k && p && p.nomi.has(k) ? sceltoPg(p.nomi.get(k), m[1]) : null;
      if (k) esiti.push([n.dove[m.index], n.dove[m.index + m[0].length - 1] + 1, k, pg]);
    }
    [p && p.frase, frase].forEach(function (frase) {
      if (!frase) return;
      frase.lastIndex = 0;
      while ((m = frase.exec(n.t))) {
        var da = m.index + m[1].length, a = da + m[2].length;
        var x = n.dove[da], y = n.dove[a - 1] + 1;
        frase.lastIndex = a;
        if (!esiti.some(function (e) { return x < e[1] && y > e[0]; })) esiti.push([x, y, m[2]]);
      }
    });
    return esiti.sort(function (p, q) { return p[0] - q[0]; });
  }

  function segna(radice) {
    var w = document.createTreeWalker(radice, NodeFilter.SHOW_TEXT, null), nodi = [], n;
    while ((n = w.nextNode())) {
      if (n.nodeValue.trim().length > 1 &&
        !n.parentElement.closest(ESCLUSI)) nodi.push(n);
    }
    nodi.forEach(function (nodo) {
      var testo = nodo.nodeValue, esiti = trova(testo, frasi[nodo.parentElement.closest('.quest-code') ? 1 : 2], suoi(nodo.parentElement));
      if (PROPRIO) esiti = esiti.filter(function (e) { return e[2] !== PROPRIO; });
      if (!esiti.length) return;
      var f = document.createDocumentFragment(), p = 0;
      esiti.forEach(function (e) {
        f.append(testo.slice(p, e[0]));
        var s = document.createElement('span');
        s.className = 'slv-voce'; s.tabIndex = 0; s.setAttribute('role', 'button');
        s.setAttribute('aria-haspopup', 'dialog'); s.dataset.voce = e[2];
        s.textContent = testo.slice(e[0], e[1]);
        var specifica = /^\[(.+):\s*([^:\]]+)\]$/.exec(s.textContent);
        if (specifica && (perNome.get(e[2])||[]).some(function (v) { return v[5] && v[5].id; }) && autore(nodo.parentElement)) {
          s.dataset.richiesta = specifica[2].trim();
          s.textContent = specifica[1].trim();
        } else if (e[3]) mostraPg(s, e[3]);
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
  }
  function rimando(url) {
    var a = crea('a', 'slv-link', 'Apri \u2197'); a.href = url; a.target = '_blank'; a.rel = 'noopener';
    return a;
  }
  function figura(src) {
    if (!/^https:\/\/i\.imgur\.com\//.test(src || '')) return null;
    var i = crea('img'); i.alt = ''; i.referrerPolicy = 'no-referrer';
    i.addEventListener('error', function () { i.remove(); });
    i.src = src;
    return i;
  }
  // Con l'immagine il rimando sta sopra di essa, a destra; senza, accanto al nome.
  function testata(cat, nome, img, url) {
    var t = crea('div', 'slv-testa'), i = figura(img), f = crea('div', 'slv-foto'), n = crea('div', 'slv-nome', nome);
    var a = url && rimando(url);
    if (i) {
      f.append(i); t.append(f);
      if (a) f.append(a);
      i.addEventListener('error', function () { f.remove(); if (a) n.append(a); });
    } else if (a) n.append(a);
    t.append(crea('div', 'slv-cat', cat), n);
    return t;
  }
  // Le parole dell'utente entrano solo come testo, sotto la descrizione dell'Emporio.
  function personaleTesto(g, text) {
    (text || '').trim().split(/\r?\n/).forEach(function (line) {
      var r = crea('p');
      if (!line.trim()) r.append(crea('br'));
      line.replace(/^[-*] +/, '• ').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).forEach(function (p) {
        if (/^\*\*[^*]+\*\*$/.test(p)) r.append(crea('b','',p.slice(2,-2)));
        else if (/^\*[^*]+\*$/.test(p)) r.append(crea('i','',p.slice(1,-1)));
        else r.append(p);
      });
      g.append(r);
    });
  }
  function aggiunte(parte,x) {
    if (!x.extra && !x.note) return;
    var g = crea('div', 'slv-agg');
    g.append(crea('div','slv-cat',x.pg ? 'Aggiunte di ' + x.pg : 'Aggiunte del giocatore'));
    if (x.extra) personaleTesto(g,x.extra);
    if (x.note) personaleTesto(g,x.note);
    parte.append(g);
  }
  function iscrizioni(parte,x) {
    collegati(parte,'Sigilli incisi',x.sigilli,true);
    collegati(parte,'Atti sovrannaturali',x.atti,true);
  }
  function notaStaff(parte, t, dati) {
    if (!t) return;
    var g = crea('div', 'slv-agg');
    g.append(crea('div','slv-cat','Note tecniche · Staff'));
    if (dati) {
      var valori = [t.gittata && 'Gittata ' + t.gittata,t.fascia && 'Fascia ' + t.fascia,t.utilizzi && 'Utilizzi ' + t.utilizzi].filter(Boolean);
      if (valori.length) g.append(crea('strong','',valori.join(' · ')));
    }
    if (t.testo) personaleTesto(g,t.testo);
    if (!t.testo && !t.link && !dati) g.append(crea('p','','Caratteristiche personalizzate dallo staff.'));
    if (/^https?:\/\//i.test(t.link)) {
      var a = rimando(t.link); a.textContent = 'Apri approvazione ↗'; g.append(a);
    }
    parte.append(g);
  }
  function collegati(parte, titolo, lista, scritta) {
    if (!lista || !lista.length) return;
    var sezione = crea('div', 'slv-agg');
    sezione.append(crea('div', 'slv-cat', titolo));
    lista.forEach(function (voce) {
      var articolo = articoli.get(voce.articolo);
      var riga = crea('details', 'slv-apri'), testa = crea('summary');
      var foto = figura(voce.image || (articolo && articolo.i));
      if (foto) {
        foto.alt = '';
        foto.addEventListener('error', function () { foto.remove(); });
        testa.append(foto);
      }
      testa.append(crea('span', '', voce.nome));
      if (scritta) testa.append(crea('small','',voce.tipo ? voce.tipo+' · '+voce.punto : voce.origine));
      riga.append(testa);
      var testo = crea('div', 'slv-testo');
      testo.lang = 'it';
      // Solo la descrizione del catalogo, già codificata da oggetto().
      if (scritta) {
        personaleTesto(testo,voce.descrizione);
        if (/^https?:\/\//i.test(voce.link)) {
          var link=rimando(voce.link);link.textContent='Apri riferimento ↗';testo.append(link);
        }
      } else if (voce.tecnica && voce.tecnica.modo !== 'integra') testo.textContent = '';
      else if (articolo && articolo.d) testo.innerHTML = articolo.d;
      else testo.textContent = 'Descrizione non disponibile.';
      aggiunte(testo,voce);
      notaStaff(testo, voce.tecnica, true);
      if (!scritta) iscrizioni(testo,voce);
      riga.append(testo);
      testa.addEventListener('click', function () { clearTimeout(tChiudi); bloccato = true; });
      riga.addEventListener('toggle', function () {
        if (!box.contains(riga) || box.hidden) return;
        posiziona();
        var corpo = riga.closest('.slv-corpo');
        if (corpo && riga.open) {
          var y = testa.getBoundingClientRect().top - corpo.getBoundingClientRect().top;
          if (y < 0 || y + riga.offsetHeight > corpo.clientHeight) corpo.scrollTop += y - 8;
        }
      });
      sezione.append(riga);
    });
    parte.append(sezione);
  }
  function personale(x, corta) {
    var a = articoli.get(x.articolo), parte = crea('div', 'slv-parte');
    var cat = a ? a.c.replace('Emporio \u00b7 ', '') + (chiave(a.n) !== chiave(x.nome) ? ' \u00b7 ' + a.n : '') : 'Oggetto personale';
    parte.append(testata(cat, x.nome, x.image || (a && a.i), a && a.u));
    if (x.quantita) parte.append(crea('div','slv-disponibili',x.pg+' · Quantità '+x.quantita+(x.massimo?' · Utilizzi residui '+x.utilizzi+'/'+x.massimo:'')));
    var t = x.tecnica;
    if (a && !corta) {
      var stats = Object.assign({}, a.s);
      if (t && t.gittata) stats.gittata = testoSicuro(t.gittata);
      if (t && t.fascia) stats.danno = 'fascia ' + testoSicuro(t.fascia);
      if (t && t.utilizzi) stats.utilizzi = String(t.utilizzi);
      if (x.massimo) delete stats.utilizzi;
      riempi(parte, {s: stats, d: t && t.modo !== 'integra' ? '' : a.d});
    }
    if (t && t.modo === 'sostituisci') notaStaff(parte, t, !a || corta);
    aggiunte(parte,x);
    if (t && t.modo !== 'sostituisci') notaStaff(parte, t, !a || corta);
    collegati(parte, 'Accessori montati', x.accessori);
    if (x.ghostGun) collegati(parte, 'Modifiche permanenti', [{ nome: 'Ghost Gun', articolo: '062a3fdb-06e1-4ad3-8123-ffc3606bd344' }]);
    iscrizioni(parte,x);
    return parte;
  }
  function apri(span, fisso) {
    clearTimeout(tChiudi); clearTimeout(tApri);
    if (attivo === span && !box.hidden) { bloccato = bloccato || fisso; return; }
    attivo = span; bloccato = !!fisso;
    box.textContent = '';
    var x = crea('button', 'slv-x', '\u00d7');
    x.type = 'button'; x.setAttribute('aria-label', 'Chiudi'); x.addEventListener('click', chiudi);
    var corpo = crea('div', 'slv-corpo');
    var p = suoi(span), miei = p && p.nomi.get(span.dataset.voce) || [];
    // La versione personale prende il posto dello stesso articolo dell'Emporio.
    var basi = (perNome.get(span.dataset.voce) || []).filter(function (v) {
      return !miei.some(function (x) { return v[5] && v[5].id === x.articolo; });
    });
    if (span.dataset.pg) miei = miei.filter(function (x) { return x.pg === span.dataset.pg; });
    var richiesta = span.dataset.richiesta;
    var voceBase = (perNome.get(span.dataset.voce)||[]).find(function (v) { return v[5] && v[5].id; });
    if (richiesta && voceBase && autore(span)) {
      var attesaPg = crea('div','slv-attesa','Carico la scheda…');
      corpo.append(attesaPg);
      var urlPg = EMPORIO+'utenti?id='+autore(span)+'&articolo='+encodeURIComponent(voceBase[5].id)+'&pg='+encodeURIComponent(richiesta);
      leggiJson(urlPg).then(function (r) {
        if (!box.contains(attesaPg)) return;
        if (!r.personali.length) {
          attesaPg.textContent = r.ambiguo ? 'Più personaggi con questo nome. Specifica il nome completo.' : 'Oggetto non trovato per questo PG.';
        } else {
          attesaPg.remove();
          r.personali.forEach(function (x) { corpo.append(personale(x,false)); });
        }
        posiziona();
      }).catch(function () { attesaPg.textContent='Dati non disponibili. Riprova.'; });
      miei=[]; basi=[];
    }
    var pg = miei.map(function (x) { return x.pg; }).filter(function (n, i, l) { return l.indexOf(n) === i; });
    var schede = crea('div', 'slv-pg'), gruppi = pg.map(function (n, i) {
      var g = crea('div', 'slv-gruppo'), b = crea('button', '', n);
      b.type = 'button'; g.hidden = i > 0; b.setAttribute('aria-pressed', String(!i));
      b.addEventListener('click', function () {
        gruppi.forEach(function (h) { h.hidden = h !== g; });
        Array.from(schede.children).forEach(function (c) { c.setAttribute('aria-pressed', String(c === b)); });
        bloccato = true; posiziona();
      });
      miei.forEach(function (x) {
        var a = articoli.get(x.articolo);
        if (x.pg === n) g.append(personale(x, a && a.nascosto && basi.length));
      });
      schede.append(b);
      return g;
    });
    if (pg.length > 1) corpo.append(schede);
    gruppi.forEach(function (g) { corpo.append(g); });
    basi.forEach(function (v) {
      var parte = crea('div', 'slv-parte'), attesa = crea('div', 'slv-attesa', 'Carico la descrizione\u2026');
      parte.append(testata(v[1], v[0][0], v[5] && v[5].i, v[5] && v[5].u), attesa);
      corpo.append(parte);
      carica(v[2]).then(function (t) { attesa.remove(); riempi(parte, t[v[3]]); if (!v[5]) parte.querySelector('.slv-nome').append(rimando(t[v[3]].u)); }, function () {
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

  var CSS = '.slv-disponibili{font-size:12px;margin:6px 0;color:#cedbe3}.slv-box .slv-agg p{margin:0}.slv-box .slv-apri small{color:#adb1bb;font-weight:400}' +
    '.slv-box .slv-apri{margin:4px 0 0;background:#1d1e21;border-radius:4px;text-align:left;overflow-wrap:anywhere}' +
    '.slv-box .slv-apri>summary{display:flex;align-items:center;gap:8px;cursor:pointer;list-style:none;padding:7px 10px;min-height:28px;color:#e4e4e5;font:600 12px/1.35 "Open Sans",sans-serif}' +
    '.slv-apri>summary::-webkit-details-marker{display:none}.slv-apri>summary:after{content:"\\25be";margin-left:auto;color:#aab1bb}.slv-apri[open]>summary:after{transform:rotate(180deg)}' +
    '.slv-box .slv-apri>summary img{width:28px;height:28px;object-fit:contain}.slv-box .slv-apri>.slv-testo{padding:0 10px 10px}.slv-box .slv-apri>.slv-testo p{margin:0}' +
    '.slv-voce{border-bottom:1px dotted #8e93a3;cursor:help}.slv-voce:hover,.slv-voce:focus-visible{color:#9a1e24;outline:0}' +
    '.slv-box{position:fixed;z-index:99999;box-sizing:border-box;width:min(440px,calc(100vw - 20px));display:flex;flex-direction:column;background:#131417;color:#c9c9cd;border:1px solid rgba(255,255,255,.12);border-radius:4px;box-shadow:0 14px 40px rgba(0,0,0,.65);font:13px/1.6 "Open Sans",sans-serif;text-align:left;letter-spacing:0;text-transform:none}' +
    '.slv-box[hidden]{display:none}.slv-corpo{overflow-y:auto;overscroll-behavior:contain;padding:16px 18px}' +
    '.slv-x{position:absolute;z-index:1;border-radius:3px;top:6px;right:12px;width:28px;height:28px;padding:0;border:0;background:#131417;color:#aaaaaf;font-size:20px;line-height:1;cursor:pointer}.slv-x:hover{color:#fff}' +
    '.slv-cat{font:10px/1.4 "DM Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#95959f;padding-right:30px}' +
    '.slv-nome{font:600 20px/1.3 Cinzel,Georgia,serif;color:#e4e4e5;margin:2px 0 12px;padding-right:30px}' +
    '.slv-dati{margin:0 0 12px;padding:8px 0;border:solid rgba(255,255,255,.1);border-width:1px 0}.slv-dati>div{display:flex;gap:10px}.slv-dati dt{flex:0 0 96px;color:#95959f;font-weight:400}.slv-dati dt::first-letter{text-transform:uppercase}.slv-dati dd{margin:0;color:#e4e4e5}' +
    '.slv-testo{text-align:justify;hyphens:auto}.slv-testo p{margin:0 0 10px}.slv-testo ul,.slv-testo ol{margin:0 0 10px;padding-left:20px}.slv-testo li{position:relative;margin-bottom:6px}.slv-testo ul{list-style:none}.slv-testo ul>li::before{content:"\\25b8";color:#9a1e24;position:absolute;left:-20px}.slv-testo h2,.slv-testo h3,.slv-testo h4{font:600 14px/1.4 Cinzel,Georgia,serif;color:#9a1e24;text-align:left;margin:16px 0 6px;padding:0}.slv-testo h4{color:#e4e4e5}.slv-testo a{color:#9a1e24;text-decoration:underline}.slv-testo img{max-width:100%;height:auto}.slv-testo table{display:block;overflow-x:auto}.slv-testo .step-item{display:flex;gap:10px}.slv-testo .step-number{color:#9a1e24;font-weight:700}.slv-testo .step-content{flex:1;min-width:0}.slv-testo .latin{font-style:italic}.slv-attesa{color:#95959f}.slv-parte+.slv-parte{margin-top:18px;padding-top:16px;border-top:1px solid rgba(255,255,255,.1)}.slv-testo strong,.slv-testo b{color:#e4e4e5}' +
    '.slv-testa{margin-bottom:12px}.slv-nome{overflow-wrap:anywhere}.slv-testa .slv-nome{margin-bottom:0}.slv-foto{position:relative;margin:-16px -18px 14px}.slv-foto img{display:block;width:100%;height:200px;object-fit:cover}.slv-gruppo[hidden]{display:none}' +
    '.slv-pg{display:flex;flex-wrap:wrap;gap:6px;margin:0 30px 14px 0}.slv-pg+.slv-gruppo .slv-foto,.slv-gruppo+.slv-gruppo .slv-foto{margin-top:0}.slv-pg button{padding:5px 10px;border:0;border-radius:3px;background:#1f2024;color:#aaaaaf;font:10px/1.4 "DM Mono",monospace;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}.slv-pg button[aria-pressed=true]{background:#9a1e24;color:#fff}' +
    '.slv-agg{margin:14px 0 4px;padding-top:12px;border-top:1px solid rgba(255,255,255,.1);text-align:justify;hyphens:auto;overflow-wrap:anywhere}.slv-agg .slv-cat{color:#b9c9d3;margin-bottom:6px}.slv-agg p{margin:0 0 8px}' +
    '.slv-link{font:10px/1.4 "DM Mono",monospace;letter-spacing:.08em;text-transform:uppercase;text-decoration:none;color:#b9c9d3;white-space:nowrap}.slv-link:hover{color:#fff}.slv-nome .slv-link{margin-left:10px;vertical-align:middle}.slv-foto .slv-link{position:absolute;right:12px;bottom:10px;padding:5px 9px;border-radius:3px;background:rgba(19,20,23,.85)}';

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
    [1, 2].forEach(function (dove) { frasi[dove] = espressione(Array.from(libere[dove])); });
  }
  function espressione(nomi) {
    nomi = nomi.sort(function (a, b) { return b.length - a.length; })
      .map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    return nomi.length ? new RegExp('(^|[^\\p{L}\\p{N}])(' + nomi.join('|') + ')(?![\\p{L}\\p{N}])', 'gu') : null;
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
  // Senza accesso: altrimenti il forum segna l'utente come se stesse guardando il negozio dei doni.
  function leggiDoni() {
    return fetch('/?pag=negoziodoni', { credentials: 'omit' }).then(function (r) { return r.text(); }).then(function (h) {
      return JSON.parse(h.match(/const catalog=(\[[\s\S]*?\}\]);?/)[1]).map(function (o) {
        var s = { 'punti anomalia': String(o.anom) };
        if (o.bolt) s.energia = String(o.bolt);
        return { n: o.name, c: 'Dono di Salvation', s: s, u: FORUM + '/?pag=negoziodoni',
          d: o.description.split('\n').map(function (p) { return '<p>' + testoSicuro(p) + '</p>'; }).join('') };
      });
    });
  }
  function oggetto(o) {
    var s = {}, righe = [];
    o.descrizione.split(/\n+/).forEach(function (r) {
      r = r.trim();
      var m = r.match(/^(Esempi(?: per registrazione)?:\s*.+?)\s{2,}(.+?)\s+fascia\s+(.+)$/i);
      if (m) { s.gittata = testoSicuro(m[2]); s.danno = 'fascia ' + testoSicuro(m[3]); r = m[1]; }
      if (r) righe.push('<p>' + (/^Esempi/.test(r) ? '<i>' + testoSicuro(r) + '</i>' : testoSicuro(r)) + '</p>');
    });
    if (o.utilizzi) s.utilizzi = String(o.utilizzi);
    s.costo = Number(o.costo).toLocaleString('it-IT', { useGrouping: 'always' }) + ' $';
    return { id: o.id, n: o.nome, c: 'Emporio \u00b7 ' + o.categoria, s: s, d: righe.join(''), i: o.image, u: FORUM + '/?pag=emporio',
      nascosto: o.categoria === 'Sigilli e riti rari' }; // questi li descrive già l'Addenda
  }
  function leggiJson(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function leggiOggetti() { return leggiJson(EMPORIO + 'oggetti').then(function (r) { return r.oggetti; }); }
  function usaOggetti(lista, dopo) {
    lista = lista.map(oggetto);
    articoli = new Map(lista.map(function (a) { return [a.id, a]; }));
    Object.keys(personali).forEach(function (u) { if (personali[u]) ordina(personali[u]); });
    scegliPg();
    sostituisci('oggetti', lista.filter(function (a) { return !a.nascosto; }), dopo);
  }
  // Nomi riconosciuti nei post di un utente: quello scelto da lui e quello dell'Emporio.
  function ordina(p) {
    var liberi = [];
    p.nomi = new Map();
    p.righe.forEach(function (x) {
      var a = articoli.get(x.articolo), mio = nomiDi(x.nome);
      var nomi = new Set(mio.nomi.concat(a ? nomiDi(a.n).nomi : []).map(chiave));
      nomi.forEach(function (k) {
        if (!p.nomi.has(k)) p.nomi.set(k, []);
        p.nomi.get(k).push(x);
      });
      if (mio.piuParole) mio.nomi.forEach(function (n) { liberi.push(chiave(n)); });
    });
    p.frase = espressione(liberi);
  }
  function leggiPersonali(dopo) {
    if (!/^https:\/\/(salvation|slv2)\.forumcommunity\.net$/.test(location.origin) || window.top !== window) return;
    var nuovi = [];
    document.querySelectorAll('.post').forEach(function (e) {
      var u = autore(e);
      if (u && !(u in personali)) { personali[u] = null; nuovi.push(u); }
    });
    while (nuovi.length) (function (gruppo) {
      leggiJson(EMPORIO + 'utenti?id=' + gruppo.join(',')).then(function (r) {
        if (!r.personali.length) return;
        r.personali.forEach(function (x) {
          var p = personali[x.utente] || (personali[x.utente] = { righe: [] });
          p.righe.push(x);
        });
        gruppo.forEach(function (u) { if (personali[u]) ordina(personali[u]); });
        scegliPg(); dopo();
      }).catch(function (e) { console.warn('Descrizioni SLV, oggetti personali non letti:', e); });
    })(nuovi.splice(0, 20));
  }
  function sostituisci(gruppo, lista, dopo) {
    if (!lista.length) return;
    testi[gruppo] = Promise.resolve(lista);
    voci = voci.filter(function (v) { return v[2] !== gruppo; }).concat(lista.map(function (o, i) {
      var x = nomiDi(o.n);
      return [x.nomi, o.c, gruppo, i, x.piuParole ? (gruppo === 'doni' ? 1 : 2) : 0, gruppo === 'oggetti' ? o : null];
    }));
    indicizza(); dopo();
  }
  // Ultime 4 di notte passate, ora italiana.
  function ultimeQuattro() {
    var ora = Date.now(), p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(ora).forEach(function (x) { p[x.type] = +x.value; });
    return ora - ((p.hour + 20) % 24 * 3600 + p.minute * 60 + p.second) * 1000;
  }
  // I doni si leggono dal forum una volta al giorno, dalle 4 in poi (se fallisce, si riprova dopo due ore).
  // Gli oggetti arrivano dall'Emporio, che non è una pagina del forum: ogni 10 minuti.
  function dalVivo(dopo) {
    if (window.top !== window) return;
    [['doni', leggiDoni], ['oggetti', leggiOggetti]].forEach(function (x) {
      if (x[0] === 'doni' && location.origin !== FORUM) return;
      var usa = x[0] === 'oggetti' ? usaOggetti : sostituisci.bind(null, 'doni');
      var posto = 'slv-descrizioni-' + x[0] + (x[0] === 'oggetti' ? '-3' : '-2'), salvato = null;
      try { salvato = JSON.parse(localStorage.getItem(posto)); } catch (e) {}
      if (salvato && salvato.v) usa(salvato.v, dopo);
      var errore = 0;
      if (x[0] === 'doni') {
        if (salvato && salvato.v && salvato.t >= ultimeQuattro()) return;
        try { errore = +localStorage.getItem(posto + '-errore') || 0; } catch (e) {}
        if (Date.now() - errore < 72e5) return;
      } else if (salvato && Date.now() - salvato.t < DURATA) return;
      x[1]().then(function (v) {
        if (!v.length) return;
        usa(v, dopo);
        try { localStorage.setItem(posto, JSON.stringify({ t: Date.now(), v: v })); } catch (e) {}
      }).catch(function (e) {
        if (x[0] === 'doni') try { localStorage.setItem(posto + '-errore', Date.now()); } catch (y) {}
        console.warn('Descrizioni SLV, fonte non letta:', x[0], e);
      });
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
      leggiPersonali(tutti);
      var t;
      new MutationObserver(function (ms) {
        if (ms.every(function (m) { return box.contains(m.target); })) return;
        clearTimeout(t); t = setTimeout(function () { tutti(); leggiPersonali(tutti); }, 300);
      }).observe(document.body, { childList: true, subtree: true });
    }).catch(function (e) { console.warn('Descrizioni SLV non caricate:', e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia); else avvia();
})();
