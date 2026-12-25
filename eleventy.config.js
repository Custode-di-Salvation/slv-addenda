const nunjucks = require("nunjucks");
const rituaria = require("./src/_data/rituaria.json");
const ritualiFlat = require("./src/_data/ritualiFlat.js");
const sigilli = require("./src/_data/sigilli.json");
const sigilliFlat = require("./src/_data/sigilliFlat.js");
const specie = require("./src/_data/specie.json");

module.exports = function (eleventyConfig) {
  // Keep narrative card headings visible while long bodies scroll.
  eleventyConfig.addFilter("uniformCards", (content) => String(content).replace(
    /(<div class="(?:medium-card|method-card)">\s*<h4\b[^>]*>[\s\S]*?<\/h4>)([\s\S]*?)(<\/div>)/g,
    (_, heading, body, close) => `${heading}<div class="card-scroll-body" tabindex="0" role="region" aria-label="Contenuto del riquadro">${body}</div>${close}`
  ));
  // Copia le cartelle statiche nella build finale
  eleventyConfig.addPassthroughCopy("src/css");
  eleventyConfig.addPassthroughCopy("src/js");
  eleventyConfig.addPassthroughCopy("src/img");

  // Serializza un dato Eleventy in JSON da incollare in uno <script> inline
  eleventyConfig.addFilter("dump", (obj) => JSON.stringify(obj));

  // La scheda indica già la specie; il requisito completo resta nella targhetta.
  eleventyConfig.addFilter("requisitoBreve", (value) => {
    const text = String(value || "").trim();
    const age = text.match(/^Solo per .+? da (.+)$/i);
    if (age) return age[1];
    const angel = text.match(/^Solo per angeli (.+)$/i);
    if (angel) return angel[1][0].toUpperCase() + angel[1].slice(1);
    const moreDeaths = text.match(/^Per riemersi con più di (\d+) morti alle spalle$/i);
    if (moreDeaths) return `Più di ${moreDeaths[1]} morti`;
    const deaths = text.match(/^Per riemersi con almeno (\d+) morti alle spalle$/i);
    if (deaths) return `${deaths[1]}+ morti`;
    const rebirths = text.match(/^Solo dopo almeno (\d+) rigenerazioni completate$/i);
    if (rebirths) return `${rebirths[1]}+ rigenerazioni`;
    return text;
  });

  // Helper per le pagine dei singoli rituali (Rituaria Dogmatica): risalgono
  // l'albero rituaria.json per ricavare nomi/posizione senza doverli ripetere
  // nel front matter di ogni rituale.
  eleventyConfig.addNunjucksGlobal("tipoNomeOf", (slug) => {
    const t = rituaria.find((t) => t.slug === slug);
    return t ? t.nome : "";
  });
  eleventyConfig.addNunjucksGlobal("sottotipoNomeOf", (tipoSlug, sottotipoSlug) => {
    const t = rituaria.find((t) => t.slug === tipoSlug);
    const st = t && t.sottotipi.find((s) => s.slug === sottotipoSlug);
    return st ? st.nome : "";
  });
  eleventyConfig.addNunjucksGlobal("ritualIndex", (tipoSlug, sottotipoSlug, slug) =>
    ritualiFlat.findIndex(
      (r) => r.tipoSlug === tipoSlug && r.sottotipoSlug === sottotipoSlug && r.slug === slug
    )
  );
  eleventyConfig.addNunjucksFilter("breve", (nome) => (nome || "").split(" e ")[0]);

  // Stessi helper, versione Sigilli: risalgono sigilli.json per nomi/badge/posizione.
  eleventyConfig.addNunjucksGlobal("raritaOf", (slug) => sigilli.find((r) => r.slug === slug) || {});
  eleventyConfig.addNunjucksGlobal("categoriaSigilloNomeOf", (raritaSlug, categoriaSlug) => {
    const r = sigilli.find((r) => r.slug === raritaSlug);
    const c = r && r.categorie.find((c) => c.slug === categoriaSlug);
    return c ? c.nome : "";
  });
  eleventyConfig.addNunjucksGlobal("sigilloIndex", (raritaSlug, categoriaSlug, slug) =>
    sigilliFlat.findIndex(
      (s) => s.raritaSlug === raritaSlug && s.categoriaSlug === categoriaSlug && s.slug === slug
    )
  );

  eleventyConfig.on("eleventy.after", require("./scripts/build-search-index.js"));

  // Descrizioni al passaggio del mouse: elenco rigenerato a ogni build, letto anche dal forum.
  eleventyConfig.addPassthroughCopy({ "popup-forum/descrizioni.js": "descrizioni/descrizioni.js" });
  eleventyConfig.on("eleventy.after", ({ dir }) =>
    require("./popup-forum/genera.js")(dir.output, `${dir.output}/descrizioni`));

  // Collezione delle guide di divinazione, nell'ordine dato dal campo "ordine"
  eleventyConfig.addCollection("divinazione", (collectionApi) => {
    return collectionApi
      .getFilteredByGlob("src/divinazione/*.njk")
      .filter((item) => item.data.tags && item.data.tags.includes("metodo-divinazione"))
      .sort((a, b) => a.data.ordine - b.data.ordine);
  });

  // Collezione del Bestiario in ordine alfabetico per nome (sovrascrive l'ordine
  // di default di Eleventy, che altrimenti seguirebbe la data/mtime dei file).
  eleventyConfig.addCollection("bestiario", (collectionApi) => {
    return collectionApi.getFilteredByTag("bestiario").sort((a, b) =>
      (a.data.nome || "").localeCompare(b.data.nome || "", "it", { sensitivity: "base" })
    );
  });

  // Evidenzia a build-time i riferimenti [Tratto]/[Abilità] nelle schede
  // del Bestiario (coerente con /js/skill-ref.js, resiliente al live-reload).
  eleventyConfig.addFilter("skillRefs", (text) =>
    String(text || "").replace(
      /\[([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ' ]*)\]/g,
      '<span class="skill-ref">[$1]</span>'
    )
  );

  // Shortcode per i moduli visivi del Bestiario inclusi dentro il Markdown:
  // compatta gli a-capo tra tag così markdown-it non spezza SVG o CSS grid.
  const bestiarioEnv = new nunjucks.Environment(
    new nunjucks.FileSystemLoader("src/_includes", { noCache: true }),
    { autoescape: false }
  );
  eleventyConfig.addNunjucksShortcode("bestiarioModulo", function (nome, chiave) {
    const ctx = Object.assign({}, this.ctx || {}, { moduloChiave: chiave || "" });
    const rendered = bestiarioEnv.render(`bestiario/${nome}.njk`, ctx);
    const compact = rendered
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/>\s+</g, "><")
      .replace(/\r?\n\s*/g, " ")
      .trim();
    return compact ? `\n\n${compact}\n\n` : "";
  });

  // Helper per le pagine delle Specie: precedente/successiva nell'ordine di specie.json.
  eleventyConfig.addNunjucksGlobal("specieIndex", (slug) => specie.findIndex((s) => s.slug === slug));

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
};
