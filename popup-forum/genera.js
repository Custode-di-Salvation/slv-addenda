/* Genera indice.json e testi/*.json per descrizioni.js.
   A ogni build l'Addenda li scrive in _site/descrizioni/ (vedi eleventy.config.js).
   Per aggiornare la copia di riserva: npm run build && node popup-forum/genera.js
   Addenda: specie.json, abilità, pagine di riti e sigilli già compilate in _site.
   Forum: negozio.json, copia di riserva: sul forum principale oggetti e doni sono letti dal vivo. */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { parseDocument, DomUtils: D } = require('htmlparser2');
const radice = path.resolve(__dirname, '..'), qui = __dirname;
const SITO = 'https://slv-addenda.netlify.app', FORUM = 'https://salvation.forumcommunity.net';
const leggi = (f) => JSON.parse(fs.readFileSync(path.join(radice, f), 'utf8'));

function genera(sito, uscita) {
const indice = [], testi = {};

const VUOTE = new Set('il lo la i gli le l un uno una di a da in con su per tra fra e ed o del dello della dei degli delle dell al allo alla ai agli alle all dal dalla dall nel nello nella nell sul sulla sull'.split(' '));
const significative = (n) => (n.match(/[\p{L}\p{N}\p{M}]+/gu) || []).filter((p) => !VUOTE.has(p.toLowerCase())).length;

// senzaQuadre: 0 = mai, 1 = solo nel quest code, 2 = in tutto il post.
// I nomi con una sola parola significativa richiedono sempre le quadre.
function aggiungi(gruppo, nome, cat, voce, senzaQuadre = 2) {
  const nomi = [nome];
  const base = nome.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (base && base !== nome) nomi.push(base);
  if (nome.includes(' / ')) nomi.push(...nome.split(' / ').map((x) => x.trim()).filter((x) => significative(x) > 1));
  (testi[gruppo] ||= []).push(voce);
  indice.push([nomi, cat, gruppo, testi[gruppo].length - 1, significative(base) > 1 ? senzaQuadre : 0]);
}
const TIENI = /^(step-list|step-item|step-number|step-content|latin|translation|fa-.*)$/;
function pulisci(nodi) {
  for (const n of D.findAll((x) => true, nodi)) {
    if (n.name === 'script' || n.name === 'style') { D.removeElement(n); continue; }
    const a = {};
    if (n.attribs.class) {
      const c = n.attribs.class.split(/\s+/).filter((x) => TIENI.test(x)).join(' ');
      if (c) a.class = c;
    }
    if (n.attribs.href && !n.attribs.href.startsWith('#')) {
      a.href = new URL(n.attribs.href, SITO).href; a.target = '_blank'; a.rel = 'noopener';
    }
    if (n.name === 'img') { a.src = new URL(n.attribs.src, SITO).href; a.alt = n.attribs.alt || ''; }
    if (n.name === 'td' || n.name === 'th') for (const k of ['colspan', 'rowspan']) if (n.attribs[k]) a[k] = n.attribs[k];
    n.attribs = a;
  }
  return nodi;
}
// L'icona dell'energia diventa testo: sulla versione mobile del forum quel carattere non c'è.
const html = (s) => {
  const d = parseDocument(String(s).replace(/<i class="[^"]*fa-bolt[^"]*"[^>]*>\s*<\/i>/g, 'energia')); pulisci(d.children);
  return D.getOuterHTML(d.children, { decodeEntities: true, encodeEntities: 'utf8' })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&apos;/g, "'")
    .replace(/<span>([^<]*)<\/span>/g, '$1').replace(/\s+/g, ' ').trim();
};
const haClasse = (c) => (n) => n.attribs?.class?.split(/\s+/).includes(c);

for (const sp of leggi('src/_data/specie.json')) {
  if (sp.inRevisione) continue;
  for (const [campo, tipo] of [['poteri', 'Potere'], ['caratteristiche', 'Caratteristica'], ['avversioni', 'Avversione']]) {
    for (const v of sp[campo] || []) {
      const s = {};
      if (v.requisito) s.requisito = html(v.requisito);
      for (const [k, x] of Object.entries(v.stats || {})) if (x) s[k === 'abilita' ? 'abilità' : k] = html(x);
      aggiungi(sp.slug, v.nome, `${sp.nome} · ${tipo}`, {
        s, d: html([v.body, ...(v.lore || []), ...(v.mech || [])].filter(Boolean).join('')), u: `${SITO}/specie/${sp.slug}/#${v.id}`,
      }, campo === 'poteri' ? 2 : 1);
    }
  }
}

