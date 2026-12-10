// Metadati e configurazione condivisa del Bestiario di Salvation.
// Usati dal catalogo (/bestiario/) e dal template della singola creatura
// (src/_includes/creatura.njk) per mantenere coerenti tipologie, icone,
// scale di pericolosità, tratti e il roster ufficiale delle dodici creature.

module.exports = {
  // Le cinque tipologie tradizionali, mantenute sempre visibili nei filtri
  // del catalogo anche quando alcune non hanno ancora schede pubblicate.
  tipologie: [
    { slug: "entita-energetica", label: "Entità energetica", icona: "fa-solid fa-bolt" },
    { slug: "non-morto", label: "Non-morto", icona: "fa-solid fa-skull" },
    { slug: "polimorfo", label: "Polimorfo", icona: "fa-solid fa-masks-theater" },
    { slug: "teriantropo", label: "Teriantropo", icona: "fa-solid fa-paw" },
    { slug: "bestia", label: "Bestia", icona: "fa-solid fa-dragon" },
  ],

  icone: {
    "bestia": "fa-solid fa-dragon",
    "entità energetica": "fa-solid fa-bolt",
    "entita-energetica": "fa-solid fa-bolt",
    "non-morto": "fa-solid fa-skull",
    "polimorfo": "fa-solid fa-masks-theater",
    "teriantropo": "fa-solid fa-paw",
  },
  iconaDefault: "fa-solid fa-book-open",

  pericoloOrdine: ["bassa", "media", "alta", "estrema"],
  pericolo: {
    bassa: { label: "Bassa", icona: "fa-solid fa-shield-halved" },
    media: { label: "Media", icona: "fa-solid fa-triangle-exclamation" },
    alta: { label: "Alta", icona: "fa-solid fa-skull-crossbones" },
    estrema: { label: "Estrema", icona: "fa-solid fa-radiation" },
  },

  // Ordine canonico dei 12 parametri tassonomici nella sezione Classificazione.
  parametriClassificazione: [
    { chiave: "tipologia", label: "Tipologia" },
    { chiave: "naturaCostitutiva", label: "Natura costitutiva" },
    { chiave: "corporeita", label: "Corporeità" },
    { chiave: "origine", label: "Origine" },
    { chiave: "provenienzaPlanare", label: "Provenienza planare" },
    { chiave: "cognizione", label: "Cognizione" },
    { chiave: "ancoraggio", label: "Ancoraggio" },
    { chiave: "comportamento", label: "Comportamento" },
    { chiave: "longevita", label: "Longevità" },
    { chiave: "rarita", label: "Rarità" },
    { chiave: "risonanza", label: "Risonanza" },
    { chiave: "pericolosita", label: "Pericolosità" },
  ],

  // Indicatori del profilo di pericolosità (scala 1–5).
  profiloDimensioni: [
    { chiave: "minacciaFisica", label: "Minaccia fisica" },
    { chiave: "minacciaPsichica", label: "Minaccia psichica" },
    { chiave: "elusivita", label: "Elusività" },
    { chiave: "resilienza", label: "Resilienza" },
  ],

  // Cinque tratti fondamentali (stesse icone di /abilita/).
  tratti: [
    { chiave: "forza", sigla: "FOR", nome: "Forza", icona: "fa-solid fa-dumbbell" },
    { chiave: "agilita", sigla: "AGI", nome: "Agilità", icona: "fa-solid fa-person-running" },
    { chiave: "costituzione", sigla: "COS", nome: "Costituzione", icona: "fa-solid fa-shield" },
    { chiave: "tenacia", sigla: "TEN", nome: "Tenacia", icona: "fa-solid fa-hand-holding-heart" },
    { chiave: "carisma", sigla: "CAR", nome: "Carisma", icona: "fa-solid fa-comments" },
  ],

  riserve: [
    { chiave: "vita", nome: "Vita", icona: "fa-solid fa-heart-pulse" },
    { chiave: "energia", nome: "Energia", icona: "fa-solid fa-bolt" },
  ],

  // Icone abilità coerenti con /abilita/ (fallback automatico per altre abilità).
  abilitaIcone: {
    "percezione": "fa-solid fa-eye",
    "furtività": "fa-solid fa-user-ninja",
    "arrampicata": "fa-solid fa-person-falling",
    "atletica": "fa-solid fa-person-running",
    "corpo a corpo": "fa-solid fa-hand-fist",
    "intimidazione": "fa-solid fa-fire",
    "intimidire": "fa-solid fa-fire",
    "sopravvivenza": "fa-solid fa-compass",
    "empatia": "fa-solid fa-heart",
    "ingannare": "fa-solid fa-masks-theater",
    "inganno": "fa-solid fa-masks-theater",
    "occultismo": "fa-solid fa-book-skull",
    "concentrazione": "fa-solid fa-brain",
  },
  abilitaIconaDefault: "fa-solid fa-compass",

  // Elenco definitivo delle dodici creature del Bestiario.
  // Le schede prive di file in src/bestiario/creature/ vengono elencate
  // nel catalogo come voci in preparazione senza inventarne i contenuti.
  roster: [
    { slug: "changeling", nome: "Changeling" },
    { slug: "sheepsquatch", nome: "Sheepsquatch" },
    { slug: "cerbero", nome: "Cerbero" },
    { slug: "banshee", nome: "Banshee" },
    { slug: "crocuta", nome: "Crocuta" },
    { slug: "trickster", nome: "Trickster" },
    { slug: "tulpa", nome: "Tulpa" },
    { slug: "oneiroi", nome: "Oneiroi" },
    { slug: "chupacabra", nome: "Chupacabra" },
    { slug: "hiraeth", nome: "Hiraeth" },
    { slug: "iyadak", nome: "Iya’dak" },
    { slug: "widowmaker", nome: "Widowmaker" },
    { slug: "rusalka", nome: "Rusałka" },
    { slug: "mimik", nome: "Mimik" },
  ],
};
