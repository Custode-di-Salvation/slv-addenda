(() => {
  const grid = document.getElementById("bestiarioGrid");
  if (!grid) return;

  const cards = [...grid.querySelectorAll("[data-creature-card]")];
  const searchInput = document.getElementById("bestiarioSearch");
  const naturaSelect = document.getElementById("filterNatura");
  const risonanzaSelect = document.getElementById("filterRisonanza");
  const typeButtons = [...document.querySelectorAll("[data-filter-type]")];
  const dangerButtons = [...document.querySelectorAll("[data-filter-danger]")];
  const counterRow = document.getElementById("bestiarioCounterRow");
  const counter = document.getElementById("bestiarioCounter");
  const noResults = document.getElementById("bestiarioNoResults");
  const resetBtn = document.getElementById("bestiarioReset");
  const emptyResetBtn = document.getElementById("bestiarioEmptyReset");

  const normalize = (value) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const state = {
    query: "",
    type: "all",
    danger: "all",
    natura: "all",
    risonanza: "all",
  };

  const indexed = cards.map((card) => ({
    el: card,
    type: normalize(card.dataset.type),
    danger: normalize(card.dataset.danger),
    natura: normalize(card.dataset.natura),
    risonanza: normalize(card.dataset.risonanza),
    search: normalize(card.dataset.search),
  }));

  function setGroupActive(buttons, attr, selected) {
    buttons.forEach((btn) => {
      const isMatch = btn.getAttribute(attr) === selected;
      btn.classList.toggle("active", isMatch);
      btn.setAttribute("aria-pressed", String(isMatch));
    });
  }

  function hasActiveFilters() {
    return (
      state.query !== "" ||
      state.type !== "all" ||
      state.danger !== "all" ||
      state.natura !== "all" ||
      state.risonanza !== "all"
    );
  }

  function applyFilters() {
    const tokens = normalize(state.query).split(/\s+/).filter(Boolean);
    let visible = 0;

    indexed.forEach((item) => {
      const matchQuery = tokens.every((t) => item.search.includes(t));
      const matchType = state.type === "all" || item.type === state.type;
      const matchDanger = state.danger === "all" || item.danger === state.danger;
      const matchNatura = state.natura === "all" || item.natura === state.natura;
      const matchRisonanza = state.risonanza === "all" || item.risonanza === state.risonanza;

      const show = matchQuery && matchType && matchDanger && matchNatura && matchRisonanza;
      item.el.hidden = !show;
      if (show) visible++;
    });

    const filtered = hasActiveFilters();
    if (counterRow) counterRow.hidden = !filtered;
    if (noResults) noResults.hidden = visible > 0;

    if (counter) {
      counter.textContent = filtered
        ? `${visible} ${visible === 1 ? "scheda trovata" : "schede trovate"} su ${cards.length}`
        : "";
    }
  }

  function resetAll() {
    state.query = "";
    state.type = "all";
    state.danger = "all";
    state.natura = "all";
    state.risonanza = "all";

    if (searchInput) searchInput.value = "";
    if (naturaSelect) naturaSelect.value = "all";
    if (risonanzaSelect) risonanzaSelect.value = "all";
    setGroupActive(typeButtons, "data-filter-type", "all");
    setGroupActive(dangerButtons, "data-filter-danger", "all");
    applyFilters();
  }

  searchInput?.addEventListener("input", () => {
    state.query = searchInput.value;
    applyFilters();
  });

  typeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.type = btn.getAttribute("data-filter-type") || "all";
      setGroupActive(typeButtons, "data-filter-type", state.type);
      applyFilters();
    });
  });

  dangerButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.danger = btn.getAttribute("data-filter-danger") || "all";
      setGroupActive(dangerButtons, "data-filter-danger", state.danger);
      applyFilters();
    });
  });

  naturaSelect?.addEventListener("change", () => {
    state.natura = normalize(naturaSelect.value) || "all";
    applyFilters();
  });

  risonanzaSelect?.addEventListener("change", () => {
    state.risonanza = normalize(risonanzaSelect.value) || "all";
    applyFilters();
  });

  resetBtn?.addEventListener("click", resetAll);
  emptyResetBtn?.addEventListener("click", resetAll);
})();
