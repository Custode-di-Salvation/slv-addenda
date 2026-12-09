(() => {
  const sheet = document.querySelector(".b-sheet");
  const tocNav = document.querySelector("[data-bestiario-toc]");
  if (!sheet || !tocNav) return;

  // Mostra il link "Torna all'inizio" coerente con il resto dell'Addenda.
  const backToTop = document.querySelector(".back-to-top");
  if (backToTop) backToTop.hidden = false;

  const sections = [...sheet.querySelectorAll(".b-section[id]")];
  if (!sections.length) return;

  const slugify = (text) =>
    text
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const tracked = [];
  const rootList = document.createElement("ul");
  rootList.className = "b-toc-list";

  sections.forEach((section, idx) => {
    const h2 = section.querySelector(".b-section-head h2");
    if (!h2) return;

    const li = document.createElement("li");
    li.className = "b-toc-item";

    const link = document.createElement("a");
    link.href = `#${section.id}`;
    link.className = "b-toc-link";
    const roman = section.querySelector(".b-section-roman")?.textContent?.trim();
    if (roman) {
      const num = document.createElement("span");
      num.className = "b-toc-roman";
      num.textContent = `${roman}.`;
      link.append(num, " ", h2.textContent.trim());
    } else {
      link.textContent = h2.textContent.trim();
    }
    li.append(link);
    tracked.push({ target: section, link });

    // Sottosezioni della Descrizione (h3 diretti dentro .b-prose)
    const subHeadings = [...section.querySelectorAll(".b-prose > h3")];
    if (subHeadings.length) {
      const subList = document.createElement("ul");
      subList.className = "b-toc-sublist";

      subHeadings.forEach((h3, subIdx) => {
        if (!h3.id) {
          let candidate = slugify(h3.textContent) || `voce-${idx + 1}-${subIdx + 1}`;
          while (document.getElementById(candidate)) candidate += `-${subIdx + 1}`;
          h3.id = candidate;
        }
        const subLi = document.createElement("li");
        const subLink = document.createElement("a");
        subLink.href = `#${h3.id}`;
        subLink.className = "b-toc-sublink";
        subLink.textContent = h3.textContent.trim();
        subLi.append(subLink);
        subList.append(subLi);
        tracked.push({ target: h3, link: subLink });
      });

      li.append(subList);
    }

    rootList.append(li);
  });

  tocNav.replaceChildren(rootList);

  // Adatta apertura/chiusura automatica su mobile vs desktop.
  const details = tocNav.closest("details");
  if (details) {
    const narrow = window.matchMedia("(max-width: 1179px)");
    const syncDetails = () => {
      details.open = !narrow.matches;
    };
    syncDetails();
    narrow.addEventListener("change", syncDetails);
  }

  // Scroll-spy sobrio sulla voce attiva.
  const header = document.querySelector(".site-header");
  let ticking = false;
  const updateActive = () => {
    const offset = (header ? header.offsetHeight : 76) + 48;
    let active = tracked[0];
    for (const entry of tracked) {
      const rect = entry.target.getBoundingClientRect();
      if (rect.top <= offset) {
        active = entry;
      } else {
        break;
      }
    }
    tracked.forEach(({ link }) => {
      if (link === active?.link) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
    ticking = false;
  };

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateActive);
      }
    },
    { passive: true }
  );
  updateActive();
})();
