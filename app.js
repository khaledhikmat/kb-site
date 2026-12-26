(() => {
  const DATA = window.KB_DATA;
  if (!DATA) {
    document.getElementById("main-content").innerHTML =
      '<div class="container"><div class="empty-state"><h3>KB Data Not Found</h3><p>Run <code>python3 viewer/build_site.py</code> to generate <code>kb-data.js</code>.</p></div></div>';
    return;
  }

  const SECTIONS_BY_ID = Object.fromEntries(DATA.sections.map((s) => [s.id, s]));
  const ENTRIES_BY_ID = Object.fromEntries(DATA.entries.map((e) => [e.id, e]));

  const state = {
    query: "",
    authorFilter: "all",
    langFilter: "all",
    sortBy: "default",
    readerScale: parseFloat(localStorage.getItem("kb_reader_scale") || "1"),
    expandedSections: new Set(
      DATA.sections.filter((s) => s.categorized && s.count > 0).map((s) => s.id)
    ),
    currentListIds: DATA.entries.map((e) => e.id),
    youtubeEmbedOpen: false,
  };

  // DOM refs
  const sidebarEl = document.getElementById("sidebar");
  const backdropEl = document.getElementById("sidebar-backdrop");
  const navEl = document.getElementById("sidebar-nav");
  const mainEl = document.getElementById("main-content");
  const crumbsEl = document.getElementById("breadcrumbs");
  const searchInput = document.getElementById("search-input");
  const fontControls = document.getElementById("font-controls");
  const toastEl = document.getElementById("toast");

  // Icons
  const ICONS = {
    home: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
    play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>',
    feather: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/></svg>',
    quote: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/></svg>',
    book: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    lexicon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8l6 6"/><path d="M4 14l6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="M22 22l-5-10-5 10"/><path d="M14 18h6"/></svg>',
    article: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    file: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>',
    all: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>',
  };

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizeQuery(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/ـ/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2000);
  }

  // Theme setup
  function initTheme() {
    const saved = localStorage.getItem("kb_theme");
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const theme = saved || (prefersDark ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.setProperty("--reader-scale", String(state.readerScale));
  }

  document.getElementById("theme-toggle").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme");
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("kb_theme", next);
  });

  // Font scale controls
  function setReaderScale(val) {
    state.readerScale = Math.max(0.85, Math.min(1.35, Math.round(val * 100) / 100));
    document.documentElement.style.setProperty("--reader-scale", String(state.readerScale));
    localStorage.setItem("kb_reader_scale", String(state.readerScale));
  }

  document.getElementById("font-dec").addEventListener("click", () => setReaderScale(state.readerScale - 0.08));
  document.getElementById("font-inc").addEventListener("click", () => setReaderScale(state.readerScale + 0.08));

  // Mobile sidebar controls
  function closeSidebar() {
    sidebarEl.classList.remove("open");
    backdropEl.classList.remove("open");
  }
  document.getElementById("open-sidebar-btn").addEventListener("click", () => {
    sidebarEl.classList.add("open");
    backdropEl.classList.add("open");
  });
  document.getElementById("close-sidebar-btn").addEventListener("click", closeSidebar);
  backdropEl.addEventListener("click", closeSidebar);

  // Surprise Me button
  document.getElementById("random-btn").addEventListener("click", () => {
    if (!DATA.entries.length) return;
    const pick = DATA.entries[Math.floor(Math.random() * DATA.entries.length)];
    window.location.hash = `#doc/${encodeURIComponent(pick.id)}`;
  });

  // Initialize brand header
  document.title = DATA.meta.title;
  document.getElementById("site-title").textContent = DATA.meta.title;
  document.getElementById("site-stats").textContent = `${DATA.meta.total_entries} entries`;
  document.getElementById("updated-stamp").textContent = `Built ${DATA.meta.generated_at}`;

  // Parse hash route
  function parseRoute() {
    const raw = (window.location.hash || "#home").slice(1);
    if (!raw || raw === "home") return { view: "home" };
    if (raw === "all") return { view: "all" };
    if (raw.startsWith("search/")) {
      return { view: "search", q: decodeURIComponent(raw.slice(7)) };
    }
    if (raw.startsWith("doc/")) {
      return { view: "doc", id: decodeURIComponent(raw.slice(4)) };
    }
    if (raw.startsWith("section/")) {
      const parts = raw.slice(8).split("/").map(decodeURIComponent);
      return { view: "section", section: parts[0], category: parts[1] || null };
    }
    return { view: "home" };
  }

  // Render Sidebar
  function renderSidebar(route) {
    const activeSection = route.view === "section" ? route.section : route.view === "doc" && ENTRIES_BY_ID[route.id] ? ENTRIES_BY_ID[route.id].section : null;
    const activeCat = route.view === "section" ? route.category : route.view === "doc" && ENTRIES_BY_ID[route.id] ? ENTRIES_BY_ID[route.id].category : null;

    let html = `
      <a href="#home" class="nav-item ${route.view === "home" ? "active" : ""}">
        <span class="nav-item-main">${ICONS.home}<span class="nav-item-label">Overview</span></span>
      </a>
      <a href="#all" class="nav-item ${route.view === "all" ? "active" : ""}">
        <span class="nav-item-main">${ICONS.all}<span class="nav-item-label">All Entries</span></span>
        <span class="nav-count">${DATA.meta.total_entries}</span>
      </a>
      <div class="nav-group-label">Sections</div>
    `;

    for (const sec of DATA.sections) {
      const isSecActive = activeSection === sec.id && !activeCat;
      const isSecParentActive = activeSection === sec.id;
      const emptyClass = sec.count === 0 ? "empty" : "";
      html += `
        <a href="#section/${encodeURIComponent(sec.id)}" class="nav-item ${isSecActive ? "active" : ""} ${emptyClass}">
          <span class="nav-item-main">
            ${ICONS[sec.icon] || ICONS.file}
            <span class="nav-item-label">${esc(sec.label)}</span>
          </span>
          <span class="nav-count">${sec.count}</span>
        </a>
      `;
      if (sec.categorized && sec.count > 0 && (isSecParentActive || state.expandedSections.has(sec.id))) {
        const nonEmptyCats = sec.categories.filter((c) => c.count > 0);
        if (nonEmptyCats.length > 0) {
          html += '<div class="nav-sublist">';
          for (const cat of nonEmptyCats) {
            const isCatActive = activeSection === sec.id && activeCat === cat.id;
            html += `
              <a href="#section/${encodeURIComponent(sec.id)}/${encodeURIComponent(cat.id)}" class="nav-subitem ${isCatActive ? "active" : ""}">
                <span>${esc(cat.label)}</span>
                <span class="nav-count">${cat.count}</span>
              </a>
            `;
          }
          html += "</div>";
        }
      }
    }

    navEl.innerHTML = html;
  }

  // Render Breadcrumbs
  function renderBreadcrumbs(items) {
    crumbsEl.innerHTML = items
      .map((item, i) => {
        const isLast = i === items.length - 1;
        const sep = i > 0 ? '<span aria-hidden="true">/</span>' : "";
        if (isLast || !item.href) {
          return `${sep}<span class="crumb-current">${esc(item.label)}</span>`;
        }
        return `${sep}<a href="${item.href}">${esc(item.label)}</a>`;
      })
      .join("");
  }

  // Entry Card HTML
  function renderEntryCard(entry, showSectionBadge = false) {
    const sec = SECTIONS_BY_ID[entry.section];
    const isVocab = entry.section === "words_en" || entry.section === "words_ar";

    const badges = [];
    if (showSectionBadge && sec) {
      badges.push(`<span class="badge badge-section">${esc(sec.label)}</span>`);
    }
    if (entry.category) {
      badges.push(`<span class="badge badge-category">${esc(entry.category)}</span>`);
    }
    if (entry.author) {
      badges.push(`<span class="badge badge-author">${esc(entry.author)}</span>`);
    } else if (entry.channel) {
      badges.push(`<span class="badge badge-author">${esc(entry.channel)}</span>`);
    }

    const bodySnippet = isVocab && entry.translation
      ? `<div class="entry-card-translation">${esc(entry.translation)}</div>`
      : `<p class="entry-card-excerpt">${esc(entry.excerpt)}</p>`;

    const metaLeft = entry.duration
      ? `<bdi dir="${entry.dir}">${esc(entry.duration)}</bdi>`
      : entry.pos
        ? `<bdi>${esc(entry.pos.split("(")[0].trim())}</bdi>`
        : `${entry.read_minutes} min read`;

    const metaRight = entry.publish_date || entry.original_timestamp || entry.date_display || "";

    return `
      <a href="#doc/${encodeURIComponent(entry.id)}" class="entry-card" dir="${entry.dir}">
        ${badges.length ? `<div class="entry-card-badges" dir="ltr">${badges.join("")}</div>` : ""}
        <h3 class="entry-card-title">${esc(entry.title)}</h3>
        ${bodySnippet}
        <div class="entry-card-footer" dir="ltr">
          <span>${metaLeft}</span>
          <bdi>${esc(metaRight)}</bdi>
        </div>
      </a>
    `;
  }

  // Home View
  function renderHome() {
    fontControls.hidden = true;
    renderBreadcrumbs([{ label: "Overview" }]);

    const arCount = DATA.entries.filter((e) => e.lang === "ar").length;
    const enCount = DATA.entries.length - arCount;
    const activeSecs = DATA.sections.filter((s) => s.count > 0).length;

    // Pick a featured saying/thought for the top banner
    const wisdomPool = DATA.entries.filter(
      (e) => e.section === "sayings_ar" || e.section === "sayings_en" || e.section === "poetry_ar"
    );
    const featured = wisdomPool.length
      ? wisdomPool[Math.floor(Math.random() * wisdomPool.length)]
      : DATA.entries[0];

    const recent = [...DATA.entries]
      .filter((e) => e.section !== "words_en" && e.section !== "words_ar")
      .sort((a, b) => (b.sort_date || "").localeCompare(a.sort_date || ""))
      .slice(0, 6);

    state.currentListIds = recent.map((e) => e.id);

    mainEl.innerHTML = `
      <div class="container">
        <section class="hero">
          <div class="hero-top">
            <div>
              <h1 dir="auto">${esc(DATA.meta.title)}</h1>
              <p>A bilingual personal library of video summaries, reflections, sayings, poetry, and vocabulary — synced from Google Drive.</p>
            </div>
            <div class="hero-stats">
              <div class="stat-pill"><span class="stat-val">${DATA.meta.total_entries}</span><span class="stat-lbl">Entries</span></div>
              <div class="stat-pill"><span class="stat-val">${activeSecs}</span><span class="stat-lbl">Sections</span></div>
              <div class="stat-pill"><span class="stat-val">${arCount}/${enCount}</span><span class="stat-lbl">AR / EN</span></div>
            </div>
          </div>
        </section>

        ${
          featured
            ? `
          <div class="wisdom-banner" id="wisdom-banner" data-doc-id="${esc(featured.id)}">
            <div class="wisdom-label">
              <span>From the Collection · ${esc(SECTIONS_BY_ID[featured.section]?.label || featured.section)}</span>
              <span>Click to read →</span>
            </div>
            <p class="wisdom-quote" dir="${featured.dir}">${esc(featured.excerpt || featured.title)}</p>
            <div class="wisdom-meta">${featured.author ? `— ${esc(featured.author)}` : esc(featured.title)}</div>
          </div>
        `
            : ""
        }

        <div class="section-heading"><span>Browse by Section</span></div>
        <div class="sections-grid">
          ${DATA.sections
            .map(
              (sec) => `
            <a href="#section/${encodeURIComponent(sec.id)}" class="section-card ${sec.count === 0 ? "empty" : ""}">
              <div class="section-card-head">
                <span class="section-card-icon">${ICONS[sec.icon] || ICONS.file}</span>
                <span class="section-card-count">${sec.count}</span>
              </div>
              <div class="section-card-title">${esc(sec.label)}</div>
              <div class="section-card-ar" dir="rtl">${esc(sec.label_ar)}</div>
              <div class="section-card-desc">${esc(sec.description)}</div>
            </a>
          `
            )
            .join("")}
        </div>

        ${
          recent.length
            ? `
          <div class="section-heading">
            <span>Recent Additions</span>
            <a href="#all" style="font-size:12px;text-transform:none;letter-spacing:0;">View all →</a>
          </div>
          <div class="entries-grid">
            ${recent.map((e) => renderEntryCard(e, true)).join("")}
          </div>
        `
            : ""
        }
      </div>
    `;

    const wb = document.getElementById("wisdom-banner");
    if (wb) {
      wb.addEventListener("click", () => {
        window.location.hash = `#doc/${encodeURIComponent(wb.dataset.docId)}`;
      });
    }
  }

  // Listing View (Section, Category, All, or Search)
  function renderListing({ mode, sectionId = null, categoryId = null, query = "" }) {
    fontControls.hidden = true;
    const sec = sectionId ? SECTIONS_BY_ID[sectionId] : null;

    let items = DATA.entries;
    let headingTitle = "All Entries";
    let headingAr = "جميع المحتويات";
    let headingDesc = `Browsing all ${DATA.entries.length} entries across the knowledge base.`;

    if (mode === "section" && sec) {
      items = items.filter((e) => e.section === sectionId);
      headingTitle = sec.label;
      headingAr = sec.label_ar;
      headingDesc = sec.description;
      if (categoryId) {
        items = items.filter((e) => e.category === categoryId);
        renderBreadcrumbs([
          { label: "Overview", href: "#home" },
          { label: sec.label, href: `#section/${encodeURIComponent(sec.id)}` },
          { label: categoryId.charAt(0).toUpperCase() + categoryId.slice(1) },
        ]);
      } else {
        renderBreadcrumbs([
          { label: "Overview", href: "#home" },
          { label: sec.label },
        ]);
      }
    } else if (mode === "search") {
      const nq = normalizeQuery(query);
      const terms = nq.split(" ").filter(Boolean);
      items = terms.length
        ? items.filter((e) => terms.every((t) => e.search_text.includes(t)))
        : items;
      headingTitle = `Search: "<bdi>${esc(query)}</bdi>"`;
      headingAr = "";
      headingDesc = `${items.length} matching ${items.length === 1 ? "entry" : "entries"} found across Arabic & English content.`;
      renderBreadcrumbs([
        { label: "Overview", href: "#home" },
        { label: `Search` },
      ]);
    } else {
      renderBreadcrumbs([
        { label: "Overview", href: "#home" },
        { label: "All Entries" },
      ]);
    }

    // Collect distinct authors for sayings sections
    const isSayings = sectionId === "sayings_ar" || sectionId === "sayings_en";
    const authors = isSayings
      ? [...new Set(items.map((e) => e.author).filter(Boolean))].sort((a, b) => a.localeCompare(b))
      : [];

    // Apply author / language filters
    let filtered = [...items];
    if (isSayings && state.authorFilter !== "all" && authors.includes(state.authorFilter)) {
      filtered = filtered.filter((e) => e.author === state.authorFilter);
    } else if (!isSayings) {
      state.authorFilter = "all";
    }

    if ((mode === "all" || mode === "search") && state.langFilter !== "all") {
      filtered = filtered.filter((e) => e.lang === state.langFilter);
    }

    // Apply sorting
    if (state.sortBy === "title-asc") {
      filtered.sort((a, b) => a.title.localeCompare(b.title));
    } else if (state.sortBy === "date-desc") {
      filtered.sort((a, b) => (b.sort_date || "").localeCompare(a.sort_date || ""));
    } else if (state.sortBy === "date-asc") {
      filtered.sort((a, b) => (a.sort_date || "").localeCompare(b.sort_date || ""));
    }

    state.currentListIds = filtered.map((e) => e.id);

    // Filter pills HTML
    let pillsHtml = "";
    if (mode === "section" && sec && sec.categorized) {
      pillsHtml += `<button class="pill ${!categoryId ? "active" : ""}" data-cat="">All (${sec.count})</button>`;
      for (const cat of sec.categories) {
        if (cat.count === 0) continue;
        pillsHtml += `<button class="pill ${categoryId === cat.id ? "active" : ""}" data-cat="${esc(cat.id)}">${esc(cat.label)} (${cat.count})</button>`;
      }
    } else if (mode === "all" || mode === "search") {
      pillsHtml += `<button class="pill ${state.langFilter === "all" ? "active" : ""}" data-lang="all">All Languages</button>`;
      pillsHtml += `<button class="pill ${state.langFilter === "ar" ? "active" : ""}" data-lang="ar">العربية (AR)</button>`;
      pillsHtml += `<button class="pill ${state.langFilter === "en" ? "active" : ""}" data-lang="en">English (EN)</button>`;
    }

    const authorSelectHtml =
      isSayings && authors.length > 1
        ? `
        <select class="select-input" id="author-filter" aria-label="Filter by author">
          <option value="all">All Authors (${authors.length})</option>
          ${authors
            .map(
              (a) =>
                `<option value="${esc(a)}" ${state.authorFilter === a ? "selected" : ""}>${esc(a)}</option>`
            )
            .join("")}
        </select>
      `
        : "";

    const isVocabGrid = sectionId === "words_en" || sectionId === "words_ar";

    mainEl.innerHTML = `
      <div class="container">
        <div class="list-header">
          <div>
            <h1>
              <span>${mode === "search" ? headingTitle : esc(headingTitle)}</span>
              ${headingAr ? `<span class="list-header-ar" dir="rtl">${esc(headingAr)}</span>` : ""}
            </h1>
            <p>${esc(headingDesc)}</p>
          </div>
          <div style="font-size:13px;color:var(--text-muted);font-weight:600;">
            ${filtered.length} ${filtered.length === 1 ? "entry" : "entries"}
          </div>
        </div>

        <div class="toolbar">
          <div class="filter-pills">${pillsHtml}</div>
          <div class="toolbar-right">
            ${authorSelectHtml}
            <select class="select-input" id="sort-select" aria-label="Sort entries">
              <option value="default" ${state.sortBy === "default" ? "selected" : ""}>Default Order</option>
              <option value="date-desc" ${state.sortBy === "date-desc" ? "selected" : ""}>Newest First</option>
              <option value="date-asc" ${state.sortBy === "date-asc" ? "selected" : ""}>Oldest First</option>
              <option value="title-asc" ${state.sortBy === "title-asc" ? "selected" : ""}>Title (A–Z)</option>
            </select>
          </div>
        </div>

        ${
          filtered.length
            ? `<div class="entries-grid ${isVocabGrid ? "vocab-grid" : ""}">
                ${filtered.map((e) => renderEntryCard(e, mode !== "section")).join("")}
              </div>`
            : `<div class="empty-state">
                <h3>No entries found</h3>
                <p>${mode === "search" ? "Try a different keyword or remove filters." : "This section does not have any entries yet."}</p>
              </div>`
        }
      </div>
    `;

    // Bind category pills
    mainEl.querySelectorAll(".pill[data-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cat = btn.dataset.cat;
        window.location.hash = cat
          ? `#section/${encodeURIComponent(sectionId)}/${encodeURIComponent(cat)}`
          : `#section/${encodeURIComponent(sectionId)}`;
      });
    });

    // Bind language pills
    mainEl.querySelectorAll(".pill[data-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.langFilter = btn.dataset.lang;
        renderCurrentRoute();
      });
    });

    // Bind author dropdown
    const authSel = document.getElementById("author-filter");
    if (authSel) {
      authSel.addEventListener("change", () => {
        state.authorFilter = authSel.value;
        renderCurrentRoute();
      });
    }

    // Bind sort dropdown
    document.getElementById("sort-select").addEventListener("change", (ev) => {
      state.sortBy = ev.target.value;
      renderCurrentRoute();
    });
  }

  // Document Reader View
  function renderDoc(docId) {
    const entry = ENTRIES_BY_ID[docId];
    if (!entry) {
      fontControls.hidden = true;
      renderBreadcrumbs([{ label: "Overview", href: "#home" }, { label: "Not Found" }]);
      mainEl.innerHTML = `<div class="container"><div class="empty-state"><h3>Document not found</h3><p>This link may refer to a removed or moved entry.</p></div></div>`;
      return;
    }

    fontControls.hidden = false;
    state.youtubeEmbedOpen = false;
    const sec = SECTIONS_BY_ID[entry.section];

    const crumbs = [{ label: "Overview", href: "#home" }];
    if (sec) crumbs.push({ label: sec.label, href: `#section/${encodeURIComponent(sec.id)}` });
    if (entry.category && sec) {
      crumbs.push({
        label: entry.category.charAt(0).toUpperCase() + entry.category.slice(1),
        href: `#section/${encodeURIComponent(sec.id)}/${encodeURIComponent(entry.category)}`,
      });
    }
    crumbs.push({ label: entry.title });
    renderBreadcrumbs(crumbs);

    // Determine prev/next within current list (fallback to same section)
    let navIds = state.currentListIds;
    if (!navIds.includes(entry.id)) {
      navIds = DATA.entries.filter((e) => e.section === entry.section).map((e) => e.id);
      state.currentListIds = navIds;
    }
    const posIdx = navIds.indexOf(entry.id);
    const prevEntry = posIdx > 0 ? ENTRIES_BY_ID[navIds[posIdx - 1]] : null;
    const nextEntry = posIdx >= 0 && posIdx < navIds.length - 1 ? ENTRIES_BY_ID[navIds[posIdx + 1]] : null;

    // Metadata items
    const metaItems = [];
    if (entry.author) metaItems.push(["Author", entry.author]);
    if (entry.channel) metaItems.push(["Channel", entry.channel]);
    if (entry.duration) metaItems.push(["Duration", entry.duration]);
    if (entry.publish_date) metaItems.push(["Published", entry.publish_date]);
    if (entry.original_timestamp) metaItems.push(["Written", entry.original_timestamp]);
    if (entry.created) metaItems.push(["Added", entry.created]);
    metaItems.push(["Reading Time", `${entry.read_minutes} min (${entry.word_count} words)`]);

    const hasToc = entry.headings && entry.headings.length >= 3;

    mainEl.innerHTML = `
      <div class="reader-layout ${hasToc ? "" : "no-toc"}">
        <div>
          <article class="reader-card section-${esc(entry.section)}" dir="${entry.dir}" lang="${entry.lang}">
            <header class="reader-header">
              <div class="reader-badges" dir="ltr">
                ${sec ? `<a href="#section/${encodeURIComponent(sec.id)}" class="badge badge-section">${esc(sec.label)}</a>` : ""}
                ${entry.category ? `<a href="#section/${encodeURIComponent(entry.section)}/${encodeURIComponent(entry.category)}" class="badge badge-category">${esc(entry.category)}</a>` : ""}
                ${entry.author ? `<span class="badge badge-author">${esc(entry.author)}</span>` : ""}
              </div>
              <h1 class="reader-title">${esc(entry.title)}</h1>
              <div class="reader-meta-grid" dir="ltr">
                ${metaItems
                  .map(
                    ([k, v]) =>
                      `<span class="meta-item"><span class="meta-label">${esc(k)}:</span> <bdi>${esc(v)}</bdi></span>`
                  )
                  .join("")}
              </div>
              <div class="reader-actions-bar" dir="ltr">
                ${
                  entry.source_url
                    ? `<a href="${esc(entry.source_url)}" target="_blank" rel="noopener noreferrer" class="action-link primary">
                        ${entry.youtube_id ? "Watch on YouTube ↗" : "Open Source ↗"}
                      </a>`
                    : ""
                }
                ${
                  entry.youtube_id
                    ? `<button type="button" class="action-link" id="toggle-yt-btn">Embed Video</button>`
                    : ""
                }
                <button type="button" class="action-link" id="copy-link-btn">Copy Link</button>
                ${
                  entry.drive_url
                    ? `<a href="${esc(entry.drive_url)}" target="_blank" rel="noopener noreferrer" class="action-link">Edit in Google Docs ↗</a>`
                    : ""
                }
              </div>
            </header>

            <div id="yt-embed-slot"></div>

            <div class="reader-body">
              ${entry.html}
            </div>
          </article>

          <nav class="reader-nav-footer" aria-label="Entry pagination">
            ${
              prevEntry
                ? `<a href="#doc/${encodeURIComponent(prevEntry.id)}" class="pager-btn prev" id="pager-prev">
                    <span class="pager-dir">← Previous</span>
                    <span class="pager-title" dir="${prevEntry.dir}">${esc(prevEntry.title)}</span>
                  </a>`
                : `<div></div>`
            }
            ${
              nextEntry
                ? `<a href="#doc/${encodeURIComponent(nextEntry.id)}" class="pager-btn next" id="pager-next">
                    <span class="pager-dir">Next →</span>
                    <span class="pager-title" dir="${nextEntry.dir}">${esc(nextEntry.title)}</span>
                  </a>`
                : `<div></div>`
            }
          </nav>
        </div>

        ${
          hasToc
            ? `
          <aside class="reader-toc" dir="${entry.dir}">
            <div class="toc-title" dir="ltr">On This Page</div>
            <ul class="toc-list">
              ${entry.headings
                .map(
                  (h) =>
                    `<li class="level-${h.level}"><a href="#" data-jump="${esc(h.id)}">${esc(h.text)}</a></li>`
                )
                .join("")}
            </ul>
          </aside>
        `
            : ""
        }
      </div>
    `;

    // Bind Copy Link
    document.getElementById("copy-link-btn").addEventListener("click", async () => {
      const url = window.location.href;
      try {
        await navigator.clipboard.writeText(url);
        showToast("Permalink copied to clipboard");
      } catch {
        showToast("Link: " + url);
      }
    });

    // Bind YouTube Embed Toggle
    const ytBtn = document.getElementById("toggle-yt-btn");
    if (ytBtn && entry.youtube_id) {
      ytBtn.addEventListener("click", () => {
        const slot = document.getElementById("yt-embed-slot");
        state.youtubeEmbedOpen = !state.youtubeEmbedOpen;
        if (state.youtubeEmbedOpen) {
          slot.innerHTML = `<div class="youtube-embed-wrap"><iframe src="https://www.youtube.com/embed/${encodeURIComponent(entry.youtube_id)}" allowfullscreen title="YouTube video player"></iframe></div>`;
          ytBtn.textContent = "Hide Video";
        } else {
          slot.innerHTML = "";
          ytBtn.textContent = "Embed Video";
        }
      });
    }

    // Bind TOC jump links without clobbering hash route
    mainEl.querySelectorAll(".toc-list a[data-jump]").forEach((a) => {
      a.addEventListener("click", (ev) => {
        ev.preventDefault();
        const target = document.getElementById(a.dataset.jump);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  // Router
  function renderCurrentRoute() {
    const route = parseRoute();
    renderSidebar(route);
    closeSidebar();

    if (route.view !== "search" && searchInput.value) {
      searchInput.value = "";
    }

    if (route.view === "home") {
      renderHome();
    } else if (route.view === "all") {
      renderListing({ mode: "all" });
    } else if (route.view === "section") {
      renderListing({ mode: "section", sectionId: route.section, categoryId: route.category });
    } else if (route.view === "search") {
      if (searchInput.value !== route.q) searchInput.value = route.q;
      renderListing({ mode: "search", query: route.q });
    } else if (route.view === "doc") {
      renderDoc(route.id);
    }
    mainEl.scrollTop = 0;
  }

  // Live search handling
  let searchDebounce = null;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchDebounce);
    const val = searchInput.value.trim();
    searchDebounce = setTimeout(() => {
      if (val) {
        window.location.hash = `#search/${encodeURIComponent(val)}`;
      } else if (window.location.hash.startsWith("#search/")) {
        window.location.hash = "#all";
      }
    }, 150);
  });

  // Keyboard shortcuts: / or Cmd/Ctrl+K to focus search; ArrowLeft/Right on doc view
  document.addEventListener("keydown", (ev) => {
    const activeTag = document.activeElement?.tagName;
    const typing = activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT";

    if ((ev.key === "/" && !typing) || ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k")) {
      ev.preventDefault();
      searchInput.focus();
      searchInput.select();
      return;
    }

    if (ev.key === "Escape" && document.activeElement === searchInput) {
      searchInput.blur();
      return;
    }

    if (!typing && parseRoute().view === "doc") {
      if (ev.key === "ArrowLeft") {
        const prev = document.getElementById("pager-prev");
        if (prev) window.location.hash = prev.getAttribute("href");
      } else if (ev.key === "ArrowRight") {
        const next = document.getElementById("pager-next");
        if (next) window.location.hash = next.getAttribute("href");
      }
    }
  });

  window.addEventListener("hashchange", renderCurrentRoute);

  initTheme();
  renderCurrentRoute();
})();