const sorgente = fs.readFileSync(path.join(radice, 'src/abilita/index.njk'), 'utf8');
const abilita = vm.runInNewContext(`(${sorgente.match(/const\s+skills\s*=\s*(\[[\s\S]*?\n\s*\]);/)[1]})`);
for (const a of abilita) {
  const nome = a.name.replace(/\*/g, '').trim(), e = a.examples || {};
  const slug = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const es = [['Senza tiro', e.noRoll], ['Con tiro', e.rollRequired], ['Sequenze', e.sequences]].filter((x) => x[1]);
  aggiungi('abilita', nome, a.type === 'tratti' ? 'Tratto' : 'Abilità', {
    s: {}, d: html(`<p>${a.description}</p>` + (es.length ? `<ul>${es.map(([t, x]) => `<li><strong>${t}:</strong> ${x}</li>`).join('')}</ul>` : '')),
    u: `${SITO}/abilita/#abilita-${slug}`,
  }, 0);
}

function pagine(cartella, livelli, gruppo, tipo) {
  const base = path.join(sito, cartella);
  for (const f of fs.readdirSync(base, { recursive: true }).sort()) {
    if (path.basename(f) !== 'index.html') continue;
    const doc = parseDocument(fs.readFileSync(path.join(base, f), 'utf8'));
    const main = D.findOne((n) => n.name === 'main', doc.children, true);
    const testa = D.findOne(haClasse('ritual-page-header'), [main], true);
    const sezioni = D.findAll((n) => n.name === 'section' && haClasse('prose')(n), [main]);
    if (!testa || !sezioni.length) continue;
    const titolo = D.textContent(D.findOne((n) => n.name === 'h1', [testa], true)).trim();
    const riga = D.findOne(haClasse('ritual-byline'), [testa], true);
    const s = {};
    for (const r of D.findAll(haClasse('ritual-stat'), [main])) {
      const [dt, dd] = ['dt', 'dd'].map((t) => D.findOne((n) => n.name === t, [r], true));
      s[D.textContent(dt).trim().toLowerCase()] = html(D.getInnerHTML(dd));
    }
    const badge = D.findOne(haClasse('rarity-badge'), [testa], true);
    if (badge && !s['rarità']) s['rarità'] = D.textContent(badge).trim();
    aggiungi(gruppo, titolo, `${tipo} · ${D.textContent(riga).trim()}`, {
      s, d: html(sezioni.map((x) => D.getInnerHTML(x)).join('')), u: `${SITO}/${cartella}/${path.dirname(f).split(path.sep).join('/')}/`,
    });
  }
}
pagine('rituaria-dogmatica', 3, 'riti', 'Rito');
pagine('sigilli', 3, 'sigilli', 'Sigillo');

const neg = leggi('popup-forum/negozio.json');
for (const o of neg.ogg) {
  let r = o.r.replace(/\s*-\s*\+\s*$/, '');
  const s = {}, costo = r.match(/(\d[\d.]*) \$$/);
  if (costo) r = r.slice(0, costo.index).trim();
  const m = r.match(/^(.*?)\s*((?:fascia|condizione|effetto)\b.*)?$/);
  if (m[1]) s.portata = html(m[1].replace('<', '&lt;'));
  if (m[2]) s[m[2].startsWith('fascia') ? 'danno' : 'effetto'] = html(m[2]);
  if (costo) s.costo = `${costo[1]} $`;
  aggiungi('oggetti', o.n, `Negozio · ${o.c}`, { s, d: html(o.d), u: `${FORUM}/?pag=emporio` });
}
for (const o of neg.doni) {
  const s = { 'punti anomalia': String(o.anom) };
  if (o.bolt) s.energia = String(o.bolt);
  aggiungi('doni', o.name, 'Dono di Salvation', { s, d: o.description.split('\n').map((p) => `<p>${html(p)}</p>`).join(''), u: `${FORUM}/?pag=negoziodoni` }, 1);
}

// Stessa voce con lo stesso testo in più specie: un solo riquadro con tutte le specie.
const viste = new Map();
for (const v of [...indice]) {
  const k = v[0][0] + JSON.stringify([testi[v[2]][v[3]].s, testi[v[2]][v[3]].d]), p = viste.get(k);
  if (!p) { viste.set(k, v); continue; }
  const [specie, tipo] = v[1].split(' · ');
  p[1] = p[1].replace(` · ${tipo}`, `, ${specie} · ${tipo}`);
  indice.splice(indice.indexOf(v), 1);
}

fs.rmSync(path.join(uscita, 'testi'), { recursive: true, force: true });
fs.mkdirSync(path.join(uscita, 'testi'), { recursive: true });
for (const [g, v] of Object.entries(testi)) fs.writeFileSync(path.join(uscita, 'testi', `${g}.json`), JSON.stringify(v));
fs.writeFileSync(path.join(uscita, 'indice.json'), JSON.stringify(indice));
const conta = {}; for (const v of indice) conta[v[2]] = (conta[v[2]] || 0) + 1;
console.log(indice.length, 'voci', conta);
}

module.exports = genera;
if (require.main === module) genera(path.join(radice, '_site'), qui);
