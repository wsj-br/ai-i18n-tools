/* global fetch, document, alert, confirm, window */
(function () {
  "use strict";

  const nativeFetch = window.fetch.bind(window);
  const HEALTH_PATH = "/api/health";
  const HEALTH_POLL_MS = 10_000; // 10 seconds

  // ---------- Self-localization (dashboard's own UI) ----------
  const I18N = { locale: "en-GB", dir: "ltr", bundle: {}, plurals: {} };
  const UI_PLURAL_FORMS = ["zero", "one", "two", "few", "many", "other"];

  /**
   * English source → CLDR forms from `<hash>_original` / `<hash>_<form>` keys.
   * Keep in step with `indexUiPluralForms` in src/i18n/ui-plurals.ts.
   */
  function indexPluralForms(bundle) {
    const plurals = {};
    for (const key of Object.keys(bundle)) {
      const match = /^([0-9a-f]{8})_original$/.exec(key);
      if (!match) continue;
      const source = bundle[key];
      if (typeof source !== "string" || source.length === 0) continue;
      const forms = {};
      for (const form of UI_PLURAL_FORMS) {
        const text = bundle[match[1] + "_" + form];
        if (typeof text === "string" && text.length > 0) forms[form] = text;
      }
      plurals[source] = forms;
    }
    return plurals;
  }

  function finiteUiNumber(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
    return undefined;
  }

  function pluralAxisCount(source, vars) {
    const fromCount = finiteUiNumber(vars.count);
    if (fromCount !== undefined) return fromCount;
    const fromN = finiteUiNumber(vars.n);
    if (fromN !== undefined) return fromN;
    const names = [];
    const re = /\{\{\s*([\w.]+)\s*\}\}/g;
    let match;
    while ((match = re.exec(source)) !== null) {
      if (match[1] && names.indexOf(match[1]) === -1) names.push(match[1]);
    }
    if (names.length === 1 && names[0] !== "count" && names[0] !== "n") {
      const injected = finiteUiNumber(vars[names[0]]);
      if (injected !== undefined) return injected;
    }
    return 0;
  }

  function pluralCategory(locale, count) {
    const n = Number.isFinite(count) ? count : 0;
    try {
      return new Intl.PluralRules(locale).select(n);
    } catch {
      return new Intl.PluralRules("en").select(n);
    }
  }

  /** Translate an English source string. `{ plurals: true, count }` selects a cardinal form. */
  function t(source, vars) {
    let text = source;
    if (vars && vars.plurals === true) {
      const forms = I18N.plurals[source] || I18N.plurals[source.trim()];
      if (forms) {
        const chosen =
          forms[pluralCategory(I18N.locale, pluralAxisCount(source, vars))] || forms.other;
        if (typeof chosen === "string" && chosen.length > 0) text = chosen;
      }
    } else {
      const raw = I18N.bundle[source];
      if (typeof raw === "string" && raw.length > 0) text = raw;
    }
    if (!vars) return text;
    return text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, name) =>
      vars[name] === undefined ? m : String(vars[name])
    );
  }

  function rowsAfterFilter(rows) {
    return t("{{count}} rows after filter", { plurals: true, count: rows });
  }

  function plainEntriesStatus(count, rows) {
    return (
      t("{{count}} plain entries", { plurals: true, count }) + " (" + rowsAfterFilter(rows) + ")"
    );
  }

  function pluralGroupsStatus(count, rows) {
    return (
      t("{{count}} plural groups", { plurals: true, count }) + " (" + rowsAfterFilter(rows) + ")"
    );
  }

  function usageCountDetail(calls, totals) {
    return (
      t("{{count}} call rows", { plurals: true, count: calls }) +
      " " +
      t("and {{count}} monthly totals", { plurals: true, count: totals })
    );
  }

  let uiCatalogId = "";

  function withUiCatalog(url) {
    if (!uiCatalogId) return url;
    const join = url.includes("?") ? "&" : "?";
    return url + join + "catalog=" + encodeURIComponent(uiCatalogId);
  }

  async function ensureUiCatalogs() {
    const res = await nativeFetch("/api/ui-catalogs");
    const data = await res.json();
    const catalogs = Array.isArray(data.catalogs) ? data.catalogs : [];
    if (!uiCatalogId && catalogs[0]) uiCatalogId = String(catalogs[0].id);
    for (const selectId of ["ui-catalog", "up-catalog"]) {
      const select = document.getElementById(selectId);
      const wrap = document.getElementById(
        selectId === "ui-catalog" ? "ui-catalog-wrap" : "up-catalog-wrap"
      );
      if (!select || !wrap) continue;
      select.innerHTML = "";
      for (const catalog of catalogs) {
        const option = document.createElement("option");
        option.value = String(catalog.id);
        option.textContent = catalog.label || catalog.id;
        if (option.value === uiCatalogId) option.selected = true;
        select.appendChild(option);
      }
      wrap.classList.toggle("hidden-ui", catalogs.length < 2);
    }
    return catalogs;
  }

  /**
   * Collapse insignificant whitespace so a multi-line / indented source text node yields the same key
   * the extractor computed. MUST stay identical to `normalizeI18nText` in
   * `src/extractors/html-i18n-marks.ts`.
   */
  function normalizeI18nText(s) {
    return s.trim().replace(/\s+/g, " ");
  }

  /**
   * Translate static markup. Markers are bare by default (the source key is the element's own
   * textContent / title / placeholder / aria-label); a valued marker (data-i18n="Key") overrides the key.
   */
  function applyStaticI18n() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n") || normalizeI18nText(el.textContent || "");
      if (key) el.textContent = t(key);
    });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => {
      const key =
        el.getAttribute("data-i18n-title") || normalizeI18nText(el.getAttribute("title") || "");
      if (key) el.setAttribute("title", t(key));
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key =
        el.getAttribute("data-i18n-placeholder") ||
        normalizeI18nText(el.getAttribute("placeholder") || "");
      if (key) el.setAttribute("placeholder", t(key));
    });
    document.querySelectorAll("[data-i18n-aria-label]").forEach((el) => {
      const key =
        el.getAttribute("data-i18n-aria-label") ||
        normalizeI18nText(el.getAttribute("aria-label") || "");
      if (key) el.setAttribute("aria-label", t(key));
    });
  }

  let projectCwd = "";

  /** Append the project folder after the translated dashboard title. */
  function applyProjectPath() {
    const titleBase = t("ai-i18n-tools - Translation Dashboard");
    const pathEl = document.getElementById("top-project-path");
    if (!projectCwd) {
      document.title = titleBase;
      if (pathEl) {
        pathEl.textContent = "";
        pathEl.removeAttribute("title");
        pathEl.hidden = true;
      }
      return;
    }
    document.title = titleBase + " - " + projectCwd;
    if (pathEl) {
      pathEl.textContent = "- " + projectCwd;
      pathEl.setAttribute("title", projectCwd);
      pathEl.hidden = false;
    }
  }

  function loadProjectPath() {
    return nativeFetch("/api/project", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.cwd === "string" && data.cwd.trim()) {
          projectCwd = data.cwd.trim();
        }
      })
      .catch(() => {
        /* keep the title without a path when the endpoint is unavailable */
      })
      .finally(() => {
        applyProjectPath();
      });
  }

  let toolVersion = "";
  let availableUpdate = null;

  /** Footer version and the header notice for a newer release. Re-applied once the UI bundle loads. */
  function applyVersionInfo() {
    const versionEl = document.getElementById("footer-version");
    if (versionEl) {
      versionEl.textContent = toolVersion ? "v" + toolVersion : "";
      versionEl.hidden = !toolVersion;
    }
    const notice = document.getElementById("dashboard-update-notice");
    if (!notice) return;
    if (!availableUpdate) {
      notice.hidden = true;
      return;
    }
    notice.textContent = t("Update available: {{latest}} (installed {{current}})", {
      latest: availableUpdate.latest,
      current: availableUpdate.current,
    });
    notice.title = t('Run "ai-i18n-tools upgrade" to update');
    if (availableUpdate.url) notice.href = availableUpdate.url;
    notice.hidden = false;
  }

  function loadVersionInfo() {
    nativeFetch("/api/version", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.version === "string") toolVersion = data.version.trim();
      })
      .catch(() => {
        /* leave the footer without a version when the endpoint is unavailable */
      })
      .finally(applyVersionInfo);
    nativeFetch("/api/update", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.latest === "string" && data.latest) {
          availableUpdate = {
            latest: data.latest,
            current: typeof data.current === "string" ? data.current : "",
            url: typeof data.releasesUrl === "string" ? data.releasesUrl : "",
          };
        }
      })
      .catch(() => {
        /* the update check is best-effort */
      })
      .finally(applyVersionInfo);
  }

  /** Fetch the resolved UI locale + flat bundle from the server, then apply it to the document. */
  function loadUiI18n() {
    return nativeFetch("/api/ui-i18n", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data === "object") {
          I18N.locale = data.locale || "en-GB";
          I18N.dir = data.dir === "rtl" ? "rtl" : "ltr";
          I18N.bundle = data.bundle && typeof data.bundle === "object" ? data.bundle : {};
          I18N.plurals = indexPluralForms(I18N.bundle);
        }
      })
      .catch(() => {
        /* keep English defaults when the endpoint is unavailable */
      })
      .finally(() => {
        document.documentElement.setAttribute("lang", I18N.locale);
        document.documentElement.setAttribute("dir", I18N.dir);
        applyStaticI18n();
        applyProjectPath();
        applyVersionInfo();
        bindModelsHeaderTooltips();
      });
  }

  /** Browser title tooltips wait about a second and cannot be shortened. */
  const MODELS_HEADER_TIP_DELAY_MS = 100;

  function bindModelsHeaderTooltips() {
    if (document.getElementById("models-header-tip")) return;
    const headers = document.querySelectorAll("#panel-models .models-table thead th[title]");
    if (headers.length === 0) return;
    const tip = document.createElement("div");
    tip.id = "models-header-tip";
    tip.setAttribute("role", "tooltip");
    tip.hidden = true;
    document.body.appendChild(tip);
    headers.forEach((th) => {
      const text = th.getAttribute("title");
      if (!text) return;
      th.setAttribute("data-models-tip", text);
      th.removeAttribute("title");
    });
    let timer = 0;
    let current = null;

    function hide() {
      window.clearTimeout(timer);
      timer = 0;
      current = null;
      tip.hidden = true;
    }

    function place(th) {
      tip.hidden = false;
      tip.textContent = th.getAttribute("data-models-tip") || "";
      const cell = th.getBoundingClientRect();
      const box = tip.getBoundingClientRect();
      const margin = 8;
      let left = cell.left;
      let top = cell.bottom + 6;
      if (left + box.width > window.innerWidth - margin) {
        left = Math.max(margin, window.innerWidth - box.width - margin);
      }
      if (top + box.height > window.innerHeight - margin) {
        top = Math.max(margin, cell.top - box.height - 6);
      }
      tip.style.left = left + "px";
      tip.style.top = top + "px";
    }

    function show(th) {
      if (current === th) return;
      window.clearTimeout(timer);
      current = th;
      timer = window.setTimeout(() => {
        if (current === th) place(th);
      }, MODELS_HEADER_TIP_DELAY_MS);
    }

    document.querySelectorAll("#panel-models .models-table thead").forEach((thead) => {
      thead.addEventListener("mouseover", (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const th = target.closest("th");
        if (!th || !th.hasAttribute("data-models-tip") || target.closest("input, button")) {
          hide();
          return;
        }
        show(th);
      });
      thead.addEventListener("mouseleave", hide);
    });
    window.addEventListener("scroll", hide, true);
  }

  function dashboardFetchFailureMeansServerGone(err) {
    if (!err || err.name === "AbortError") return false;
    return err instanceof TypeError;
  }

  function showDashboardServerDown() {
    const el = document.getElementById("dashboard-server-down-overlay");
    if (el) el.classList.remove("hidden");
  }

  function hideDashboardServerDown() {
    const el = document.getElementById("dashboard-server-down-overlay");
    if (el) el.classList.add("hidden");
  }

  window.fetch = function (input, init) {
    return nativeFetch(input, init).catch(function (err) {
      if (dashboardFetchFailureMeansServerGone(err)) {
        showDashboardServerDown();
      }
      return Promise.reject(err);
    });
  };

  function dashboardHealthPollTick() {
    if (document.visibilityState !== "visible") return;
    nativeFetch(HEALTH_PATH, { cache: "no-store", method: "GET" })
      .then(function (res) {
        if (res.ok) hideDashboardServerDown();
      })
      .catch(function () {
        showDashboardServerDown();
      });
  }

  setInterval(dashboardHealthPollTick, HEALTH_POLL_MS);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") dashboardHealthPollTick();
  });
  setTimeout(dashboardHealthPollTick, 0);

  (function attachDashboardServerDownClose() {
    const closeBtn = document.getElementById("dashboard-server-down-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        window.close();
      });
    }
  })();

  (function attachDashboardClose() {
    const closeBtn = document.getElementById("dashboard-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        closeBtn.disabled = true;
        window
          .fetch("/api/shutdown", { method: "POST" })
          .catch(function () {})
          .finally(function () {
            window.close();
          });
      });
    }
  })();

  const UI_PAGE_SIZE = 25;
  const UP_PAGE_SIZE = 25;
  const GL_PAGE_SIZE = 25;
  const FAIL_PAGE_SIZE = 50;
  const MDISS_PAGE_SIZE = 50;

  function escapeHtml(str) {
    if (str == null) return "";
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function truncate(str, maxLen) {
    if (str == null) return "";
    if (str.length <= maxLen) return str;
    return str.slice(0, maxLen) + "\u2026";
  }

  function setStatus(el, msg, ok) {
    if (!el) return;
    el.textContent = msg || "";
    el.classList.toggle("ok", Boolean(ok));
    el.style.color = ok ? "#3fb950" : "#d29922";
  }

  /** Column label with config source locale, e.g. `Source (en-GB)`. */
  function formatWithSourceLocale(baseLabel, sourceLocale) {
    const s =
      sourceLocale != null && String(sourceLocale).trim() !== ""
        ? String(sourceLocale).trim()
        : "en";
    return `${baseLabel} (${s})`;
  }

  // ---------- Segments (reference parity, seg-* ids) ----------
  const seg = {
    PAGE_SIZE_DEFAULT: 25,
    currentPage: 1,
    pageSize: 50,
    total: 0,
    editingRow: null,
    filters: {
      filename: "",
      locale: "",
      model: "",
      source_hash: "",
      source_text: "",
      translated_text: "",
      /** "" | "stale" (last_hit_at IS NULL) | "active" (last_hit_at IS NOT NULL) */
      last_hit: "",
    },
  };

  function segBuildQueryParams() {
    const params = new URLSearchParams();
    params.set("page", String(seg.currentPage));
    params.set("pageSize", String(seg.pageSize));
    if (seg.filters.filename) params.set("filename", seg.filters.filename);
    if (seg.filters.locale) params.set("locale", seg.filters.locale);
    if (seg.filters.model) params.set("model", seg.filters.model);
    if (seg.filters.source_hash) params.set("source_hash", seg.filters.source_hash);
    if (seg.filters.source_text) params.set("source_text", seg.filters.source_text);
    if (seg.filters.translated_text) params.set("translated_text", seg.filters.translated_text);
    if (seg.filters.last_hit === "stale") params.set("last_hit_at_null", "true");
    if (seg.filters.last_hit === "active") params.set("last_hit_at_not_null", "true");
    return params.toString();
  }

  async function segFetchTranslations() {
    const res = await fetch(`/api/translations?${segBuildQueryParams()}`);
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }

  async function segFetchFilepaths() {
    const res = await fetch("/api/filepaths");
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }

  function segRenderTable(rows) {
    const tbody = document.getElementById("seg-table-body");
    tbody.innerHTML = "";

    for (const row of rows) {
      const tr = document.createElement("tr");
      tr.dataset.sourceHash = row.source_hash;
      tr.dataset.locale = row.locale;

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "icon-btn";
      editBtn.title = t("Edit");
      editBtn.textContent = "\u270F\uFE0F";
      editBtn.addEventListener("click", () => segOpenEditModal(row));

      const logLinksBtn = document.createElement("button");
      logLinksBtn.type = "button";
      logLinksBtn.className = "icon-btn log-links-btn";
      logLinksBtn.title = t("Show file links in server console");
      logLinksBtn.textContent = "\uD83D\uDD17";
      logLinksBtn.addEventListener("click", (e) => segLogLinksToServer(row, e));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "icon-btn delete-btn";
      deleteBtn.title = t("Delete");
      deleteBtn.textContent = "\u274C";
      deleteBtn.addEventListener("click", () => segDeleteRow(row));

      const lineVal = row.start_line != null ? String(row.start_line) : "";
      tr.innerHTML = `
        <td>${escapeHtml(row.filepath || "")}</td>
        <td>${escapeHtml(lineVal)}</td>
        <td><code>${escapeHtml(row.source_hash)}</code></td>
        <td class="source-text" title="${escapeHtml(row.source_text || "")}">${escapeHtml(truncate(row.source_text, 200))}</td>
        <td>${escapeHtml(row.locale)}</td>
        <td class="translated-text" title="${escapeHtml(placeholderIssueTitle(row.placeholderIssue ? [row.placeholderIssue] : []) || row.translated_text || "")}">${row.placeholderIssue ? '<span class="placeholder-issue" title="' + escapeHtml(row.placeholderIssue) + '">\u26A0</span> ' : ""}${row.glossaryReviewCorrection ? '<span class="placeholder-issue" title="' + escapeHtml(t("Approved glossary-review correction overrides this cache row")) + '">\u26A0</span> ' : ""}${escapeHtml(truncate(row.translated_text, 200))}</td>
        <td>${escapeHtml(row.model || "")}</td>
        <td>${escapeHtml(row.created_at || "")}</td>
        <td class="last-hit-at ${row.last_hit_at ? "" : "stale"}" title="${escapeHtml(row.last_hit_at || "null")}">${escapeHtml(row.last_hit_at || "\u2014")}</td>
        <td class="actions"></td>
      `;
      tr.querySelector(".actions").append(editBtn, logLinksBtn, deleteBtn);
      tbody.appendChild(tr);
    }
  }

  function segUpdatePagination(data) {
    seg.total = data.total;
    const totalPages = Math.max(1, Math.ceil(seg.total / seg.pageSize));

    const info = t("Showing {{from}}\u2013{{to}} of {{total}}", {
      from: (seg.currentPage - 1) * seg.pageSize + 1,
      to: Math.min(seg.currentPage * seg.pageSize, seg.total),
      total: seg.total,
    });
    document.getElementById("seg-pagination-info").textContent = info;
    document.getElementById("seg-pagination-info-bottom").textContent = info;

    const pi = t("Page {{page}} of {{totalPages}}", { page: seg.currentPage, totalPages });
    document.getElementById("seg-page-indicator").textContent = pi;
    document.getElementById("seg-page-indicator-bottom").textContent = pi;

    document.getElementById("seg-btn-prev").disabled = seg.currentPage <= 1;
    document.getElementById("seg-btn-next").disabled = seg.currentPage >= totalPages;
    document.getElementById("seg-btn-prev-bottom").disabled = seg.currentPage <= 1;
    document.getElementById("seg-btn-next-bottom").disabled = seg.currentPage >= totalPages;
  }

  async function segLoadData() {
    try {
      const data = await segFetchTranslations();
      segRenderTable(data.rows);
      segUpdatePagination(data);
    } catch (err) {
      alert(t("Error loading data: {{message}}", { message: err.message }));
    } finally {
      const applyBtn = document.getElementById("seg-btn-apply");
      if (applyBtn) {
        applyBtn.textContent = t("Apply");
        applyBtn.disabled = false;
      }
    }
  }

  function segFillFilepathSelects(filepaths) {
    const del = document.getElementById("seg-select-filepath");
    const filterFp = document.getElementById("seg-filter-filepath-select");
    const preserveDel = del.value;
    const preserveFilter = filterFp.value;
    for (const sel of [del, filterFp]) {
      const preserved = sel === del ? preserveDel : preserveFilter;
      sel.innerHTML = '<option value="">' + escapeHtml(t("-- Select filepath --")) + "</option>";
      for (const fp of filepaths) {
        const opt = document.createElement("option");
        opt.value = fp;
        opt.textContent = fp;
        sel.appendChild(opt);
      }
      if (preserved && Array.from(sel.options).some((o) => o.value === preserved)) {
        sel.value = preserved;
      }
    }
  }

  async function segLoadFilepaths() {
    try {
      const data = await segFetchFilepaths();
      segFillFilepathSelects(data.filepaths);
    } catch (err) {
      console.error("Error loading filepaths:", err);
    }
  }

  /** Keep filter filepath select aligned when filename exactly matches a known path. */
  function segSyncFilterFilepathSelect() {
    const fn = document.getElementById("seg-filter-filename").value.trim();
    const sel = document.getElementById("seg-filter-filepath-select");
    if (!fn || !Array.from(sel.options).some((o) => o.value === fn)) {
      sel.value = "";
    } else {
      sel.value = fn;
    }
  }

  function segOpenEditModal(row) {
    seg.editingRow = row;
    document.getElementById("seg-modal-textarea").value = row.translated_text || "";
    document.getElementById("seg-modal-overlay").classList.remove("hidden");
  }

  function segCloseEditModal() {
    seg.editingRow = null;
    document.getElementById("seg-modal-overlay").classList.add("hidden");
  }

  function placeholderIssueTitle(messages) {
    if (!messages || messages.length === 0) return "";
    return messages.join("; ");
  }

  function confirmPlaceholderSave(issue) {
    return window.confirm(
      t("This translation changes a placeholder ({{issue}}). Save it anyway?", {
        issue: typeof issue === "string" ? issue : "",
      })
    );
  }

  async function segPatchTranslation(newText, accepted) {
    const flags = accepted || {};
    const res = await fetch("/api/translations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source_hash: seg.editingRow.source_hash,
        locale: seg.editingRow.locale,
        translated_text: newText,
        ...(flags.script ? { confirm_script_issue: true } : {}),
        ...(flags.placeholder ? { confirm_placeholder_issue: true } : {}),
      }),
    });
    let body = {};
    try {
      body = await res.json();
    } catch {
      body = {};
    }
    if (res.status === 409 && body.code === "script_issue" && !flags.script) {
      const ok = window.confirm(
        t(
          "This translation does not use the expected writing system ({{issue}}). Save it anyway?",
          {
            issue: typeof body.error === "string" ? body.error : "",
          }
        )
      );
      if (!ok) return false;
      return segPatchTranslation(newText, { ...flags, script: true });
    }
    if (res.status === 409 && body.code === "placeholder_issue" && !flags.placeholder) {
      if (!confirmPlaceholderSave(body.error)) return false;
      return segPatchTranslation(newText, { ...flags, placeholder: true });
    }
    if (!res.ok) {
      throw new Error(typeof body.error === "string" ? body.error : res.statusText);
    }
    return true;
  }

  async function segSaveEdit() {
    if (!seg.editingRow) return;
    const newText = document.getElementById("seg-modal-textarea").value;
    try {
      const saved = await segPatchTranslation(newText, false);
      if (!saved) return;
      segCloseEditModal();
      await segLoadData();
    } catch (err) {
      alert(t("Error saving: {{message}}", { message: err.message }));
    }
  }

  async function segLogLinksToServer(row, e) {
    try {
      const res = await fetch("/api/log-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filepath: row.filepath,
          start_line: row.start_line,
          locale: row.locale,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const btn = e && e.target && e.target.closest(".log-links-btn");
      if (btn) {
        const origTitle = btn.title;
        btn.title = t("Links logged to server console");
        setTimeout(() => {
          btn.title = origTitle;
        }, 2000);
      }
    } catch (err) {
      alert(t("Error logging links: {{message}}", { message: err.message }));
    }
  }

  async function segDeleteRow(row) {
    if (!confirm(t("Delete this translation?"))) return;
    try {
      const sourceHashEnc = encodeURIComponent(row.source_hash);
      const localeEnc = encodeURIComponent(row.locale);
      const res = await fetch(`/api/translations/${sourceHashEnc}/${localeEnc}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(await res.text());
      await segLoadData();
      await segLoadFilepaths();
    } catch (err) {
      alert(t("Error deleting: {{message}}", { message: err.message }));
    }
  }

  async function segDeleteFiltered() {
    const count = seg.total;
    if (count === 0) {
      alert(t("No entries to delete."));
      return;
    }
    if (!confirm(t("Delete all {{count}} filtered translations?", { plurals: true, count })))
      return;
    try {
      const params = new URLSearchParams();
      if (seg.filters.filename) params.set("filename", seg.filters.filename);
      if (seg.filters.locale) params.set("locale", seg.filters.locale);
      if (seg.filters.model) params.set("model", seg.filters.model);
      if (seg.filters.source_hash) params.set("source_hash", seg.filters.source_hash);
      if (seg.filters.source_text) params.set("source_text", seg.filters.source_text);
      if (seg.filters.translated_text) params.set("translated_text", seg.filters.translated_text);
      if (seg.filters.last_hit === "stale") params.set("last_hit_at_null", "true");
      if (seg.filters.last_hit === "active") params.set("last_hit_at_not_null", "true");
      const qs = params.toString();
      const res = await fetch(`/api/translations/by-filters${qs ? "?" + qs : ""}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      alert(t("Deleted {{count}} translations.", { plurals: true, count: data.deleted }));
      await segLoadData();
      await segLoadFilepaths();
      await segLoadLocales();
      await segLoadModels();
    } catch (err) {
      alert(t("Error deleting: {{message}}", { message: err.message }));
    }
  }

  async function segDeleteByFilepath() {
    const filepath = document.getElementById("seg-select-filepath").value;
    if (!filepath) return;
    if (!confirm(t('Delete all translations for "{{filepath}}"?', { filepath }))) return;
    try {
      const res = await fetch(
        `/api/translations/by-filepath?filepath=${encodeURIComponent(filepath)}`,
        {
          method: "DELETE",
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      alert(t("Deleted {{count}} translations.", { plurals: true, count: data.deleted }));
      document.getElementById("seg-select-filepath").value = "";
      document.getElementById("seg-btn-delete-filepath").disabled = true;
      await segLoadData();
      await segLoadFilepaths();
    } catch (err) {
      alert(t("Error deleting: {{message}}", { message: err.message }));
    }
  }

  async function segLoadLocales() {
    try {
      const res = await fetch("/api/locales");
      if (!res.ok) return;
      const data = await res.json();
      document.getElementById("seg-th-source-text").textContent = formatWithSourceLocale(
        t("Source text"),
        data.sourceLocale
      );
      const select = document.getElementById("seg-filter-locale");
      select.innerHTML = '<option value="">' + escapeHtml(t("All locales")) + "</option>";
      for (const loc of data.locales) {
        const opt = document.createElement("option");
        opt.value = loc;
        opt.textContent = loc;
        select.appendChild(opt);
      }
    } catch (err) {
      console.error("Error loading locales:", err);
    }
  }

  async function segLoadModels() {
    try {
      const res = await fetch("/api/models");
      if (!res.ok) return;
      const data = await res.json();
      const select = document.getElementById("seg-filter-model");
      select.innerHTML = '<option value="">' + escapeHtml(t("All models")) + "</option>";
      for (const model of data.models) {
        const opt = document.createElement("option");
        opt.value = model;
        opt.textContent = model;
        select.appendChild(opt);
      }
    } catch (err) {
      console.error("Error loading models:", err);
    }
  }

  function segApplyFilters() {
    seg.filters.filename = document.getElementById("seg-filter-filename").value.trim();
    segSyncFilterFilepathSelect();
    seg.filters.locale = document.getElementById("seg-filter-locale").value.trim();
    seg.filters.model = document.getElementById("seg-filter-model").value.trim();
    seg.filters.source_hash = document.getElementById("seg-filter-source-hash").value.trim();
    seg.filters.source_text = document.getElementById("seg-filter-source-text").value.trim();
    seg.filters.translated_text = document
      .getElementById("seg-filter-translated-text")
      .value.trim();
    seg.filters.last_hit = document.getElementById("seg-filter-last-hit").value;
    seg.currentPage = 1;
    const applyBtn = document.getElementById("seg-btn-apply");
    if (applyBtn) {
      applyBtn.textContent = t("Loading…");
      applyBtn.disabled = true;
    }
    segLoadData();
  }

  function segClearFilters() {
    document.getElementById("seg-filter-filename").value = "";
    document.getElementById("seg-filter-filepath-select").value = "";
    document.getElementById("seg-filter-locale").value = "";
    document.getElementById("seg-filter-model").value = "";
    document.getElementById("seg-filter-source-hash").value = "";
    document.getElementById("seg-filter-source-text").value = "";
    document.getElementById("seg-filter-translated-text").value = "";
    document.getElementById("seg-filter-last-hit").value = "";
    segApplyFilters();
  }

  function segInit() {
    document.getElementById("seg-btn-apply").addEventListener("click", segApplyFilters);
    document.getElementById("seg-btn-clear").addEventListener("click", segClearFilters);
    document.getElementById("seg-filter-filename").addEventListener("keydown", (e) => {
      if (e.key === "Enter") segApplyFilters();
    });
    document.getElementById("seg-filter-source-hash").addEventListener("keydown", (e) => {
      if (e.key === "Enter") segApplyFilters();
    });
    document.getElementById("seg-filter-source-text").addEventListener("keydown", (e) => {
      if (e.key === "Enter") segApplyFilters();
    });
    document.getElementById("seg-filter-translated-text").addEventListener("keydown", (e) => {
      if (e.key === "Enter") segApplyFilters();
    });
    document.getElementById("seg-filter-locale").addEventListener("change", segApplyFilters);
    document.getElementById("seg-filter-model").addEventListener("change", segApplyFilters);
    document.getElementById("seg-filter-last-hit").addEventListener("change", segApplyFilters);
    document.getElementById("seg-filter-filepath-select").addEventListener("change", (e) => {
      document.getElementById("seg-filter-filename").value = e.target.value;
      segApplyFilters();
    });

    document.getElementById("seg-select-filepath").addEventListener("change", (e) => {
      document.getElementById("seg-btn-delete-filepath").disabled = !e.target.value;
    });
    document
      .getElementById("seg-btn-delete-filepath")
      .addEventListener("click", segDeleteByFilepath);
    document.getElementById("seg-btn-delete-filtered").addEventListener("click", segDeleteFiltered);

    function prev() {
      if (seg.currentPage > 1) {
        seg.currentPage--;
        segLoadData();
      }
    }
    function next() {
      if (seg.currentPage < Math.ceil(seg.total / seg.pageSize)) {
        seg.currentPage++;
        segLoadData();
      }
    }
    document.getElementById("seg-btn-prev").addEventListener("click", prev);
    document.getElementById("seg-btn-next").addEventListener("click", next);
    document.getElementById("seg-btn-prev-bottom").addEventListener("click", prev);
    document.getElementById("seg-btn-next-bottom").addEventListener("click", next);

    document.getElementById("seg-page-size").addEventListener("change", (e) => {
      seg.pageSize = parseInt(e.target.value, 10);
      seg.currentPage = 1;
      segLoadData();
    });

    document.getElementById("seg-btn-modal-cancel").addEventListener("click", segCloseEditModal);
    document.getElementById("seg-btn-modal-save").addEventListener("click", segSaveEdit);
    document.getElementById("seg-modal-overlay").addEventListener("click", (e) => {
      if (e.target === e.currentTarget) segCloseEditModal();
    });

    seg.pageSize = parseInt(document.getElementById("seg-page-size").value, 10);
    segLoadData();
    segLoadFilepaths();
    segLoadLocales();
    segLoadModels();
  }

  // ---------- Failures ----------
  const failState = {
    currentPage: 1,
    pageSize: FAIL_PAGE_SIZE,
    total: 0,
    filters: {
      filename: "",
      locale: "",
      model: "",
      quality_error: "",
      fatal: "",
      source_hash: "",
      source_text: "",
      error_message: "",
    },
    sort: "failures_desc",
  };

  function failBuildParams(includePaging) {
    const params = new URLSearchParams();
    if (includePaging) {
      params.set("page", String(failState.currentPage));
      params.set("pageSize", String(failState.pageSize));
      params.set("sort", failState.sort);
    }
    if (failState.filters.filename) params.set("filename", failState.filters.filename);
    if (failState.filters.locale) params.set("locale", failState.filters.locale);
    if (failState.filters.model) params.set("model", failState.filters.model);
    if (failState.filters.quality_error)
      params.set("quality_error", failState.filters.quality_error);
    if (failState.filters.fatal === "true") params.set("fatal", "true");
    if (failState.filters.source_hash) params.set("source_hash", failState.filters.source_hash);
    if (failState.filters.source_text) params.set("source_text", failState.filters.source_text);
    if (failState.filters.error_message)
      params.set("error_message", failState.filters.error_message);
    return params.toString();
  }

  async function failFetchRows() {
    const res = await fetch(`/api/translation-failures?${failBuildParams(true)}`);
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }

  async function failFetchSummary() {
    const res = await fetch(`/api/translation-failures/summary?${failBuildParams(false)}`);
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }

  async function failFetchQualityErrors() {
    const res = await fetch("/api/failure-quality-errors");
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }

  function failRenderTable(rows) {
    const tbody = document.getElementById("fail-table-body");
    tbody.innerHTML = "";
    for (const row of rows) {
      const tr = document.createElement("tr");
      tr.className = "fail-main-row";
      const linkBtn = document.createElement("button");
      linkBtn.type = "button";
      linkBtn.className = "icon-btn log-links-btn";
      linkBtn.title = t("Show source file/line in server console");
      linkBtn.textContent = "\uD83D\uDD17";
      linkBtn.disabled = !row.filepath;
      linkBtn.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
      });
      linkBtn.addEventListener("click", (e) => {
        e.stopPropagation();
      });
      linkBtn.addEventListener("click", (e) => segLogLinksToServer(row, e));
      const failureModelHtml = escapeHtml(row.model || "").replace(/\n/g, "<br>");
      const cacheModelRaw =
        row.translation_model != null ? String(row.translation_model).trim() : "";
      const cacheModelHtml =
        cacheModelRaw !== ""
          ? `<span class="fail-cache-translation-model" title="${escapeHtml(
              t("Model that successfully translated this segment")
            )}">${escapeHtml(cacheModelRaw)}</span>`
          : "";
      const modelCellHtml = (() => {
        const parts = [];
        if (failureModelHtml) parts.push(failureModelHtml);
        if (cacheModelHtml) parts.push(cacheModelHtml);
        if (parts.length === 0) return "\u2014";
        return parts.join("<br>");
      })();
      const qualityHtml = escapeHtml(row.quality_error || "").replace(/\n/g, "<br>");
      const errorHtml = escapeHtml(row.error_message || "").replace(/\n/g, "<br>");
      tr.innerHTML = `
        <td>${escapeHtml(row.filepath || "")}</td>
        <td>${escapeHtml(row.start_line != null ? String(row.start_line) : "")}</td>
        <td>${escapeHtml(row.locale)}</td>
        <td><code>${escapeHtml(row.source_hash)}</code></td>
        <td class="source-text" title="${escapeHtml(t("click to see the full source text"))}">${escapeHtml(truncate(row.source_text, 200))}</td>
        <td>${modelCellHtml}</td>
        <td>${escapeHtml(row.model_order != null ? String(row.model_order) : "\u2014")}</td>
        <td>${qualityHtml || "\u2014"}</td>
        <td title="${escapeHtml(row.error_message || "")}">${errorHtml || "\u2014"}</td>
        <td>${row.fatal === 1 ? escapeHtml(t("Yes")) : escapeHtml(t("No"))}</td>
        <td class="actions"></td>
      `;
      tr.querySelector(".actions").append(linkBtn);
      const skipTerm = /Glossary label missing: "([^"]+)" should include/.exec(
        row.error_message || ""
      );
      if (skipTerm && skipTerm[1]) {
        const skipBtn = document.createElement("button");
        skipBtn.type = "button";
        skipBtn.textContent = t("Add skip");
        skipBtn.title = t("Skip the glossary label check for this term and locale");
        skipBtn.addEventListener("pointerdown", (e) => {
          e.stopPropagation();
        });
        skipBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          try {
            await addGlossaryLabelSkip({
              term: skipTerm[1],
              locales: [row.locale],
              ...(row.filepath ? { files: [row.filepath] } : {}),
              note: t("Added from the Failures tab"),
            });
            setStatus(
              document.getElementById("fail-summary"),
              t("Skip saved for {{term}} ({{locale}})", {
                term: skipTerm[1],
                locale: row.locale,
              }),
              true
            );
          } catch (err) {
            alert(t("Error saving skip: {{message}}", { message: err.message || String(err) }));
          }
        });
        tr.querySelector(".actions").append(skipBtn);
      }
      tbody.appendChild(tr);

      const detailTr = document.createElement("tr");
      detailTr.className = "fail-detail-row hidden-ui";
      const rejectedBlock =
        row.rejected_text && String(row.rejected_text).trim()
          ? `<div class="fail-detail-title">${escapeHtml(t("Rejected translation"))}</div><pre>${escapeHtml(row.rejected_text)}</pre>`
          : "";
      detailTr.innerHTML = `
        <td colspan="11">
          <div class="fail-detail-content">
            <div class="fail-detail-title">${escapeHtml(t("Full source text"))}</div>
            <pre>${escapeHtml(row.source_text || "")}</pre>
            ${rejectedBlock}
          </div>
        </td>
      `;
      tbody.appendChild(detailTr);

      const toggleRow = () => {
        detailTr.classList.toggle("hidden-ui");
        tr.classList.toggle("expanded", !detailTr.classList.contains("hidden-ui"));
      };
      /** Avoid toggling when the user was selecting text (click after drag) or copy-pasting. */
      let failTogglePtrDown = null;
      const failToggleOnPointerDown = (e) => {
        if (e.button !== 0) return;
        failTogglePtrDown = { x: e.clientX, y: e.clientY };
      };
      const failToggleOnClick = (e) => {
        if (e.button !== 0) return;
        const sel = window.getSelection();
        if (sel && sel.toString().length > 0) {
          failTogglePtrDown = null;
          return;
        }
        if (failTogglePtrDown) {
          const dx = e.clientX - failTogglePtrDown.x;
          const dy = e.clientY - failTogglePtrDown.y;
          failTogglePtrDown = null;
          if (Math.hypot(dx, dy) > 8) return;
        }
        toggleRow();
      };
      tr.addEventListener("pointerdown", failToggleOnPointerDown);
      detailTr.addEventListener("pointerdown", failToggleOnPointerDown);
      tr.addEventListener("click", failToggleOnClick);
      detailTr.addEventListener("click", failToggleOnClick);
    }
  }

  function failUpdatePagination(data) {
    failState.total = data.total;
    const totalPages = Math.max(1, Math.ceil(failState.total / failState.pageSize));
    const info = t("Showing {{from}}\u2013{{to}} of {{total}}", {
      from: (failState.currentPage - 1) * failState.pageSize + 1,
      to: Math.min(failState.currentPage * failState.pageSize, failState.total),
      total: failState.total,
    });
    document.getElementById("fail-pagination-info").textContent = info;
    document.getElementById("fail-pagination-info-bottom").textContent = info;
    const pi = t("Page {{page}} of {{totalPages}}", { page: failState.currentPage, totalPages });
    document.getElementById("fail-page-indicator").textContent = pi;
    document.getElementById("fail-page-indicator-bottom").textContent = pi;
    document.getElementById("fail-btn-prev").disabled = failState.currentPage <= 1;
    document.getElementById("fail-btn-next").disabled = failState.currentPage >= totalPages;
    document.getElementById("fail-btn-prev-bottom").disabled = failState.currentPage <= 1;
    document.getElementById("fail-btn-next-bottom").disabled = failState.currentPage >= totalPages;
  }

  function failRenderSummary(summary) {
    const el = document.getElementById("fail-summary");
    setStatus(
      el,
      t(
        "Segments with failures: {{segmentsWithFailure}} | 1 failure: {{segmentsWith1Failure}} | 2 failures: {{segmentsWith2Failures}} | 3+ failures: {{segmentsWith3OrMoreFailures}}",
        {
          segmentsWithFailure: summary.segmentsWithFailure,
          segmentsWith1Failure: summary.segmentsWith1Failure,
          segmentsWith2Failures: summary.segmentsWith2Failures,
          segmentsWith3OrMoreFailures: summary.segmentsWith3OrMoreFailures,
        }
      ),
      true
    );
  }

  async function failLoadRowsAndSummary() {
    try {
      const [data, summary] = await Promise.all([failFetchRows(), failFetchSummary()]);
      failRenderTable(data.rows);
      failUpdatePagination(data);
      failRenderSummary(summary);
    } catch (err) {
      alert(t("Error loading failures: {{message}}", { message: err.message }));
    }
  }

  async function failLoadFilterOptions() {
    try {
      const [locRes, modelRes, qRes] = await Promise.all([
        fetch("/api/locales"),
        fetch("/api/models"),
        failFetchQualityErrors(),
      ]);
      if (locRes.ok) {
        const locData = await locRes.json();
        const sel = document.getElementById("fail-filter-locale");
        const prev = sel.value;
        sel.innerHTML = '<option value="">' + escapeHtml(t("All locales")) + "</option>";
        for (const loc of locData.locales || []) {
          const opt = document.createElement("option");
          opt.value = loc;
          opt.textContent = loc;
          sel.appendChild(opt);
        }
        if (prev && Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
      }
      if (modelRes.ok) {
        const modelData = await modelRes.json();
        const sel = document.getElementById("fail-filter-model");
        const prev = sel.value;
        sel.innerHTML = '<option value="">' + escapeHtml(t("All models")) + "</option>";
        for (const model of modelData.models || []) {
          const opt = document.createElement("option");
          opt.value = model;
          opt.textContent = model;
          sel.appendChild(opt);
        }
        if (prev && Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
      }
      const qualitySel = document.getElementById("fail-filter-quality");
      const prevQuality = qualitySel.value;
      qualitySel.innerHTML =
        '<option value="">' + escapeHtml(t("All quality errors")) + "</option>";
      for (const q of qRes.qualityErrors || []) {
        const opt = document.createElement("option");
        opt.value = q;
        opt.textContent = q;
        qualitySel.appendChild(opt);
      }
      if (prevQuality && Array.from(qualitySel.options).some((o) => o.value === prevQuality)) {
        qualitySel.value = prevQuality;
      }
    } catch (err) {
      console.error("Error loading failure filter options:", err);
    }
  }

  function failApplyFilters() {
    failState.filters.filename = document.getElementById("fail-filter-filename").value.trim();
    failState.filters.locale = document.getElementById("fail-filter-locale").value.trim();
    failState.filters.model = document.getElementById("fail-filter-model").value.trim();
    failState.filters.quality_error = document.getElementById("fail-filter-quality").value.trim();
    failState.filters.fatal = document.getElementById("fail-filter-fatal").value.trim();
    failState.filters.source_hash = document.getElementById("fail-filter-source-hash").value.trim();
    failState.filters.source_text = document.getElementById("fail-filter-source-text").value.trim();
    failState.filters.error_message = document
      .getElementById("fail-filter-error-message")
      .value.trim();
    failState.sort = document.getElementById("fail-sort").value || "failures_desc";
    failState.currentPage = 1;
    failLoadRowsAndSummary();
  }

  function failClearFilters() {
    document.getElementById("fail-filter-filename").value = "";
    document.getElementById("fail-filter-locale").value = "";
    document.getElementById("fail-filter-model").value = "";
    document.getElementById("fail-filter-quality").value = "";
    document.getElementById("fail-filter-fatal").value = "";
    document.getElementById("fail-filter-source-hash").value = "";
    document.getElementById("fail-filter-source-text").value = "";
    document.getElementById("fail-filter-error-message").value = "";
    document.getElementById("fail-sort").value = "failures_desc";
    failApplyFilters();
  }

  function failInit() {
    document.getElementById("fail-btn-apply").addEventListener("click", failApplyFilters);
    document.getElementById("fail-btn-clear").addEventListener("click", failClearFilters);
    document.getElementById("fail-filter-locale").addEventListener("change", failApplyFilters);
    document.getElementById("fail-filter-model").addEventListener("change", failApplyFilters);
    document.getElementById("fail-filter-quality").addEventListener("change", failApplyFilters);
    document.getElementById("fail-filter-fatal").addEventListener("change", failApplyFilters);
    document.getElementById("fail-sort").addEventListener("change", failApplyFilters);
    for (const id of [
      "fail-filter-filename",
      "fail-filter-source-hash",
      "fail-filter-source-text",
      "fail-filter-error-message",
    ]) {
      document.getElementById(id).addEventListener("keydown", (e) => {
        if (e.key === "Enter") failApplyFilters();
      });
    }
    function prev() {
      if (failState.currentPage > 1) {
        failState.currentPage--;
        failLoadRowsAndSummary();
      }
    }
    function next() {
      if (failState.currentPage < Math.ceil(failState.total / failState.pageSize)) {
        failState.currentPage++;
        failLoadRowsAndSummary();
      }
    }
    document.getElementById("fail-btn-prev").addEventListener("click", prev);
    document.getElementById("fail-btn-next").addEventListener("click", next);
    document.getElementById("fail-btn-prev-bottom").addEventListener("click", prev);
    document.getElementById("fail-btn-next-bottom").addEventListener("click", next);
    failLoadFilterOptions();
    failLoadRowsAndSummary();
  }

  // ---------- Markdown source issues ----------
  const mdissState = {
    currentPage: 1,
    pageSize: MDISS_PAGE_SIZE,
    total: 0,
    filters: {
      filename: "",
      issue_code: "",
      source_hash: "",
    },
    sort: "filepath_line_asc",
  };

  function mdissBuildParams(includePaging) {
    const params = new URLSearchParams();
    if (includePaging) {
      params.set("page", String(mdissState.currentPage));
      params.set("pageSize", String(mdissState.pageSize));
      params.set("sort", mdissState.sort);
    }
    if (mdissState.filters.filename) params.set("filename", mdissState.filters.filename);
    if (mdissState.filters.issue_code) params.set("issue_code", mdissState.filters.issue_code);
    if (mdissState.filters.source_hash) params.set("source_hash", mdissState.filters.source_hash);
    return params.toString();
  }

  async function mdissFetchRows() {
    const res = await fetch(`/api/markdown-source-issues?${mdissBuildParams(true)}`);
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }

  async function mdissFetchSummary() {
    const res = await fetch(`/api/markdown-source-issues/summary?${mdissBuildParams(false)}`);
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }

  async function mdissFetchIssueCodes() {
    const res = await fetch("/api/markdown-source-issue-codes");
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }

  async function mdissLogLinks(row, e) {
    try {
      const locRes = await fetch("/api/locales");
      if (!locRes.ok) throw new Error(await locRes.text());
      const locData = await locRes.json();
      const locale = locData.sourceLocale || "en";
      const res = await fetch("/api/log-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filepath: row.filepath,
          start_line: row.start_line,
          locale,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const btn = e && e.target && e.target.closest(".log-links-btn");
      if (btn) {
        const origTitle = btn.title;
        btn.title = t("Links logged to server console");
        setTimeout(() => {
          btn.title = origTitle;
        }, 2000);
      }
    } catch (err) {
      alert(t("Error logging links: {{message}}", { message: err.message }));
    }
  }

  function mdissRenderTable(rows) {
    const tbody = document.getElementById("mdiss-table-body");
    tbody.innerHTML = "";
    for (const row of rows) {
      const tr = document.createElement("tr");
      const linkBtn = document.createElement("button");
      linkBtn.type = "button";
      linkBtn.className = "icon-btn log-links-btn";
      linkBtn.title = t("Show source file/line in server console");
      linkBtn.textContent = "\uD83D\uDD17";
      linkBtn.disabled = !row.filepath;
      linkBtn.addEventListener("pointerdown", (ev) => {
        ev.stopPropagation();
      });
      linkBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        mdissLogLinks(row, ev);
      });
      tr.innerHTML = `
        <td>${escapeHtml(row.filepath || "")}</td>
        <td>${escapeHtml(row.start_line != null ? String(row.start_line) : "")}</td>
        <td><code>${escapeHtml(row.source_hash)}</code></td>
        <td><code>${escapeHtml(row.issue_code)}</code></td>
        <td class="source-text">${escapeHtml(truncate(row.detail, 400))}</td>
        <td>${escapeHtml(row.scanned_at || "")}</td>
        <td class="actions"></td>
      `;
      tr.querySelector(".actions").append(linkBtn);
      tbody.appendChild(tr);
    }
  }

  function mdissUpdatePagination(data) {
    mdissState.total = data.total;
    const totalPages = Math.max(1, Math.ceil(mdissState.total / mdissState.pageSize));
    const lo = (mdissState.currentPage - 1) * mdissState.pageSize + 1;
    const hi = Math.min(mdissState.currentPage * mdissState.pageSize, mdissState.total);
    const info =
      mdissState.total === 0
        ? t("No rows")
        : t("Showing {{from}}\u2013{{to}} of {{total}}", {
            from: lo,
            to: hi,
            total: mdissState.total,
          });
    document.getElementById("mdiss-pagination-info").textContent = info;
    document.getElementById("mdiss-pagination-info-bottom").textContent = info;
    const pi = t("Page {{page}} of {{totalPages}}", { page: mdissState.currentPage, totalPages });
    document.getElementById("mdiss-page-indicator").textContent = pi;
    document.getElementById("mdiss-page-indicator-bottom").textContent = pi;
    document.getElementById("mdiss-btn-prev").disabled = mdissState.currentPage <= 1;
    document.getElementById("mdiss-btn-next").disabled = mdissState.currentPage >= totalPages;
    document.getElementById("mdiss-btn-prev-bottom").disabled = mdissState.currentPage <= 1;
    document.getElementById("mdiss-btn-next-bottom").disabled =
      mdissState.currentPage >= totalPages;
  }

  function mdissRenderSummary(summary) {
    const el = document.getElementById("mdiss-summary");
    const parts = [t("Issue rows: {{rowsWithIssues}}", { rowsWithIssues: summary.rowsWithIssues })];
    const codes = summary.byCode || {};
    const keys = Object.keys(codes).sort();
    for (const k of keys) {
      parts.push(`${k}: ${codes[k]}`);
    }
    setStatus(el, parts.join(" | "), summary.rowsWithIssues === 0);
  }

  async function mdissLoadRowsAndSummary() {
    try {
      const [data, summary] = await Promise.all([mdissFetchRows(), mdissFetchSummary()]);
      mdissRenderTable(data.rows);
      mdissUpdatePagination(data);
      mdissRenderSummary(summary);
    } catch (err) {
      alert(t("Error loading markdown issues: {{message}}", { message: err.message }));
    }
  }

  async function mdissLoadFilterOptions() {
    try {
      const qRes = await mdissFetchIssueCodes();
      const sel = document.getElementById("mdiss-filter-issue-code");
      const prev = sel.value;
      sel.innerHTML = '<option value="">' + escapeHtml(t("All issue codes")) + "</option>";
      for (const q of qRes.issueCodes || []) {
        const opt = document.createElement("option");
        opt.value = q;
        opt.textContent = q;
        sel.appendChild(opt);
      }
      if (prev && Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
    } catch (err) {
      console.error("Error loading markdown issue codes:", err);
    }
  }

  function mdissApplyFilters() {
    mdissState.filters.filename = document.getElementById("mdiss-filter-filename").value.trim();
    mdissState.filters.issue_code = document.getElementById("mdiss-filter-issue-code").value.trim();
    mdissState.filters.source_hash = document
      .getElementById("mdiss-filter-source-hash")
      .value.trim();
    mdissState.sort = document.getElementById("mdiss-sort").value || "filepath_line_asc";
    mdissState.currentPage = 1;
    mdissLoadRowsAndSummary();
  }

  function mdissClearFilters() {
    document.getElementById("mdiss-filter-filename").value = "";
    document.getElementById("mdiss-filter-issue-code").value = "";
    document.getElementById("mdiss-filter-source-hash").value = "";
    document.getElementById("mdiss-sort").value = "filepath_line_asc";
    mdissApplyFilters();
  }

  function mdissInit() {
    document.getElementById("mdiss-btn-apply").addEventListener("click", mdissApplyFilters);
    document.getElementById("mdiss-btn-clear").addEventListener("click", mdissClearFilters);
    document
      .getElementById("mdiss-filter-issue-code")
      .addEventListener("change", mdissApplyFilters);
    document.getElementById("mdiss-sort").addEventListener("change", mdissApplyFilters);
    for (const id of ["mdiss-filter-filename", "mdiss-filter-source-hash"]) {
      document.getElementById(id).addEventListener("keydown", (e) => {
        if (e.key === "Enter") mdissApplyFilters();
      });
    }
    function prev() {
      if (mdissState.currentPage > 1) {
        mdissState.currentPage--;
        mdissLoadRowsAndSummary();
      }
    }
    function next() {
      if (mdissState.currentPage < Math.ceil(mdissState.total / mdissState.pageSize)) {
        mdissState.currentPage++;
        mdissLoadRowsAndSummary();
      }
    }
    document.getElementById("mdiss-btn-prev").addEventListener("click", prev);
    document.getElementById("mdiss-btn-next").addEventListener("click", next);
    document.getElementById("mdiss-btn-prev-bottom").addEventListener("click", prev);
    document.getElementById("mdiss-btn-next-bottom").addEventListener("click", next);
    mdissLoadFilterOptions();
    mdissLoadRowsAndSummary();
  }

  // ---------- UI strings ----------
  const uiState = {
    meta: null,
    allEntries: [],
    /** One row per (entry × locale); each item is `{ entry, locale }`. */
    filteredRows: [],
    page: 1,
    editingEntry: null,
    editingLocale: null,
  };

  /** Selected locale filter, or empty string for "All locales". */
  function uiGetLocale() {
    const sel = document.getElementById("ui-edit-locale");
    return sel.value;
  }

  /** Locales to emit as table rows for one entry: filter picks one; otherwise all target locales (plus any extra keys in `translated`). */
  function uiLocalesForTableRows(entry) {
    const locFilter = uiGetLocale();
    if (locFilter) {
      return [locFilter];
    }
    const tl = (uiState.meta && uiState.meta.targetLocales) || [];
    const tr = entry.translated || {};
    const extra = Object.keys(tr).filter((k) => !tl.includes(k));
    extra.sort();
    if (tl.length) {
      return tl.concat(extra);
    }
    return Object.keys(tr).sort();
  }

  function uiCollectFilepaths(entries) {
    const set = new Set();
    for (const e of entries) {
      for (const loc of e.locations || []) {
        if (loc.file) set.add(loc.file);
      }
    }
    return Array.from(set).sort();
  }

  /** Unique non-empty model ids from `strings.json` entries (per-locale). */
  function uiCollectModels(entries) {
    const set = new Set();
    for (const e of entries) {
      const m = e.models || {};
      for (const v of Object.values(m)) {
        if (v != null && String(v).trim() !== "") set.add(String(v).trim());
      }
    }
    return Array.from(set).sort();
  }

  function uiFillFilepathSelect() {
    const sel = document.getElementById("ui-filter-filepath-select");
    const preserved = sel.value;
    const paths = uiCollectFilepaths(uiState.allEntries);
    sel.innerHTML = '<option value="">-- Select filepath --</option>';
    for (const fp of paths) {
      const opt = document.createElement("option");
      opt.value = fp;
      opt.textContent = fp;
      sel.appendChild(opt);
    }
    if (preserved && Array.from(sel.options).some((o) => o.value === preserved)) {
      sel.value = preserved;
    }
  }

  function uiFillModelSelect() {
    const sel = document.getElementById("ui-filter-model");
    const preserved = sel.value;
    const models = uiCollectModels(uiState.allEntries);
    sel.innerHTML = '<option value="">All models</option>';
    for (const model of models) {
      const opt = document.createElement("option");
      opt.value = model;
      opt.textContent = model;
      sel.appendChild(opt);
    }
    if (preserved && Array.from(sel.options).some((o) => o.value === preserved)) {
      sel.value = preserved;
    }
  }

  /** Keep filepath select aligned when filename exactly matches a known path. */
  function uiSyncFilterFilepathSelect() {
    const fn = document.getElementById("ui-filter-filename").value.trim();
    const sel = document.getElementById("ui-filter-filepath-select");
    if (!fn || !Array.from(sel.options).some((o) => o.value === fn)) {
      sel.value = "";
    } else {
      sel.value = fn;
    }
  }

  function uiApplyFiltersToList() {
    uiSyncFilterFilepathSelect();
    const idQ = document.getElementById("ui-filter-id").value.trim().toLowerCase();
    const filenamePartial = document
      .getElementById("ui-filter-filename")
      .value.trim()
      .toLowerCase();
    const filepathSel = document.getElementById("ui-filter-filepath-select").value;
    const srcQ = document.getElementById("ui-filter-source").value.trim().toLowerCase();
    const trQ = document.getElementById("ui-filter-translated").value.trim().toLowerCase();
    const modelQ = document.getElementById("ui-filter-model").value.trim();
    const rows = [];
    for (const e of uiState.allEntries) {
      if (idQ && !String(e.id).toLowerCase().includes(idQ)) continue;
      if (filepathSel) {
        const files = (e.locations || []).map((l) => l.file).filter(Boolean);
        if (!files.some((f) => f === filepathSel)) continue;
      }
      if (filenamePartial) {
        const files = (e.locations || []).map((l) => l.file).filter(Boolean);
        if (!files.some((f) => f.toLowerCase().includes(filenamePartial))) continue;
      }
      if (srcQ && !(e.source || "").toLowerCase().includes(srcQ)) continue;
      for (const locale of uiLocalesForTableRows(e)) {
        const t = (
          (e.translated || {})[locale] != null ? String((e.translated || {})[locale]) : ""
        ).toLowerCase();
        if (trQ && !t.includes(trQ)) continue;
        if (modelQ) {
          const rowModel = (e.models || {})[locale];
          const rowModelStr =
            rowModel != null && String(rowModel).trim() !== "" ? String(rowModel).trim() : "";
          if (rowModelStr !== modelQ) continue;
        }
        rows.push({ entry: e, locale });
      }
    }
    uiState.filteredRows = rows;
    uiState.page = 1;
  }

  function uiFormatLocations(locs) {
    if (!locs || !locs.length) return "\u2014";
    return locs.map((l) => `${l.file}:${l.line}`).join("; ");
  }

  function uiRenderTable() {
    const tbody = document.getElementById("ui-table-body");
    tbody.innerHTML = "";
    const total = uiState.filteredRows.length;
    const showPag = total > UI_PAGE_SIZE;
    document.getElementById("ui-pagination-wrap-top").classList.toggle("hidden-ui", !showPag);
    document.getElementById("ui-pagination-wrap-bottom").classList.toggle("hidden-ui", !showPag);

    const totalPages = Math.max(1, Math.ceil(total / UI_PAGE_SIZE) || 1);
    const page = Math.min(uiState.page, totalPages);
    uiState.page = page;
    const start = (page - 1) * UI_PAGE_SIZE;
    const slice = showPag
      ? uiState.filteredRows.slice(start, start + UI_PAGE_SIZE)
      : uiState.filteredRows;

    if (showPag) {
      const info = t("Showing {{from}}\u2013{{to}} of {{total}}", {
        from: total ? start + 1 : 0,
        to: Math.min(start + UI_PAGE_SIZE, total),
        total,
      });
      document.getElementById("ui-pagination-info").textContent = info;
      document.getElementById("ui-pagination-info-bottom").textContent = info;
      const pi = t("Page {{page}} of {{totalPages}}", { page, totalPages });
      document.getElementById("ui-page-indicator").textContent = pi;
      document.getElementById("ui-page-indicator-bottom").textContent = pi;
      document.getElementById("ui-btn-prev").disabled = page <= 1;
      document.getElementById("ui-btn-next").disabled = page >= totalPages;
      document.getElementById("ui-btn-prev-bottom").disabled = page <= 1;
      document.getElementById("ui-btn-next-bottom").disabled = page >= totalPages;
    }

    for (const { entry: e, locale: rowLocale } of slice) {
      const tr = document.createElement("tr");
      const trText =
        (e.translated || {})[rowLocale] != null ? String((e.translated || {})[rowLocale]) : "";
      const modelLabel =
        (e.models || {})[rowLocale] != null && String((e.models || {})[rowLocale]).trim() !== ""
          ? String((e.models || {})[rowLocale])
          : "\u2014";
      tr.innerHTML = `
        <td><code>${escapeHtml(e.id)}</code></td>
        <td title="${escapeHtml(uiFormatLocations(e.locations))}">${escapeHtml(truncate(uiFormatLocations(e.locations), 80))}</td>
        <td class="source-text">${escapeHtml(truncate(e.source, 200))}</td>
        <td>${escapeHtml(rowLocale)}</td>
        <td title="${escapeHtml(placeholderIssueTitle((e.placeholderIssuesByLocale || {})[rowLocale]) || trText)}">${(e.placeholderIssuesByLocale || {})[rowLocale] ? '<span class="placeholder-issue" title="' + escapeHtml(placeholderIssueTitle((e.placeholderIssuesByLocale || {})[rowLocale])) + '">\u26A0</span> ' : ""}${escapeHtml(truncate(trText, 120))}</td>
        <td title="${escapeHtml(modelLabel)}">${escapeHtml(truncate(modelLabel, 48))}</td>
        <td class="actions"></td>
      `;
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "icon-btn";
      editBtn.title = t("Edit");
      editBtn.textContent = "\u270F\uFE0F";
      editBtn.addEventListener("click", () => uiOpenModal(e, rowLocale));
      const logBtn = document.createElement("button");
      logBtn.type = "button";
      logBtn.className = "icon-btn log-links-btn";
      logBtn.title = t("Log file links to server console");
      logBtn.textContent = "\uD83D\uDD17";
      logBtn.addEventListener("click", (ev) => uiLogLinks(e, rowLocale, ev));
      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "icon-btn delete-btn";
      deleteBtn.title = t("Delete");
      deleteBtn.textContent = "\u274C";
      deleteBtn.addEventListener("click", () => uiDeleteRow(e, rowLocale));
      tr.querySelector(".actions").append(editBtn, logBtn, deleteBtn);
      tbody.appendChild(tr);
    }
  }

  function uiOpenModal(entry, locale) {
    uiState.editingEntry = entry;
    uiState.editingLocale = locale;
    document.getElementById("ui-modal-textarea").value =
      (entry.translated && entry.translated[locale]) || "";
    const modal = document.querySelector("#ui-modal-overlay .modal h2");
    if (modal) {
      modal.textContent = t("Edit UI translation ({{locale}})", { locale });
    }
    document.getElementById("ui-modal-overlay").classList.remove("hidden");
  }

  function uiCloseModal() {
    uiState.editingEntry = null;
    uiState.editingLocale = null;
    document.getElementById("ui-modal-overlay").classList.add("hidden");
    const modalH2 = document.querySelector("#ui-modal-overlay .modal h2");
    if (modalH2) modalH2.textContent = t("Edit UI translation");
  }

  async function uiPatchEntry(id, body) {
    const res = await fetch(withUiCatalog(`/api/ui-strings/${encodeURIComponent(id)}`), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    let pj = {};
    try {
      pj = await res.json();
    } catch {
      pj = {};
    }
    if (res.status === 409 && pj.code === "placeholder_issue" && !body.confirm_placeholder_issue) {
      if (!confirmPlaceholderSave(pj.error)) return false;
      return uiPatchEntry(id, { ...body, confirm_placeholder_issue: true });
    }
    if (!res.ok) {
      throw new Error(typeof pj.error === "string" ? pj.error : res.statusText);
    }
    return true;
  }

  async function uiSaveModal() {
    if (!uiState.editingEntry || uiState.editingLocale == null) return;
    const loc = uiState.editingLocale;
    const val = document.getElementById("ui-modal-textarea").value;
    try {
      const saved = await uiPatchEntry(uiState.editingEntry.id, { translated: { [loc]: val } });
      if (!saved) return;
      uiCloseModal();
      await loadUiStrings();
    } catch (err) {
      alert(t("Error saving: {{message}}", { message: err.message }));
    }
  }

  async function uiDeleteRow(entry, locale) {
    if (!confirm(t("Delete this translation?"))) return;
    try {
      const res = await fetch(withUiCatalog(`/api/ui-strings/${encodeURIComponent(entry.id)}`), {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale }),
      });
      const pj = await res.json();
      if (!res.ok) throw new Error(pj.error || res.statusText);
      await loadUiStrings();
    } catch (err) {
      alert(t("Error deleting: {{message}}", { message: err.message }));
    }
  }

  async function uiDeleteFiltered() {
    const count = uiState.filteredRows.length;
    if (count === 0) {
      alert(t("No rows to delete."));
      return;
    }
    if (!confirm(t("Delete all {{count}} filtered translation rows?", { plurals: true, count })))
      return;
    try {
      const res = await fetch(withUiCatalog("/api/ui-strings/delete-rows"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: uiState.filteredRows.map((r) => ({ id: r.entry.id, locale: r.locale })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      alert(t("Deleted {{count}} translations.", { plurals: true, count: data.deleted }));
      await loadUiStrings();
    } catch (err) {
      alert(t("Error deleting: {{message}}", { message: err.message }));
    }
  }

  async function uiLogLinks(entry, rowLocale, e) {
    try {
      const res = await fetch("/api/ui-log-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locations: (entry.locations || []).map((l) => ({ filepath: l.file, line: l.line })),
          locale: rowLocale != null ? rowLocale : uiGetLocale() || "(all)",
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const btn = e && e.target && e.target.closest(".log-links-btn");
      if (btn) {
        const o = btn.title;
        btn.title = t("Logged to server console");
        setTimeout(() => {
          btn.title = o;
        }, 2000);
      }
    } catch (err) {
      alert(t("Error logging links: {{message}}", { message: err.message }));
    }
  }

  async function loadUiStrings() {
    setStatus(document.getElementById("ui-status"), t("Loading\u2026"), false);
    try {
      await ensureUiCatalogs();
      const meta = await fetch(withUiCatalog("/api/ui-strings/meta")).then((r) => r.json());
      uiState.meta = meta;
      document.getElementById("ui-meta").textContent = meta.available
        ? t("File: {{path}} \u2014 locales: {{locales}}", {
            path: meta.path || t("(unknown)"),
            locales: (meta.targetLocales || []).join(", "),
          })
        : t("UI strings path not configured or file missing.");
      document.getElementById("ui-th-source").textContent = formatWithSourceLocale(
        t("Source"),
        meta.sourceLocale
      );
      const localeSel = document.getElementById("ui-edit-locale");
      const prevLocale = localeSel.value;
      localeSel.innerHTML = "";
      const allOpt = document.createElement("option");
      allOpt.value = "";
      allOpt.textContent = t("All locales");
      localeSel.appendChild(allOpt);
      for (const loc of meta.targetLocales || []) {
        const opt = document.createElement("option");
        opt.value = loc;
        opt.textContent = loc;
        localeSel.appendChild(opt);
      }
      const hasPrev =
        prevLocale === "" || Array.from(localeSel.options).some((o) => o.value === prevLocale);
      localeSel.value = hasPrev ? prevLocale : "";
      if (!meta.available) {
        setStatus(document.getElementById("ui-status"), t("Unavailable"), false);
        document.getElementById("ui-table-body").innerHTML = "";
        document.getElementById("ui-filter-filename").value = "";
        const fpSel = document.getElementById("ui-filter-filepath-select");
        fpSel.innerHTML =
          '<option value="">' + escapeHtml(t("-- Select filepath --")) + "</option>";
        fpSel.value = "";
        const modelSel = document.getElementById("ui-filter-model");
        modelSel.innerHTML = '<option value="">' + escapeHtml(t("All models")) + "</option>";
        modelSel.value = "";
        return;
      }
      const data = await fetch(withUiCatalog("/api/ui-strings")).then((r) => r.json());
      if (!data.entries) throw new Error(data.error || t("Bad response"));
      uiState.allEntries = data.entries
        .filter((e) => !e.plural)
        .map((e) => ({
          id: e.id,
          source: e.source,
          translated: e.translated || {},
          models: e.models || {},
          locations: e.locations || [],
          placeholderIssuesByLocale: e.placeholderIssuesByLocale || {},
        }));
      uiFillFilepathSelect();
      uiFillModelSelect();
      uiApplyFiltersToList();
      uiRenderTable();
      setStatus(
        document.getElementById("ui-status"),
        plainEntriesStatus(uiState.allEntries.length, uiState.filteredRows.length),
        true
      );
    } catch (e) {
      setStatus(document.getElementById("ui-status"), String(e.message || e), false);
    }
  }

  function uiClearFilters() {
    document.getElementById("ui-filter-id").value = "";
    document.getElementById("ui-filter-filename").value = "";
    document.getElementById("ui-filter-filepath-select").value = "";
    document.getElementById("ui-filter-source").value = "";
    document.getElementById("ui-filter-translated").value = "";
    document.getElementById("ui-filter-model").value = "";
    document.getElementById("ui-edit-locale").value = "";
    uiApplyFiltersToList();
    uiRenderTable();
    setStatus(
      document.getElementById("ui-status"),
      plainEntriesStatus(uiState.allEntries.length, uiState.filteredRows.length),
      true
    );
  }

  function uiApplyAndRender() {
    uiApplyFiltersToList();
    uiRenderTable();
    setStatus(
      document.getElementById("ui-status"),
      plainEntriesStatus(uiState.allEntries.length, uiState.filteredRows.length),
      true
    );
  }

  function uiInitListeners() {
    document.getElementById("ui-catalog").addEventListener("change", (e) => {
      uiCatalogId = e.target.value;
      const other = document.getElementById("up-catalog");
      if (other) other.value = uiCatalogId;
      loadUiStrings();
    });
    document.getElementById("ui-btn-delete-filtered").addEventListener("click", uiDeleteFiltered);
    document.getElementById("ui-btn-clear").addEventListener("click", uiClearFilters);
    document.getElementById("ui-btn-apply").addEventListener("click", uiApplyAndRender);
    function uiApplyFiltersOnEnter(e) {
      if (e.key === "Enter") {
        uiApplyAndRender();
      }
    }
    document.getElementById("ui-filter-id").addEventListener("keydown", uiApplyFiltersOnEnter);
    document
      .getElementById("ui-filter-filename")
      .addEventListener("keydown", uiApplyFiltersOnEnter);
    document.getElementById("ui-filter-source").addEventListener("keydown", uiApplyFiltersOnEnter);
    document
      .getElementById("ui-filter-translated")
      .addEventListener("keydown", uiApplyFiltersOnEnter);
    document.getElementById("ui-edit-locale").addEventListener("change", uiApplyAndRender);
    document.getElementById("ui-filter-filepath-select").addEventListener("change", (e) => {
      document.getElementById("ui-filter-filename").value = e.target.value;
      uiApplyAndRender();
    });
    document.getElementById("ui-filter-model").addEventListener("change", uiApplyAndRender);
    function uiPrev() {
      if (uiState.page > 1) {
        uiState.page--;
        uiRenderTable();
      }
    }
    function uiNext() {
      const totalPages = Math.max(1, Math.ceil(uiState.filteredRows.length / UI_PAGE_SIZE));
      if (uiState.page < totalPages) {
        uiState.page++;
        uiRenderTable();
      }
    }
    document.getElementById("ui-btn-prev").addEventListener("click", uiPrev);
    document.getElementById("ui-btn-next").addEventListener("click", uiNext);
    document.getElementById("ui-btn-prev-bottom").addEventListener("click", uiPrev);
    document.getElementById("ui-btn-next-bottom").addEventListener("click", uiNext);
    document.getElementById("ui-btn-modal-cancel").addEventListener("click", uiCloseModal);
    document.getElementById("ui-btn-modal-save").addEventListener("click", uiSaveModal);
    document.getElementById("ui-modal-overlay").addEventListener("click", (e) => {
      if (e.target === e.currentTarget) uiCloseModal();
    });
  }

  // ---------- UI plurals ----------
  const upState = {
    meta: null,
    allEntries: [],
    filteredRows: [],
    page: 1,
    editingEntry: null,
    editingLocale: null,
  };

  function upGetLocale() {
    return document.getElementById("up-edit-locale").value;
  }

  function upLocalesForTableRows(entry) {
    const locFilter = upGetLocale();
    const list = (upState.meta && upState.meta.pluralLocales) || [];
    if (locFilter) {
      return list.includes(locFilter) ? [locFilter] : [];
    }
    return list;
  }

  function upPluralBucketText(entry, locale) {
    const bucket = entry.translated && entry.translated[locale];
    if (!bucket || typeof bucket !== "object") return "";
    return Object.values(bucket)
      .filter((v) => typeof v === "string")
      .join(" ")
      .toLowerCase();
  }

  const UP_PLURAL_FORM_ORDER = ["zero", "one", "two", "few", "many", "other"];

  /** Keys to show for a locale row: required forms first, then any extra keys present in `translated`. */
  function upFormsCellOrderedKeys(entry, locale) {
    const bucket = (entry.translated && entry.translated[locale]) || {};
    const req = (entry.requiredFormsByLocale && entry.requiredFormsByLocale[locale]) || [];
    const seen = new Set();
    const keys = [];
    for (const k of req) {
      if (!seen.has(k)) {
        seen.add(k);
        keys.push(k);
      }
    }
    for (const k of Object.keys(bucket)) {
      if (typeof bucket[k] === "string" && !seen.has(k)) {
        seen.add(k);
        keys.push(k);
      }
    }
    keys.sort((a, b) => {
      const ia = UP_PLURAL_FORM_ORDER.indexOf(a);
      const ib = UP_PLURAL_FORM_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    return keys;
  }

  /** One line per form: `one: "…"` / `other: "…"` (Unicode curly quotes). */
  function upFormsCellHtml(entry, locale) {
    const bucket = (entry.translated && entry.translated[locale]) || {};
    const keys = upFormsCellOrderedKeys(entry, locale);
    if (keys.length === 0) return "\u2014";
    return keys
      .map((k) => {
        const v = typeof bucket[k] === "string" ? bucket[k] : "";
        const esc = escapeHtml(truncate(v, 400));
        return `<span class="up-form-key">${escapeHtml(k)}:</span> <span class="up-form-val">\u201C${esc}\u201D</span>`;
      })
      .join("<br>");
  }

  function upFormsCellTitlePlain(entry, locale) {
    const bucket = (entry.translated && entry.translated[locale]) || {};
    const keys = upFormsCellOrderedKeys(entry, locale);
    return keys
      .map((k) => {
        const v = typeof bucket[k] === "string" ? bucket[k] : "";
        return `${k}: \u201C${v}\u201D`;
      })
      .join("\n");
  }

  function upSourceCellHtml(entry) {
    const line = escapeHtml(truncate(entry.source, 200));
    return `<div>${line}</div>`;
  }

  function upCollectFilepaths(entries) {
    const set = new Set();
    for (const e of entries) {
      for (const loc of e.locations || []) {
        if (loc.file) set.add(loc.file);
      }
    }
    return Array.from(set).sort();
  }

  function upCollectModels(entries) {
    const set = new Set();
    for (const e of entries) {
      const m = e.models || {};
      for (const v of Object.values(m)) {
        if (v != null && String(v).trim() !== "") set.add(String(v).trim());
      }
    }
    return Array.from(set).sort();
  }

  function upFillFilepathSelect() {
    const sel = document.getElementById("up-filter-filepath-select");
    const preserved = sel.value;
    const paths = upCollectFilepaths(upState.allEntries);
    sel.innerHTML = '<option value="">-- Select filepath --</option>';
    for (const fp of paths) {
      const opt = document.createElement("option");
      opt.value = fp;
      opt.textContent = fp;
      sel.appendChild(opt);
    }
    if (preserved && Array.from(sel.options).some((o) => o.value === preserved)) {
      sel.value = preserved;
    }
  }

  function upFillModelSelect() {
    const sel = document.getElementById("up-filter-model");
    const preserved = sel.value;
    const models = upCollectModels(upState.allEntries);
    sel.innerHTML = '<option value="">All models</option>';
    for (const model of models) {
      const opt = document.createElement("option");
      opt.value = model;
      opt.textContent = model;
      sel.appendChild(opt);
    }
    if (preserved && Array.from(sel.options).some((o) => o.value === preserved)) {
      sel.value = preserved;
    }
  }

  function upSyncFilterFilepathSelect() {
    const fn = document.getElementById("up-filter-filename").value.trim();
    const sel = document.getElementById("up-filter-filepath-select");
    if (!fn || !Array.from(sel.options).some((o) => o.value === fn)) {
      sel.value = "";
    } else {
      sel.value = fn;
    }
  }

  function upApplyFiltersToList() {
    upSyncFilterFilepathSelect();
    const idQ = document.getElementById("up-filter-id").value.trim().toLowerCase();
    const filenamePartial = document
      .getElementById("up-filter-filename")
      .value.trim()
      .toLowerCase();
    const filepathSel = document.getElementById("up-filter-filepath-select").value;
    const srcQ = document.getElementById("up-filter-source").value.trim().toLowerCase();
    const trQ = document.getElementById("up-filter-translated").value.trim().toLowerCase();
    const modelQ = document.getElementById("up-filter-model").value.trim();
    const statusF = document.getElementById("up-filter-status").value;
    const rows = [];
    for (const e of upState.allEntries) {
      if (idQ && !String(e.id).toLowerCase().includes(idQ)) continue;
      if (filepathSel) {
        const files = (e.locations || []).map((l) => l.file).filter(Boolean);
        if (!files.some((f) => f === filepathSel)) continue;
      }
      if (filenamePartial) {
        const files = (e.locations || []).map((l) => l.file).filter(Boolean);
        if (!files.some((f) => f.toLowerCase().includes(filenamePartial))) continue;
      }
      if (srcQ && !(e.source || "").toLowerCase().includes(srcQ)) continue;
      for (const locale of upLocalesForTableRows(e)) {
        const complete = e.completenessByLocale && e.completenessByLocale[locale];
        if (statusF === "complete" && complete !== true) continue;
        if (statusF === "incomplete" && complete !== false) continue;
        const flat = upPluralBucketText(e, locale);
        if (trQ && !flat.includes(trQ)) continue;
        if (modelQ) {
          const rowModel = (e.models || {})[locale];
          const rowModelStr =
            rowModel != null && String(rowModel).trim() !== "" ? String(rowModel).trim() : "";
          if (rowModelStr !== modelQ) continue;
        }
        rows.push({ entry: e, locale });
      }
    }
    upState.filteredRows = rows;
    upState.page = 1;
  }

  async function loadUiPlurals() {
    setStatus(document.getElementById("up-status"), t("Loading\u2026"), false);
    try {
      await ensureUiCatalogs();
      const meta = await fetch(withUiCatalog("/api/ui-strings/meta")).then((r) => r.json());
      upState.meta = meta;
      document.getElementById("up-meta").textContent = meta.available
        ? t("File: {{path}} \u2014 plural locales: {{locales}}", {
            path: meta.path || t("(unknown)"),
            locales: (meta.pluralLocales || []).join(", "),
          })
        : t("UI strings path not configured or file missing.");
      document.getElementById("up-th-source").textContent = formatWithSourceLocale(
        t("Source"),
        meta.sourceLocale
      );
      const localeSel = document.getElementById("up-edit-locale");
      const prevLocale = localeSel.value;
      localeSel.innerHTML = "";
      const allOpt = document.createElement("option");
      allOpt.value = "";
      allOpt.textContent = t("All locales");
      localeSel.appendChild(allOpt);
      for (const loc of meta.pluralLocales || []) {
        const opt = document.createElement("option");
        opt.value = loc;
        opt.textContent = loc;
        localeSel.appendChild(opt);
      }
      const hasPrev =
        prevLocale === "" || Array.from(localeSel.options).some((o) => o.value === prevLocale);
      localeSel.value = hasPrev ? prevLocale : "";
      if (!meta.available) {
        setStatus(document.getElementById("up-status"), t("Unavailable"), false);
        document.getElementById("up-table-body").innerHTML = "";
        document.getElementById("up-filter-filename").value = "";
        document.getElementById("up-filter-filepath-select").innerHTML =
          '<option value="">' + escapeHtml(t("-- Select filepath --")) + "</option>";
        document.getElementById("up-filter-model").innerHTML =
          '<option value="">' + escapeHtml(t("All models")) + "</option>";
        return;
      }
      const data = await fetch(withUiCatalog("/api/ui-strings")).then((r) => r.json());
      if (!data.entries) throw new Error(data.error || t("Bad response"));
      upState.allEntries = data.entries
        .filter((e) => e.plural === true)
        .map((e) => ({
          id: e.id,
          source: e.source,
          translated: e.translated || {},
          models: e.models || {},
          locations: e.locations || [],
          plural: true,
          completenessByLocale: e.completenessByLocale || {},
          requiredFormsByLocale: e.requiredFormsByLocale || {},
          zeroDigit: e.zeroDigit,
          placeholderIssuesByLocale: e.placeholderIssuesByLocale || {},
        }));
      upFillFilepathSelect();
      upFillModelSelect();
      upApplyFiltersToList();
      upRenderTable();
      setStatus(
        document.getElementById("up-status"),
        pluralGroupsStatus(upState.allEntries.length, upState.filteredRows.length),
        true
      );
    } catch (e) {
      setStatus(document.getElementById("up-status"), String(e.message || e), false);
    }
  }

  function upClearFilters() {
    document.getElementById("up-filter-id").value = "";
    document.getElementById("up-filter-filename").value = "";
    document.getElementById("up-filter-filepath-select").value = "";
    document.getElementById("up-filter-source").value = "";
    document.getElementById("up-filter-translated").value = "";
    document.getElementById("up-filter-status").value = "";
    document.getElementById("up-filter-model").value = "";
    document.getElementById("up-edit-locale").value = "";
    upApplyFiltersToList();
    upRenderTable();
    setStatus(
      document.getElementById("up-status"),
      pluralGroupsStatus(upState.allEntries.length, upState.filteredRows.length),
      true
    );
  }

  function upApplyAndRender() {
    upApplyFiltersToList();
    upRenderTable();
    setStatus(
      document.getElementById("up-status"),
      pluralGroupsStatus(upState.allEntries.length, upState.filteredRows.length),
      true
    );
  }

  function upRenderTable() {
    const tbody = document.getElementById("up-table-body");
    tbody.innerHTML = "";
    const total = upState.filteredRows.length;
    const showPag = total > UP_PAGE_SIZE;
    document.getElementById("up-pagination-wrap-top").classList.toggle("hidden-ui", !showPag);
    document.getElementById("up-pagination-wrap-bottom").classList.toggle("hidden-ui", !showPag);

    const totalPages = Math.max(1, Math.ceil(total / UP_PAGE_SIZE) || 1);
    const page = Math.min(upState.page, totalPages);
    upState.page = page;
    const start = (page - 1) * UP_PAGE_SIZE;
    const slice = showPag
      ? upState.filteredRows.slice(start, start + UP_PAGE_SIZE)
      : upState.filteredRows;

    if (showPag) {
      const info = t("Showing {{from}}\u2013{{to}} of {{total}}", {
        from: total ? start + 1 : 0,
        to: Math.min(start + UP_PAGE_SIZE, total),
        total,
      });
      document.getElementById("up-pagination-info").textContent = info;
      document.getElementById("up-pagination-info-bottom").textContent = info;
      const pi = t("Page {{page}} of {{totalPages}}", { page, totalPages });
      document.getElementById("up-page-indicator").textContent = pi;
      document.getElementById("up-page-indicator-bottom").textContent = pi;
      document.getElementById("up-btn-prev").disabled = page <= 1;
      document.getElementById("up-btn-next").disabled = page >= totalPages;
      document.getElementById("up-btn-prev-bottom").disabled = page <= 1;
      document.getElementById("up-btn-next-bottom").disabled = page >= totalPages;
    }

    for (const { entry: e, locale: rowLocale } of slice) {
      const tr = document.createElement("tr");
      const modelLabel =
        (e.models || {})[rowLocale] != null && String((e.models || {})[rowLocale]).trim() !== ""
          ? String((e.models || {})[rowLocale])
          : "\u2014";
      const zdBadge =
        e.zeroDigit === true
          ? ' <span class="up-zerodigit-badge" title="' +
            escapeHtml(t("zeroDigit hint for source forms")) +
            '">zeroDigit</span>'
          : "";
      tr.innerHTML = `
        <td><code>${escapeHtml(e.id)}</code>${zdBadge}</td>
        <td title="${escapeHtml(uiFormatLocations(e.locations))}">${escapeHtml(truncate(uiFormatLocations(e.locations), 80))}</td>
        <td class="source-text">${upSourceCellHtml(e)}</td>
        <td>${escapeHtml(rowLocale)}</td>
        <td class="up-forms-col" title="${escapeHtml(placeholderIssueTitle((e.placeholderIssuesByLocale || {})[rowLocale]) || upFormsCellTitlePlain(e, rowLocale))}">${(e.placeholderIssuesByLocale || {})[rowLocale] ? '<span class="placeholder-issue" title="' + escapeHtml(placeholderIssueTitle((e.placeholderIssuesByLocale || {})[rowLocale])) + '">\u26A0</span> ' : ""}${upFormsCellHtml(e, rowLocale)}</td>
        <td title="${escapeHtml(modelLabel)}">${escapeHtml(truncate(modelLabel, 48))}</td>
        <td class="actions"></td>
      `;
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "icon-btn";
      editBtn.title = t("Edit forms");
      editBtn.textContent = "\u270F\uFE0F";
      editBtn.addEventListener("click", () => upOpenModal(e, rowLocale));
      const logBtn = document.createElement("button");
      logBtn.type = "button";
      logBtn.className = "icon-btn log-links-btn";
      logBtn.title = t("Log file links to server console");
      logBtn.textContent = "\uD83D\uDD17";
      logBtn.addEventListener("click", (ev) => uiLogLinks(e, rowLocale, ev));
      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "icon-btn delete-btn";
      deleteBtn.title = t("Delete locale bucket");
      deleteBtn.textContent = "\u274C";
      deleteBtn.addEventListener("click", () => upDeleteRow(e, rowLocale));
      tr.querySelector(".actions").append(editBtn, logBtn, deleteBtn);
      tbody.appendChild(tr);
    }
  }

  function upOpenModal(entry, locale) {
    upState.editingEntry = entry;
    upState.editingLocale = locale;
    const reqForms =
      (entry.requiredFormsByLocale && entry.requiredFormsByLocale[locale]) ||
      (upState.meta &&
        upState.meta.requiredPluralFormsByLocale &&
        upState.meta.requiredPluralFormsByLocale[locale]) ||
      [];
    const bucket = (entry.translated && entry.translated[locale]) || {};
    const formList =
      reqForms.length > 0
        ? reqForms
        : Object.keys(bucket).filter((k) => typeof bucket[k] === "string");
    const container = document.getElementById("uip-modal-fields");
    container.innerHTML = "";
    const titleEl = document.getElementById("uip-modal-title");
    titleEl.textContent = "";
    const titleSpan = document.createElement("span");
    titleSpan.textContent = t("Plural forms ({{locale}})", { locale });
    titleEl.appendChild(titleSpan);
    if (entry.zeroDigit === true) {
      const badge = document.createElement("span");
      badge.className = "up-zerodigit-badge";
      badge.title = t("zeroDigit (read-only)");
      badge.textContent = "zeroDigit";
      badge.style.marginLeft = "0.5rem";
      titleEl.appendChild(badge);
    }
    for (const form of formList) {
      const lab = document.createElement("label");
      lab.textContent = form;
      const ta = document.createElement("textarea");
      ta.id = `uip-field-${form}`;
      ta.rows = 3;
      ta.value = typeof bucket[form] === "string" ? bucket[form] : "";
      lab.appendChild(ta);
      container.appendChild(lab);
    }
    document.getElementById("uip-modal-overlay").classList.remove("hidden");
  }

  function upCloseModal() {
    upState.editingEntry = null;
    upState.editingLocale = null;
    document.getElementById("uip-modal-overlay").classList.add("hidden");
    document.getElementById("uip-modal-fields").innerHTML = "";
    const titleEl = document.getElementById("uip-modal-title");
    titleEl.textContent = t("Edit plural forms");
  }

  async function upSaveModal() {
    if (!upState.editingEntry || upState.editingLocale == null) return;
    const locale = upState.editingLocale;
    const container = document.getElementById("uip-modal-fields");
    const textareas = container.querySelectorAll("textarea");
    const payload = {};
    for (const ta of textareas) {
      const id = ta.id.replace(/^uip-field-/, "");
      if (id) payload[id] = ta.value;
    }
    try {
      const saved = await uiPatchEntry(upState.editingEntry.id, {
        translated: { [locale]: payload },
      });
      if (!saved) return;
      upCloseModal();
      await loadUiPlurals();
    } catch (err) {
      alert(t("Error saving: {{message}}", { message: err.message }));
    }
  }

  async function upDeleteRow(entry, locale) {
    if (!confirm(t("Delete all plural forms for this locale?"))) return;
    try {
      const res = await fetch(withUiCatalog(`/api/ui-strings/${encodeURIComponent(entry.id)}`), {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale }),
      });
      const pj = await res.json();
      if (!res.ok) throw new Error(pj.error || res.statusText);
      await loadUiPlurals();
    } catch (err) {
      alert(t("Error deleting: {{message}}", { message: err.message }));
    }
  }

  async function upDeleteFiltered() {
    const count = upState.filteredRows.length;
    if (count === 0) {
      alert(t("No rows to delete."));
      return;
    }
    if (!confirm(t("Delete all {{count}} filtered locale buckets?", { plurals: true, count })))
      return;
    try {
      const res = await fetch(withUiCatalog("/api/ui-strings/delete-rows"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: upState.filteredRows.map((r) => ({ id: r.entry.id, locale: r.locale })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      alert(t("Deleted {{count}} locale buckets.", { plurals: true, count: data.deleted }));
      await loadUiPlurals();
    } catch (err) {
      alert(t("Error deleting: {{message}}", { message: err.message }));
    }
  }

  function upInitListeners() {
    document.getElementById("up-catalog").addEventListener("change", (e) => {
      uiCatalogId = e.target.value;
      const other = document.getElementById("ui-catalog");
      if (other) other.value = uiCatalogId;
      loadUiPlurals();
    });
    document.getElementById("up-btn-delete-filtered").addEventListener("click", upDeleteFiltered);
    document.getElementById("up-btn-clear").addEventListener("click", upClearFilters);
    document.getElementById("up-btn-apply").addEventListener("click", upApplyAndRender);
    function upApplyFiltersOnEnter(e) {
      if (e.key === "Enter") {
        upApplyAndRender();
      }
    }
    document.getElementById("up-filter-id").addEventListener("keydown", upApplyFiltersOnEnter);
    document
      .getElementById("up-filter-filename")
      .addEventListener("keydown", upApplyFiltersOnEnter);
    document.getElementById("up-filter-source").addEventListener("keydown", upApplyFiltersOnEnter);
    document
      .getElementById("up-filter-translated")
      .addEventListener("keydown", upApplyFiltersOnEnter);
    document.getElementById("up-edit-locale").addEventListener("change", upApplyAndRender);
    document.getElementById("up-filter-filepath-select").addEventListener("change", (e) => {
      document.getElementById("up-filter-filename").value = e.target.value;
      upApplyAndRender();
    });
    document.getElementById("up-filter-model").addEventListener("change", upApplyAndRender);
    function upPrev() {
      if (upState.page > 1) {
        upState.page--;
        upRenderTable();
      }
    }
    function upNext() {
      const totalPages = Math.max(1, Math.ceil(upState.filteredRows.length / UP_PAGE_SIZE));
      if (upState.page < totalPages) {
        upState.page++;
        upRenderTable();
      }
    }
    document.getElementById("up-btn-prev").addEventListener("click", upPrev);
    document.getElementById("up-btn-next").addEventListener("click", upNext);
    document.getElementById("up-btn-prev-bottom").addEventListener("click", upPrev);
    document.getElementById("up-btn-next-bottom").addEventListener("click", upNext);
    document.getElementById("up-filter-status").addEventListener("change", upApplyAndRender);
    document.getElementById("uip-btn-modal-cancel").addEventListener("click", upCloseModal);
    document.getElementById("uip-btn-modal-save").addEventListener("click", upSaveModal);
    document.getElementById("uip-modal-overlay").addEventListener("click", (e) => {
      if (e.target === e.currentTarget) upCloseModal();
    });
  }

  // ---------- Glossary ----------
  const glState = {
    meta: null,
    rows: [],
    filtered: [],
    page: 1,
  };

  function glSetEditingVisible(visible) {
    document.getElementById("gl-editing-wrap").classList.toggle("hidden-ui", !visible);
  }

  function glFillLocaleSelect(selectEl) {
    selectEl.innerHTML = "";
    const tl = (glState.meta && glState.meta.targetLocales) || [];
    for (const loc of tl) {
      const opt = document.createElement("option");
      opt.value = loc;
      opt.textContent = loc;
      selectEl.appendChild(opt);
    }
    const star = document.createElement("option");
    star.value = "*";
    star.textContent = t("All locales (*)");
    selectEl.appendChild(star);
  }

  function glApplyFilters() {
    const oQ = document.getElementById("gl-filter-original").value.trim().toLowerCase();
    const localeRaw = document.getElementById("gl-filter-locale").value.trim().toLowerCase();
    const lQ = localeRaw === "*" ? "" : localeRaw;
    const tQ = document.getElementById("gl-filter-translation").value.trim().toLowerCase();
    const cQ = document.getElementById("gl-filter-context").value.trim().toLowerCase();
    glState.filtered = glState.rows.filter((r) => {
      const o = (r["Original language string"] || "").toLowerCase();
      const loc = (r.locale || "").toLowerCase();
      const tr = (r.Translation || "").toLowerCase();
      const ctx = (r.Context || "").toLowerCase();
      if (oQ && !o.includes(oQ)) return false;
      if (lQ && loc !== lQ) return false;
      if (tQ && !tr.includes(tQ)) return false;
      if (cQ && !ctx.includes(cQ)) return false;
      return true;
    });
    glState.page = 1;
  }

  function glRenderTable() {
    const tbody = document.getElementById("gl-table-body");
    tbody.innerHTML = "";
    const total = glState.filtered.length;
    const showPag = total > GL_PAGE_SIZE;
    document.getElementById("gl-pagination-wrap-top").classList.toggle("hidden-ui", !showPag);
    document.getElementById("gl-pagination-wrap-bottom").classList.toggle("hidden-ui", !showPag);
    const totalPages = Math.max(1, Math.ceil(total / GL_PAGE_SIZE) || 1);
    glState.page = Math.min(glState.page, totalPages);
    const page = glState.page;
    const start = (page - 1) * GL_PAGE_SIZE;
    const slice = showPag ? glState.filtered.slice(start, start + GL_PAGE_SIZE) : glState.filtered;

    if (showPag) {
      const info = t("Showing {{from}}\u2013{{to}} of {{total}}", {
        from: total ? start + 1 : 0,
        to: Math.min(start + GL_PAGE_SIZE, total),
        total,
      });
      document.getElementById("gl-pagination-info").textContent = info;
      document.getElementById("gl-pagination-info-bottom").textContent = info;
      const pi = t("Page {{page}} of {{totalPages}}", { page, totalPages });
      document.getElementById("gl-page-indicator").textContent = pi;
      document.getElementById("gl-page-indicator-bottom").textContent = pi;
      document.getElementById("gl-btn-prev").disabled = page <= 1;
      document.getElementById("gl-btn-next").disabled = page >= totalPages;
      document.getElementById("gl-btn-prev-bottom").disabled = page <= 1;
      document.getElementById("gl-btn-next-bottom").disabled = page >= totalPages;
    }

    for (const r of slice) {
      const tr = document.createElement("tr");
      const orig = r["Original language string"] ?? "";
      const loc = r.locale ?? "";
      const trn = r.Translation ?? "";
      const ctx = r.Context ?? "";
      const forceRaw = (r.force ?? "").trim().toLowerCase();
      const forced = forceRaw === "true" || forceRaw === "1" || forceRaw === "yes";
      const idx = r.rowIndex;

      const tdO = document.createElement("td");
      const inpO = document.createElement("input");
      inpO.type = "text";
      inpO.dataset.field = "orig";
      inpO.value = orig;
      tdO.appendChild(inpO);

      const tdL = document.createElement("td");
      const locSel = document.createElement("select");
      locSel.dataset.field = "locale";
      glFillLocaleSelect(locSel);
      if (loc && !tlHas(loc, locSel)) {
        const opt = document.createElement("option");
        opt.value = loc;
        opt.textContent = loc;
        locSel.insertBefore(opt, locSel.firstChild);
      }
      locSel.value = loc ? loc : "*";
      tdL.appendChild(locSel);

      const tdT = document.createElement("td");
      const inpT = document.createElement("input");
      inpT.type = "text";
      inpT.dataset.field = "tr";
      inpT.value = trn;
      tdT.appendChild(inpT);

      const tdC = document.createElement("td");
      const inpC = document.createElement("input");
      inpC.type = "text";
      inpC.dataset.field = "context";
      inpC.value = ctx;
      tdC.appendChild(inpC);

      const tdF = document.createElement("td");
      const inpF = document.createElement("input");
      inpF.type = "checkbox";
      inpF.dataset.field = "force";
      inpF.checked = forced;
      tdF.appendChild(inpF);

      const tdA = document.createElement("td");
      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "btn-small";
      saveBtn.textContent = t("✅ Save");
      saveBtn.addEventListener("click", () => glSaveRow(tr, idx));
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-small btn-delete";
      delBtn.textContent = t("❌ Delete");
      delBtn.addEventListener("click", () => glDeleteRow(idx));
      tdA.append(saveBtn, delBtn);

      tr.append(tdO, tdL, tdT, tdC, tdF, tdA);
      tbody.appendChild(tr);
    }
  }

  function tlHas(loc, sel) {
    return Array.from(sel.options).some((o) => o.value === loc);
  }

  async function glSaveRow(tr, rowIndex) {
    const orig = tr.querySelector('[data-field="orig"]').value;
    const locale = tr.querySelector('[data-field="locale"]').value;
    const translation = tr.querySelector('[data-field="tr"]').value;
    const contextEl = tr.querySelector('[data-field="context"]');
    const context = contextEl ? contextEl.value : "";
    const forceEl = tr.querySelector('[data-field="force"]');
    const force = forceEl && forceEl.checked ? "true" : "";
    try {
      const res = await fetch(`/api/glossary-user/${rowIndex}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ original: orig, locale, translation, force, context }),
      });
      const pj = await res.json();
      if (!res.ok) throw new Error(pj.error || res.statusText);
      await loadGlossary();
    } catch (err) {
      alert(t("Error saving: {{message}}", { message: err.message }));
    }
  }

  async function glDeleteRow(rowIndex) {
    if (!confirm(t("Delete this glossary row?"))) return;
    try {
      const res = await fetch(`/api/glossary-user/${rowIndex}`, { method: "DELETE" });
      const pj = await res.json();
      if (!res.ok) throw new Error(pj.error || res.statusText);
      await loadGlossary();
    } catch (err) {
      alert(t("Error deleting: {{message}}", { message: err.message }));
    }
  }

  function splitSkipField(value) {
    return String(value || "")
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
  }

  async function loadLabelSkips() {
    const status = document.getElementById("gl-skips-status");
    const tbody = document.getElementById("gl-skips-body");
    if (!status || !tbody) return;
    setStatus(status, t("Loading\u2026"), false);
    try {
      const res = await fetch("/api/glossary-label-skips");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      const skips = data.skips || [];
      tbody.innerHTML = "";
      for (let i = 0; i < skips.length; i++) {
        const skip = skips[i];
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><input type="text" class="gl-skip-term" value="${escapeHtml(skip.term || "")}" /></td>
          <td><input type="text" class="gl-skip-locales" value="${escapeHtml((skip.locales || []).join(", "))}" /></td>
          <td><input type="text" class="gl-skip-files" value="${escapeHtml((skip.files || []).join(", "))}" /></td>
          <td><input type="text" class="gl-skip-note" value="${escapeHtml(skip.note || "")}" /></td>
          <td class="actions"></td>
        `;
        const actions = tr.querySelector(".actions");
        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.textContent = t("Save");
        saveBtn.addEventListener("click", async () => {
          const term = tr.querySelector(".gl-skip-term").value.trim();
          const locales = splitSkipField(tr.querySelector(".gl-skip-locales").value);
          const files = splitSkipField(tr.querySelector(".gl-skip-files").value);
          const note = tr.querySelector(".gl-skip-note").value.trim();
          if (!term) {
            setStatus(status, t("Term is required"), false);
            return;
          }
          const pr = await fetch(`/api/glossary-label-skips/${i}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              term,
              locales: locales.length > 0 ? locales : ["*"],
              ...(files.length > 0 ? { files } : {}),
              ...(note ? { note } : {}),
            }),
          });
          const pj = await pr.json();
          setStatus(status, pr.ok ? t("Saved.") : pj.error || pr.statusText, pr.ok);
          if (pr.ok) await loadLabelSkips();
        });
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.textContent = t("Delete");
        delBtn.addEventListener("click", async () => {
          const pr = await fetch(`/api/glossary-label-skips/${i}`, { method: "DELETE" });
          const pj = await pr.json();
          setStatus(status, pr.ok ? t("Deleted.") : pj.error || pr.statusText, pr.ok);
          if (pr.ok) await loadLabelSkips();
        });
        actions.append(saveBtn, delBtn);
        tbody.appendChild(tr);
      }
      setStatus(status, t("{{count}} skips", { plurals: true, count: skips.length }), true);
    } catch (err) {
      tbody.innerHTML = "";
      setStatus(status, err.message || String(err), false);
    }
  }

  async function addGlossaryLabelSkip(entry) {
    const res = await fetch("/api/glossary-label-skips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || res.statusText);
    await loadLabelSkips();
    return body;
  }

  async function loadGlossary() {
    setStatus(document.getElementById("gl-status"), t("Loading\u2026"), false);
    glSetEditingVisible(false);
    try {
      const meta = await fetch("/api/glossary-user/meta").then((r) => r.json());
      glState.meta = meta;
      document.getElementById("gl-meta").textContent = meta.available
        ? t("File: {{path}} \u2014 target locales: {{locales}}", {
            path: meta.path || t("(path)"),
            locales: (meta.targetLocales || []).join(", "),
          })
        : t("glossary.userGlossary not configured.");
      document.getElementById("gl-th-original").textContent = formatWithSourceLocale(
        t("Original"),
        meta.sourceLocale
      );
      const glNewLocale = document.getElementById("gl-new-locale");
      glFillLocaleSelect(glNewLocale);
      glNewLocale.value = "*";
      const glFilterLocale = document.getElementById("gl-filter-locale");
      const prevGlFilterLocale = glFilterLocale.value;
      glFillLocaleSelect(glFilterLocale);
      glFilterLocale.value =
        prevGlFilterLocale && tlHas(prevGlFilterLocale, glFilterLocale) ? prevGlFilterLocale : "*";
      if (!meta.available) {
        glSetEditingVisible(false);
        setStatus(document.getElementById("gl-status"), t("No glossary path"), false);
        document.getElementById("gl-table-body").innerHTML = "";
        await loadLabelSkips();
        return;
      }
      glSetEditingVisible(true);
      const data = await fetch("/api/glossary-user").then((r) => r.json());
      glState.rows = data.rows || [];
      glApplyFilters();
      glRenderTable();
      setStatus(
        document.getElementById("gl-status"),
        t("{{count}} rows", { plurals: true, count: glState.rows.length }),
        true
      );
      await loadLabelSkips();
    } catch (e) {
      setStatus(document.getElementById("gl-status"), String(e.message || e), false);
    }
  }

  function glInitListeners() {
    document.getElementById("gl-skip-add").addEventListener("click", async () => {
      const term = document.getElementById("gl-skip-term").value.trim();
      const locales = splitSkipField(document.getElementById("gl-skip-locales").value);
      const files = splitSkipField(document.getElementById("gl-skip-files").value);
      const note = document.getElementById("gl-skip-note").value.trim();
      const status = document.getElementById("gl-skips-status");
      if (!term) {
        setStatus(status, t("Term is required"), false);
        return;
      }
      try {
        await addGlossaryLabelSkip({
          term,
          locales: locales.length > 0 ? locales : ["*"],
          ...(files.length > 0 ? { files } : {}),
          ...(note ? { note } : {}),
        });
        document.getElementById("gl-skip-term").value = "";
        document.getElementById("gl-skip-locales").value = "";
        document.getElementById("gl-skip-files").value = "";
        document.getElementById("gl-skip-note").value = "";
        setStatus(status, t("Added."), true);
      } catch (err) {
        setStatus(status, err.message || String(err), false);
      }
    });
    document.getElementById("gl-btn-add").addEventListener("click", async () => {
      const original = document.getElementById("gl-new-original").value.trim();
      const locale = document.getElementById("gl-new-locale").value;
      const translation = document.getElementById("gl-new-translation").value;
      const context = document.getElementById("gl-new-context").value;
      const force = document.getElementById("gl-new-force").checked ? "true" : "";
      if (!original || locale === "") {
        setStatus(document.getElementById("gl-status"), t("Original and locale required"), false);
        return;
      }
      const pr = await fetch("/api/glossary-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ original, locale, translation, force, context }),
      });
      const pj = await pr.json();
      setStatus(document.getElementById("gl-status"), pr.ok ? t("Added.") : pj.error, pr.ok);
      if (pr.ok) {
        document.getElementById("gl-new-original").value = "";
        document.getElementById("gl-new-translation").value = "";
        document.getElementById("gl-new-context").value = "";
        document.getElementById("gl-new-force").checked = false;
        await loadGlossary();
      }
    });
    function glClearFilters() {
      document.getElementById("gl-filter-original").value = "";
      document.getElementById("gl-filter-locale").value = "*";
      document.getElementById("gl-filter-translation").value = "";
      document.getElementById("gl-filter-context").value = "";
      glApplyFilters();
      glRenderTable();
      setStatus(
        document.getElementById("gl-status"),
        t("{{rows}} rows ({{filtered}} after filter)", {
          rows: glState.rows.length,
          filtered: glState.filtered.length,
        }),
        true
      );
    }
    document.getElementById("gl-btn-clear").addEventListener("click", glClearFilters);
    function glRunAppliedFilters() {
      glApplyFilters();
      glRenderTable();
      setStatus(
        document.getElementById("gl-status"),
        t("{{rows}} rows ({{filtered}} after filter)", {
          rows: glState.rows.length,
          filtered: glState.filtered.length,
        }),
        true
      );
    }
    document.getElementById("gl-btn-apply").addEventListener("click", glRunAppliedFilters);
    function glFilterFieldKeydown(e) {
      if (e.key === "Enter") {
        e.preventDefault();
        glRunAppliedFilters();
      }
    }
    document.getElementById("gl-filter-original").addEventListener("keydown", glFilterFieldKeydown);
    document
      .getElementById("gl-filter-translation")
      .addEventListener("keydown", glFilterFieldKeydown);
    document.getElementById("gl-filter-context").addEventListener("keydown", glFilterFieldKeydown);
    document.getElementById("gl-filter-locale").addEventListener("change", glRunAppliedFilters);
    function glPrev() {
      if (glState.page > 1) {
        glState.page--;
        glRenderTable();
      }
    }
    function glNext() {
      const totalPages = Math.max(1, Math.ceil(glState.filtered.length / GL_PAGE_SIZE));
      if (glState.page < totalPages) {
        glState.page++;
        glRenderTable();
      }
    }
    document.getElementById("gl-btn-prev").addEventListener("click", glPrev);
    document.getElementById("gl-btn-next").addEventListener("click", glNext);
    document.getElementById("gl-btn-prev-bottom").addEventListener("click", glPrev);
    document.getElementById("gl-btn-next-bottom").addEventListener("click", glNext);
  }

  function loadStats() {
    const statusEl = document.getElementById("stats-status");
    const contentEl = document.getElementById("stats-content");
    setStatus(statusEl, t("Loading statistics…"), false);
    contentEl.innerHTML = "";

    function pct(translated, total) {
      if (total === 0) return "100.0";
      return ((100 * translated) / total).toFixed(1);
    }

    function pctPart(count, total) {
      if (total === 0) return "—";
      return ((100 * count) / total).toFixed(1);
    }

    /**
     * @param mode {"cache"|"ui"}
     * @param catalogTotal UI only: `ui.totalEntries` (plain rows plus plural groups). Model counts
     *   include both, so this is not the plain-coverage total.
     */
    function renderModelLocaleMatrix(byModel, localeRows, byModelLocale, mode, catalogTotal) {
      if (
        !byModel ||
        byModel.length === 0 ||
        !localeRows ||
        localeRows.length === 0 ||
        !byModelLocale
      )
        return "";
      const locales = localeRows.map((r) => r.locale);
      let mHtml = '<h4 class="stats-subtitle">' + escapeHtml(t("By model and locale")) + "</h4>";
      mHtml +=
        '<div style="overflow-x:auto; padding-bottom: 0.5rem;"><table class="stats-table" style="max-width:none;"><thead><tr><th>' +
        escapeHtml(t("Model")) +
        "</th>";
      for (const loc of locales) {
        mHtml += `<th>${escapeHtml(loc)}</th>`;
      }
      mHtml += "</tr></thead><tbody>";

      const map = {};
      for (const r of byModelLocale) {
        map[`${r.model}\0${r.locale}`] = r.count;
      }

      const locTotals = {};
      for (const r of localeRows) {
        if (mode === "cache") {
          locTotals[r.locale] = r.total;
        } else {
          locTotals[r.locale] = catalogTotal;
        }
      }

      for (const mRow of byModel) {
        mHtml += `<tr><td>${escapeHtml(mRow.model)}</td>`;
        for (const loc of locales) {
          const count = map[`${mRow.model}\0${loc}`] || 0;
          const totalForLoc = locTotals[loc] || 0;
          if (count === 0) {
            mHtml += '<td style="color: var(--text-secondary); text-align: center;">&mdash;</td>';
          } else {
            const pct = pctPart(count, totalForLoc);
            mHtml += `<td>${count} <span style="color: var(--text-secondary); font-size: 0.85em;">(${pct}%)</span></td>`;
          }
        }
        mHtml += "</tr>";
      }
      mHtml += "</tbody></table></div>";
      return mHtml;
    }

    fetch("/api/stats")
      .then((r) => {
        if (!r.ok) return r.text().then((t) => Promise.reject(new Error(t || r.statusText)));
        return r.json();
      })
      .then((data) => {
        setStatus(statusEl, t("Statistics loaded."), true);
        const c = data.cache;
        const ui = data.uiStrings;
        const gl = data.glossary;

        let html = "";
        html += '<div class="stats-grid"><div class="stats-column">';

        html +=
          '<div class="stats-section"><h3 class="stats-section-title">' +
          escapeHtml(t("Documentation cache")) +
          "</h3>";
        html += '<div class="stats-cards">';
        html += `<div class="stats-card"><span class="stats-card-value">${c.totalSegments}</span><span class="stats-card-label">${escapeHtml(t("Total segments"))}</span></div>`;
        html += `<div class="stats-card"><span class="stats-card-value">${c.staleSegments}</span><span class="stats-card-label">${escapeHtml(t("Stale"))}</span></div>`;
        html += `<div class="stats-card"><span class="stats-card-value">${c.activeSegments}</span><span class="stats-card-label">${escapeHtml(t("Active"))}</span></div>`;
        html += `<div class="stats-card"><span class="stats-card-value">${c.totalFiles}</span><span class="stats-card-label">${escapeHtml(t("Tracked files"))}</span></div>`;
        html += `<div class="stats-card"><span class="stats-card-value">${c.uniqueFilepaths}</span><span class="stats-card-label">${escapeHtml(t("Unique filepaths"))}</span></div>`;
        html += `<div class="stats-card"><span class="stats-card-value">${c.byModel.length}</span><span class="stats-card-label">${escapeHtml(t("Models used"))}</span></div>`;
        html += `<div class="stats-card"><span class="stats-card-value">${gl.available ? gl.totalTerms : 0}</span><span class="stats-card-label">${escapeHtml(t("Glossary entries"))}</span></div>`;
        html += "</div>";

        html +=
          '<table class="stats-table"><thead><tr><th>' +
          escapeHtml(t("Locale")) +
          "</th><th>" +
          escapeHtml(t("Segments")) +
          "</th><th>" +
          escapeHtml(t("Stale")) +
          "</th><th>" +
          escapeHtml(t("Active")) +
          "</th></tr></thead><tbody>";
        for (const row of c.byLocale) {
          html += `<tr><td>${escapeHtml(row.locale)}</td><td>${row.total}</td><td>${row.stale}</td><td>${row.active}</td></tr>`;
        }
        html += "</tbody></table>";

        html +=
          '<h4 class="stats-subtitle">' +
          escapeHtml(t("By model")) +
          '</h4><table class="stats-table"><thead><tr><th>' +
          escapeHtml(t("Model")) +
          "</th><th>" +
          escapeHtml(t("Segments")) +
          "</th><th>" +
          escapeHtml(t("% of total")) +
          "</th></tr></thead><tbody>";
        for (const row of c.byModel) {
          const p = pctPart(row.count, c.totalSegments);
          html += `<tr><td>${escapeHtml(row.model)}</td><td>${row.count}</td><td>${p === "—" ? p : `${p}%`}</td></tr>`;
        }
        html += "</tbody>";
        html += `<tfoot><tr class="stats-table-total"><th scope="row">${escapeHtml(t("Total"))}</th><td>${c.totalSegments}</td><td>${
          c.totalSegments === 0 ? "—" : "100.0%"
        }</td></tr></tfoot></table>`;

        html += "</div>";

        html += '</div><div class="stats-column">';

        html +=
          '<div class="stats-section"><h3 class="stats-section-title">' +
          escapeHtml(t("UI strings (strings.json)")) +
          "</h3>";
        if (!ui.available) {
          html +=
            '<p class="hint stats-unavailable">' +
            escapeHtml(t("strings.json not configured or missing.")) +
            "</p>";
        } else {
          html += `<p class="hint">${escapeHtml(
            t("{{total}} entries ({{plain}} plain, {{plural}} plural)", {
              total: ui.totalEntries,
              plain: ui.plainTotal,
              plural: ui.pluralTotal,
            })
          )}</p>`;
          html += '<div class="stats-cards">';
          html += `<div class="stats-card"><span class="stats-card-value">${ui.plainTotal}</span><span class="stats-card-label">${escapeHtml(t("Plain entries"))}</span></div>`;
          html += `<div class="stats-card"><span class="stats-card-value">${ui.pluralTotal}</span><span class="stats-card-label">${escapeHtml(t("Plural groups"))}</span></div>`;
          html += "</div>";
          html +=
            '<h4 class="stats-subtitle">' + escapeHtml(t("Plain coverage per locale")) + "</h4>";
          html +=
            '<table class="stats-table"><thead><tr><th>' +
            escapeHtml(t("Locale")) +
            "</th><th>" +
            escapeHtml(t("Translated")) +
            "</th><th>" +
            escapeHtml(t("Missing")) +
            "</th><th>" +
            escapeHtml(t("Coverage")) +
            "</th></tr></thead><tbody>";
          for (const row of ui.plainByLocale) {
            const cov = pct(row.translated, ui.plainTotal);
            html += `<tr><td>${escapeHtml(row.locale)}</td><td>${row.translated}</td><td>${row.missing}</td><td>${cov}%</td></tr>`;
          }
          html += "</tbody></table>";
          html +=
            '<h4 class="stats-subtitle">' +
            escapeHtml(t("Plural completeness per locale")) +
            "</h4>";
          html +=
            '<table class="stats-table"><thead><tr><th>' +
            escapeHtml(t("Locale")) +
            "</th><th>" +
            escapeHtml(t("Complete")) +
            "</th><th>" +
            escapeHtml(t("Incomplete")) +
            "</th><th>" +
            escapeHtml(t("Coverage")) +
            "</th></tr></thead><tbody>";
          for (const row of ui.pluralByLocale) {
            const cov = pct(row.complete, ui.pluralTotal);
            html += `<tr><td>${escapeHtml(row.locale)}</td><td>${row.complete}</td><td>${row.incomplete}</td><td>${cov}%</td></tr>`;
          }
          html += "</tbody></table>";

          const totalUiModelUsage = ui.byModel.reduce((sum, r) => sum + r.count, 0);
          html +=
            '<h4 class="stats-subtitle">' +
            escapeHtml(t("By model")) +
            '</h4><table class="stats-table"><thead><tr><th>' +
            escapeHtml(t("Model")) +
            "</th><th>" +
            escapeHtml(t("Entries")) +
            "</th><th>" +
            escapeHtml(t("% of total")) +
            "</th></tr></thead><tbody>";
          for (const row of ui.byModel) {
            const p = pctPart(row.count, totalUiModelUsage);
            html += `<tr><td>${escapeHtml(row.model)}</td><td>${row.count}</td><td>${p === "—" ? p : `${p}%`}</td></tr>`;
          }
          html += "</tbody>";
          html += `<tfoot><tr class="stats-table-total"><th scope="row">${escapeHtml(t("Total"))}</th><td>${totalUiModelUsage}</td><td>${
            totalUiModelUsage === 0 ? "—" : "100.0%"
          }</td></tr></tfoot></table>`;
        }
        html += "</div>";

        html += "</div></div>";

        const cacheMatrix = renderModelLocaleMatrix(
          c.byModel,
          c.byLocale,
          c.byModelLocale,
          "cache"
        );
        const uiMatrix = ui.available
          ? renderModelLocaleMatrix(
              ui.byModel,
              ui.modelLocales.map((locale) => ({ locale })),
              ui.byModelLocale,
              "ui",
              ui.totalEntries
            )
          : "";
        if (cacheMatrix || uiMatrix) {
          html += '<div class="stats-fullwidth">';
          if (cacheMatrix) {
            html +=
              '<div class="stats-section"><h3 class="stats-section-title">' +
              escapeHtml(t("Documentation cache — model × locale")) +
              "</h3>" +
              cacheMatrix +
              "</div>";
          }
          if (uiMatrix) {
            html +=
              '<div class="stats-section"><h3 class="stats-section-title">' +
              escapeHtml(t("UI strings — model × locale")) +
              "</h3>" +
              uiMatrix +
              "</div>";
          }
          html += "</div>";
        }

        contentEl.innerHTML = html;
      })
      .catch((err) => {
        setStatus(statusEl, String(err.message || err), false);
      });
  }

  // ---------- Usage & costs ----------
  const usageState = {
    filters: {
      since: "",
      provider: "",
      model: "",
      operation: "",
      locale: "",
      outcome: "",
    },
  };

  function usageFillSelect(sel, placeholder, values, prev) {
    sel.innerHTML = '<option value="">' + escapeHtml(placeholder) + "</option>";
    for (const v of values || []) {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = v;
      sel.appendChild(opt);
    }
    if (prev && Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
  }

  function usageQueryParams() {
    const params = new URLSearchParams();
    const f = usageState.filters;
    if (f.since) params.set("since", f.since);
    if (f.provider) params.set("provider", f.provider);
    if (f.model) params.set("model", f.model);
    if (f.operation) params.set("operation", f.operation);
    if (f.locale) params.set("locale", f.locale);
    if (f.outcome) params.set("outcome", f.outcome);
    return params;
  }

  function usageResolvedCost(row) {
    const stored = (row.callsWithCost ?? 0) > 0 ? Number(row.actualCostUsd) : undefined;
    const estimated = row.estimatedCostUsd == null ? undefined : Number(row.estimatedCostUsd);
    if (stored == null && estimated == null) return undefined;
    return (stored ?? 0) + (estimated ?? 0);
  }

  function usageFormatCost(amount) {
    if (amount == null) return "—";
    return "$" + Number(amount).toFixed(6);
  }

  function usageCard(value, label, muted) {
    const extra = muted ? " stats-card-muted" : "";
    return `<div class="stats-card${extra}"><span class="stats-card-value">${escapeHtml(String(value))}</span><span class="stats-card-label">${escapeHtml(label)}</span></div>`;
  }

  function usageBreakdownTable(title, firstHeader, rows, firstKey) {
    if (!rows || rows.length === 0) {
      return (
        '<h4 class="stats-subtitle">' +
        escapeHtml(title) +
        '</h4><p class="hint stats-unavailable">' +
        escapeHtml(t("(no API-call rows)")) +
        "</p>"
      );
    }
    let html =
      '<h4 class="stats-subtitle">' +
      escapeHtml(title) +
      '</h4><table class="stats-table"><thead><tr><th>' +
      escapeHtml(firstHeader) +
      "</th><th>" +
      escapeHtml(t("Calls")) +
      "</th><th>" +
      escapeHtml(t("Tokens")) +
      "</th><th>" +
      escapeHtml(t("Cost")) +
      "</th></tr></thead><tbody>";
    for (const row of rows) {
      html += `<tr><td>${escapeHtml(String(row[firstKey]))}</td><td>${row.calls}</td><td>${Number(row.totalTokens).toLocaleString()}</td><td>${usageFormatCost(usageResolvedCost(row))}</td></tr>`;
    }
    html += "</tbody></table>";
    return html;
  }

  function usageReadFiltersFromForm() {
    usageState.filters.since = document.getElementById("usage-filter-since").value.trim();
    usageState.filters.provider = document.getElementById("usage-filter-provider").value.trim();
    usageState.filters.model = document.getElementById("usage-filter-model").value.trim();
    usageState.filters.operation = document.getElementById("usage-filter-operation").value.trim();
    usageState.filters.locale = document.getElementById("usage-filter-locale").value.trim();
    usageState.filters.outcome = document.getElementById("usage-filter-outcome").value.trim();
  }

  async function usageLoadFilterOptions() {
    try {
      const res = await fetch("/api/usage/filter-options");
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      usageFillSelect(
        document.getElementById("usage-filter-provider"),
        t("All providers"),
        data.providers,
        usageState.filters.provider
      );
      usageFillSelect(
        document.getElementById("usage-filter-model"),
        t("All models"),
        data.models,
        usageState.filters.model
      );
      usageFillSelect(
        document.getElementById("usage-filter-operation"),
        t("All operations"),
        data.operations,
        usageState.filters.operation
      );
      usageFillSelect(
        document.getElementById("usage-filter-locale"),
        t("All locales"),
        data.locales,
        usageState.filters.locale
      );
    } catch (err) {
      console.error("Error loading usage filter options:", err);
    }
  }

  async function usageLoadAggregates() {
    const statusEl = document.getElementById("usage-status");
    const contentEl = document.getElementById("usage-content");
    const res = await fetch("/api/usage?" + usageQueryParams().toString());
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || res.statusText);
    }
    const data = await res.json();
    const s = data.summary || {};
    const costAmount = usageResolvedCost(s);
    let html = '<div class="stats-cards">';
    html += usageCard(s.calls ?? 0, t("Total calls"));
    html += usageCard(s.acceptedCalls ?? 0, t("Accepted"));
    html += usageCard(s.discardedCalls ?? 0, t("Discarded"));
    html += usageCard(Number(s.totalTokens ?? 0).toLocaleString(), t("Total tokens"));
    html += usageCard(usageFormatCost(costAmount), t("Cost"), costAmount == null);
    html += "</div>";

    html += '<div class="stats-grid"><div class="stats-column">';
    html += usageBreakdownTable(t("By provider"), t("Provider"), data.byProvider, "provider");
    html += usageBreakdownTable(t("By model"), t("Model"), data.byModel, "model");
    html += '</div><div class="stats-column">';
    html += usageBreakdownTable(t("By operation"), t("Operation"), data.byOperation, "operation");
    html += usageBreakdownTable(t("By locale"), t("Locale"), data.byLocale, "locale");
    html += "</div></div>";

    const since = usageState.filters.since || "";
    const showMonths = since === "" || since === "2mo" || since === "3mo";
    const timeRows = [];
    for (const row of data.byDay || []) {
      timeRows.push({ period: row.day, ...row });
    }
    if (showMonths) {
      for (const row of data.byMonth || []) {
        timeRows.push({ period: row.month, ...row });
      }
    }
    if (timeRows.length > 0) {
      html += '<div class="stats-fullwidth"><div class="stats-section">';
      html +=
        '<h3 class="stats-section-title">' +
        escapeHtml(t("Usage over time")) +
        '</h3><table class="stats-table" style="max-width:none;"><thead><tr><th>' +
        escapeHtml(t("Date")) +
        "</th><th>" +
        escapeHtml(t("Calls")) +
        "</th><th>" +
        escapeHtml(t("Accepted")) +
        "</th><th>" +
        escapeHtml(t("Discarded")) +
        "</th><th>" +
        escapeHtml(t("Tokens")) +
        "</th><th>" +
        escapeHtml(t("Cost")) +
        "</th></tr></thead><tbody>";
      for (const row of timeRows) {
        html += `<tr><td>${escapeHtml(row.period)}</td><td>${row.calls}</td><td>${row.acceptedCalls}</td><td>${row.discardedCalls}</td><td>${Number(row.totalTokens).toLocaleString()}</td><td>${usageFormatCost(usageResolvedCost(row))}</td></tr>`;
      }
      html += "</tbody></table></div></div>";
    }

    contentEl.innerHTML = html;
    setStatus(statusEl, t("Usage loaded."), true);
  }

  function loadUsage() {
    const statusEl = document.getElementById("usage-status");
    setStatus(statusEl, t("Loading usage…"), false);
    usageLoadFilterOptions()
      .then(() => usageLoadAggregates())
      .catch((err) => {
        setStatus(statusEl, String(err.message || err), false);
      });
  }

  function usageApplyFilters() {
    usageReadFiltersFromForm();
    loadUsage();
  }

  function usageClearFilters() {
    document.getElementById("usage-filter-since").value = "";
    document.getElementById("usage-filter-provider").value = "";
    document.getElementById("usage-filter-model").value = "";
    document.getElementById("usage-filter-operation").value = "";
    document.getElementById("usage-filter-locale").value = "";
    document.getElementById("usage-filter-outcome").value = "";
    usageApplyFilters();
  }

  function usageSyncDeleteButton() {
    const preset = document.getElementById("usage-delete-older-than").value.trim();
    document.getElementById("usage-btn-delete-data").disabled = preset === "";
  }

  async function usageDeleteData() {
    const olderThan = document.getElementById("usage-delete-older-than").value.trim();
    if (!olderThan) return;
    try {
      const previewRes = await fetch("/api/usage/clear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ olderThan, dryRun: true }),
      });
      if (!previewRes.ok) throw new Error(await previewRes.text());
      const preview = await previewRes.json();
      const calls = preview.removedCalls ?? 0;
      const totals = preview.removedTotals ?? 0;
      const confirmMsg =
        (olderThan === "all"
          ? t("Delete all usage data")
          : t("Delete usage older than {{when}}", { when: olderThan })) +
        " (" +
        usageCountDetail(calls, totals) +
        ")? " +
        t("This cannot be undone.");
      if (!window.confirm(confirmMsg)) {
        return;
      }
      const res = await fetch("/api/usage/clear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ olderThan }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setStatus(
        document.getElementById("usage-status"),
        t("Deleted {{count}} usage rows", { plurals: true, count: data.removed ?? 0 }) +
          " (" +
          t("{{count}} calls", { plurals: true, count: data.removedCalls ?? 0 }) +
          ", " +
          t("{{count}} monthly totals", { plurals: true, count: data.removedTotals ?? 0 }) +
          ").",
        true
      );
      loadUsage();
    } catch (err) {
      setStatus(document.getElementById("usage-status"), String(err.message || err), false);
    }
  }

  function usageInit() {
    document.getElementById("usage-btn-apply").addEventListener("click", usageApplyFilters);
    document.getElementById("usage-btn-clear").addEventListener("click", usageClearFilters);
    document.getElementById("usage-btn-delete-data").addEventListener("click", usageDeleteData);
    document
      .getElementById("usage-delete-older-than")
      .addEventListener("change", usageSyncDeleteButton);
    usageSyncDeleteButton();
    for (const id of [
      "usage-filter-since",
      "usage-filter-provider",
      "usage-filter-model",
      "usage-filter-operation",
      "usage-filter-locale",
      "usage-filter-outcome",
    ]) {
      document.getElementById(id).addEventListener("change", usageApplyFilters);
    }
  }

  // ---------- Models ----------
  const modelsState = {
    provider: "",
    providers: [],
    priority: "quality",
    loading: false,
    rows: [],
    configured: [],
    selected: [],
    attribution: "",
    locale: "",
    savedLocales: [],
    pendingLocales: [],
    targetLocales: [],
    intoCodes: [],
    intoChrF: true,
  };

  function modelsLocaleKey(locale) {
    return String(locale || "")
      .trim()
      .toLowerCase();
  }

  function modelsRenderTabs() {
    const strip = document.getElementById("models-locale-tabs");
    const add = document.getElementById("models-tab-add");
    const project = document.getElementById("models-tab-project");
    if (!strip || !add || !project) return;
    strip.querySelectorAll("button[data-locale-tab]").forEach((el) => el.remove());
    const seen = new Set();
    const labels = [];
    for (const row of modelsState.savedLocales) {
      const key = modelsLocaleKey(row.locale);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      labels.push(row.locale);
    }
    for (const locale of modelsState.pendingLocales) {
      const key = modelsLocaleKey(locale);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      labels.push(locale);
    }
    for (const locale of labels) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.localeTab = locale;
      btn.setAttribute("role", "tab");
      btn.textContent = locale;
      const active = modelsLocaleKey(modelsState.locale) === modelsLocaleKey(locale);
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
      btn.addEventListener("click", () => {
        modelsSelectLocale(locale);
      });
      strip.insertBefore(btn, add);
    }
    const projectActive = modelsState.locale === "";
    project.classList.toggle("active", projectActive);
    project.setAttribute("aria-selected", projectActive ? "true" : "false");
    const remove = document.getElementById("models-btn-remove");
    if (remove) remove.hidden = modelsState.locale === "";
  }

  function modelsSelectLocale(locale) {
    const next = locale || "";
    if (next === modelsState.locale) return;
    if (next !== "" && modelsLocaleKey(next) === modelsLocaleKey(modelsState.locale)) return;
    modelsState.locale = next;
    modelsState.selected = [];
    const top = document.getElementById("models-top");
    if (top) top.value = next ? "3" : "8";
    const box = document.getElementById("models-select-top");
    if (box) box.checked = false;
    modelsRenderTabs();
    void modelsLoad();
  }

  function modelsFillLocaleOptions() {
    const list = document.getElementById("models-locale-options");
    if (!list) return;
    const seen = new Set();
    const options = [];
    for (const locale of modelsState.targetLocales) {
      const key = modelsLocaleKey(locale);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      options.push(locale);
    }
    list.innerHTML = options
      .map((locale) => '<option value="' + escapeHtml(locale) + '"></option>')
      .join("");
  }

  function modelsUpdateSuggestMeta() {
    const suggestMeta = document.getElementById("models-suggest-meta");
    if (!suggestMeta) return;
    if (modelsState.locale) {
      const codes =
        Array.isArray(modelsState.intoCodes) && modelsState.intoCodes.length > 0
          ? modelsState.intoCodes.join(", ")
          : modelsState.locale;
      suggestMeta.textContent = t(
        "Into-language ChrF for {{codes}}. This is not a source-to-target pair. Check rows, then update config to write localeModels.",
        { codes }
      );
      return;
    }
    suggestMeta.textContent = t(
      "Ranked catalog. Check rows, then update config to replace the chain on the left."
    );
  }

  function modelsSetStatus(message, isError) {
    const el = document.getElementById("models-status");
    el.textContent = message || "";
    el.style.color = isError ? "var(--danger)" : "";
  }

  function modelsSetLoading(loading, ready = false) {
    modelsState.loading = loading;
    document.getElementById("models-loading").textContent = loading
      ? t("Loading model suggestions…")
      : "";
    document.getElementById("models-toolbar").toggleAttribute("inert", loading);
    const tabs = document.getElementById("models-locale-tabs");
    if (tabs) tabs.toggleAttribute("inert", loading);
    document.getElementById("models-actions").toggleAttribute("inert", !ready);
    const results = document.getElementById("models-results");
    results.toggleAttribute("inert", !ready);
    results.setAttribute("aria-busy", String(loading));
  }

  function modelsReportSelection() {
    const count = modelsState.selected.length;
    modelsSetStatus(t("{{count}} models selected.", { plurals: true, count }), false);
  }

  function modelsFormatMeasure(value, digits) {
    return typeof value === "number" && Number.isFinite(value) ? value.toFixed(digits) : "—";
  }

  function modelsFormatUsd(value) {
    return typeof value === "number" && Number.isFinite(value) ? "$" + value.toFixed(3) : "—";
  }

  function modelsFormatFrontier(value) {
    return typeof value === "number" && Number.isFinite(value) ? String(value) : "—";
  }

  function modelsFrontierCell(row) {
    const text = modelsFormatFrontier(row.frontierLayer);
    if (!row.dominatedBy) {
      return text;
    }
    return (
      '<span title="' +
      modelsEscapeAttr(t("Dominated by {{model}}", { model: row.dominatedBy })) +
      '">' +
      text +
      "</span>"
    );
  }

  const MODELS_GRIP_SVG =
    '<svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true" focusable="false">' +
    '<circle cx="4" cy="3" r="1.4" fill="currentColor"/>' +
    '<circle cx="10" cy="3" r="1.4" fill="currentColor"/>' +
    '<circle cx="4" cy="9" r="1.4" fill="currentColor"/>' +
    '<circle cx="10" cy="9" r="1.4" fill="currentColor"/>' +
    '<circle cx="4" cy="15" r="1.4" fill="currentColor"/>' +
    '<circle cx="10" cy="15" r="1.4" fill="currentColor"/>' +
    "</svg>";

  /** Ignore header-checkbox changes caused by syncing its checked state. */
  let modelsHeaderSync = false;
  /** Row id to highlight after the next tbody render. */
  let modelsHighlightId = "";
  /** `{ id, action }` so keyboard focus returns to the same arrow after a move. */
  let modelsFocusRestore = null;
  let modelsDragFrom = null;

  function modelsEscapeAttr(value) {
    return escapeHtml(value).replace(/"/g, "&quot;");
  }

  function modelsSyncSelectedOrder() {
    const picked = new Set(modelsState.selected);
    modelsState.selected = modelsState.rows.map((row) => row.id).filter((id) => picked.has(id));
  }

  /** Integer >= 1 from the header field, or null when the field is not a valid count. */
  function modelsTopCount() {
    const raw = Number(document.getElementById("models-top").value);
    if (!Number.isInteger(raw) || raw < 1) return null;
    return raw;
  }

  function modelsSelectionMatchesTop() {
    const n = modelsTopCount();
    if (n === null) return false;
    const top = modelsState.rows.slice(0, n).map((row) => row.id);
    if (modelsState.selected.length !== top.length) return false;
    return modelsState.selected.every((id, index) => id === top[index]);
  }

  function modelsSyncHeaderCheckbox() {
    const box = document.getElementById("models-select-top");
    if (!box) return;
    modelsHeaderSync = true;
    box.checked = modelsSelectionMatchesTop();
    modelsHeaderSync = false;
  }

  function modelsKeepPreviousSelection(previous) {
    const keep = new Set(previous);
    modelsState.selected = modelsState.rows.map((row) => row.id).filter((id) => keep.has(id));
  }

  function modelsSelectTopRows() {
    const n = modelsTopCount();
    if (n === null) {
      modelsSetStatus(t("--top must be an integer >= 1."), true);
      return false;
    }
    modelsState.selected = modelsState.rows.slice(0, n).map((row) => row.id);
    return true;
  }

  /** Move `from` so it occupies index `to`. Other rows shift to make room. */
  function modelsMoveRow(from, to) {
    if (to < 0 || to >= modelsState.rows.length || from === to) return false;
    const copy = modelsState.rows.slice();
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    modelsState.rows = copy;
    modelsSyncSelectedOrder();
    return true;
  }

  function modelsConfiguredMissing(row) {
    return !row || row.rank === 0 || row.rank == null;
  }

  function modelsRenderConfigured() {
    const body = document.getElementById("models-config-tbody");
    const meta = document.getElementById("models-config-meta");
    if (!body) return;
    const provider = modelsState.provider || "";
    if (meta) {
      if (modelsState.locale) {
        meta.textContent = t("localeModels for {{locale}}. First row is tried first.", {
          locale: modelsState.locale,
        });
      } else {
        meta.textContent = provider
          ? t("Fallback chain for {{provider}}. First row is tried first.", { provider })
          : t("Fallback chain for the selected provider. First row is tried first.");
      }
    }
    modelsUpdateSuggestMeta();
    if (modelsState.configured.length === 0) {
      const empty = modelsState.locale
        ? t("No models are configured for {{locale}}.", { locale: modelsState.locale })
        : t("No translation models are configured for this provider.");
      body.innerHTML =
        '<tr class="models-config-empty-row"><td colspan="9" class="models-config-empty">' +
        escapeHtml(empty) +
        "</td></tr>";
      return;
    }
    body.innerHTML = modelsState.configured
      .map((row, index) => {
        const missing = modelsConfiguredMissing(row);
        const badge = missing
          ? '<span class="models-missing-badge">' + escapeHtml(t("Not in catalog")) + "</span>"
          : "";
        return (
          '<tr class="' +
          (missing ? "models-row-missing" : "") +
          '"><td><span class="models-order">' +
          (index + 1) +
          "</span></td><td>" +
          escapeHtml(row.id) +
          badge +
          "</td><td>" +
          modelsFormatMeasure(row.index, 1) +
          "</td><td>" +
          modelsFormatMeasure(row.chrf, 3) +
          "</td><td>" +
          modelsFormatMeasure(row.arenaScore, 1) +
          "</td><td>" +
          modelsFormatUsd(row.inputPerMTokens) +
          "</td><td>" +
          modelsFormatUsd(row.outputPerMTokens) +
          "</td><td>" +
          modelsFormatUsd(row.blendedPerMTokens) +
          "</td><td>" +
          modelsFrontierCell(row) +
          "</td></tr>"
        );
      })
      .join("");
  }

  function modelsRenderTable() {
    const body = document.getElementById("models-tbody");
    if (!body) return;
    const highlightId = modelsHighlightId;
    const focus = modelsFocusRestore;
    modelsHighlightId = "";
    modelsFocusRestore = null;
    const last = modelsState.rows.length - 1;
    body.innerHTML = modelsState.rows
      .map((row, index) => {
        const checked = modelsState.selected.indexOf(row.id) >= 0 ? " checked" : "";
        const upDisabled = index === 0 ? " disabled" : "";
        const downDisabled = index === last ? " disabled" : "";
        const highlight = highlightId === row.id ? " models-row-moved" : "";
        const idAttr = modelsEscapeAttr(row.id);
        return (
          '<tr class="models-row' +
          highlight +
          '" data-index="' +
          index +
          '"><td class="models-col-reorder"><span class="models-reorder-controls">' +
          '<span class="models-drag" draggable="true" aria-hidden="true" data-drag-index="' +
          index +
          '" title="' +
          modelsEscapeAttr(t("Drag to reorder {{model}}", { model: row.id })) +
          '">' +
          MODELS_GRIP_SVG +
          "</span>" +
          '<button type="button" class="models-move" data-move="up" data-index="' +
          index +
          '" data-model-id="' +
          idAttr +
          '"' +
          upDisabled +
          ' aria-label="' +
          modelsEscapeAttr(t("Move {{model}} up", { model: row.id })) +
          '">↑</button>' +
          '<button type="button" class="models-move" data-move="down" data-index="' +
          index +
          '" data-model-id="' +
          idAttr +
          '"' +
          downDisabled +
          ' aria-label="' +
          modelsEscapeAttr(t("Move {{model}} down", { model: row.id })) +
          '">↓</button></span></td><td><input type="checkbox" data-model-id="' +
          idAttr +
          '"' +
          checked +
          ' aria-label="' +
          modelsEscapeAttr(t("Select {{model}}", { model: row.id })) +
          '" /></td><td>' +
          row.rank +
          "</td><td>" +
          escapeHtml(row.id) +
          "</td><td>" +
          modelsFormatMeasure(row.index, 1) +
          "</td><td>" +
          modelsFormatMeasure(row.chrf, 3) +
          "</td><td>" +
          modelsFormatMeasure(row.arenaScore, 1) +
          "</td><td>" +
          modelsFormatUsd(row.inputPerMTokens) +
          "</td><td>" +
          modelsFormatUsd(row.outputPerMTokens) +
          "</td><td>" +
          modelsFormatUsd(row.blendedPerMTokens) +
          "</td><td>" +
          modelsFrontierCell(row) +
          "</td></tr>"
        );
      })
      .join("");
    body.querySelectorAll("input[data-model-id]").forEach((box) => {
      box.addEventListener("change", () => {
        const id = box.getAttribute("data-model-id");
        if (box.checked) {
          if (modelsState.selected.indexOf(id) < 0) modelsState.selected.push(id);
        } else {
          modelsState.selected = modelsState.selected.filter((item) => item !== id);
        }
        modelsSyncSelectedOrder();
        modelsSyncHeaderCheckbox();
        modelsReportSelection();
      });
    });
    body.querySelectorAll("button[data-move]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const index = Number(btn.getAttribute("data-index"));
        const action = btn.getAttribute("data-move") === "up" ? "up" : "down";
        const next = action === "up" ? index - 1 : index + 1;
        const id = btn.getAttribute("data-model-id");
        if (!modelsMoveRow(index, next)) return;
        modelsHighlightId = id;
        modelsFocusRestore = { id, action };
        modelsRenderTable();
      });
    });
    body.querySelectorAll(".models-drag").forEach((handle) => {
      handle.addEventListener("dragstart", (event) => {
        modelsDragFrom = Number(handle.getAttribute("data-drag-index"));
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", String(modelsDragFrom));
        }
        const row = handle.closest("tr");
        if (row) row.classList.add("models-row-dragging");
      });
      handle.addEventListener("dragend", () => {
        modelsDragFrom = null;
        const line = body.querySelector(".models-drop-line");
        if (line) line.remove();
        body.querySelectorAll(".models-row-dragging").forEach((el) => {
          el.classList.remove("models-row-dragging");
        });
      });
    });
    function modelsShowDropLine(beforeRow) {
      let line = body.querySelector(".models-drop-line");
      if (!line) {
        line = document.createElement("tr");
        line.className = "models-drop-line";
        line.setAttribute("aria-hidden", "true");
        const cell = document.createElement("td");
        cell.colSpan = beforeRow.cells.length || 9;
        line.appendChild(cell);
      }
      if (line !== beforeRow.previousElementSibling) {
        beforeRow.parentNode.insertBefore(line, beforeRow);
      }
    }
    /** Index the bar or row represents. The bar sits in front of the row it targets. */
    function modelsDropIndex(row) {
      const source = row.classList.contains("models-drop-line") ? row.nextElementSibling : row;
      if (!source || !source.hasAttribute("data-index")) return null;
      const to = Number(source.getAttribute("data-index"));
      return Number.isInteger(to) ? to : null;
    }
    function modelsEventRow(event) {
      const target = event.target;
      if (!target || typeof target.closest !== "function") return null;
      const row = target.closest("tr");
      if (!row || row.parentNode !== body) return null;
      return row;
    }
    // Bind once. Rendering replaces rows, and the insertion bar is created mid-drag.
    if (body.dataset.modelsDnd !== "1") {
      body.dataset.modelsDnd = "1";
      const allowModelsDrop = (event) => {
        if (modelsDragFrom === null) return;
        const row = modelsEventRow(event);
        if (!row) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        if (row.classList.contains("models-drop-line")) return;
        const to = modelsDropIndex(row);
        if (to === null || to === modelsDragFrom) {
          const line = body.querySelector(".models-drop-line");
          if (line) line.remove();
          return;
        }
        modelsShowDropLine(row);
      };
      body.addEventListener("dragenter", allowModelsDrop);
      body.addEventListener("dragover", allowModelsDrop);
      body.addEventListener("drop", (event) => {
        const row = modelsEventRow(event);
        if (!row) return;
        event.preventDefault();
        const to = modelsDropIndex(row);
        const from = modelsDragFrom;
        modelsDragFrom = null;
        if (to === null || from === null || !modelsMoveRow(from, to)) return;
        const moved = modelsState.rows[to];
        modelsHighlightId = moved ? moved.id : "";
        modelsRenderTable();
      });
    }
    modelsSyncHeaderCheckbox();
    if (focus && focus.id) {
      const cssApi = window.CSS;
      const escapedId =
        cssApi && typeof cssApi.escape === "function" ? cssApi.escape(focus.id) : focus.id;
      const selector =
        'button[data-move="' + focus.action + '"][data-model-id="' + escapedId + '"]';
      const btn = body.querySelector(selector);
      if (btn) btn.focus();
    }
  }

  function modelsOptionalNumber(id) {
    const raw = document.getElementById(id).value.trim();
    if (raw === "") return { ok: true };
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return { ok: false };
    return { ok: true, value: n };
  }

  let modelsLoadSeq = 0;

  async function modelsLoad() {
    const provider = document.getElementById("models-provider").value || modelsState.provider;
    const priority = document.getElementById("models-priority").value || "quality";
    const maxPrice = modelsOptionalNumber("models-max-price");
    const maxOutput = modelsOptionalNumber("models-max-output");
    const minDelta = modelsOptionalNumber("models-min-delta");
    if (!maxPrice.ok) {
      modelsSetStatus(t("--max-price must be a number >= 0."), true);
      return false;
    }
    if (!maxOutput.ok) {
      modelsSetStatus(t("--max-output must be a number >= 0."), true);
      return false;
    }
    if (!minDelta.ok) {
      modelsSetStatus(t("--min-delta must be a number >= 0."), true);
      return false;
    }
    const seq = ++modelsLoadSeq;
    modelsState.priority = priority;
    const headerChecked = document.getElementById("models-select-top").checked;
    const previousSelected = modelsState.selected.slice();
    modelsSetStatus("", false);
    modelsSetLoading(true);
    const params = new URLSearchParams();
    if (provider) params.set("provider", provider);
    params.set("priority", priority);
    if (maxPrice.value !== undefined) {
      params.set("maxPrice", String(maxPrice.value));
    }
    if (maxOutput.value !== undefined) {
      params.set("maxOutput", String(maxOutput.value));
    }
    if (minDelta.value !== undefined) params.set("minDelta", String(minDelta.value));
    if (modelsState.locale) params.set("locale", modelsState.locale);
    let ready = false;
    try {
      const res = await fetch("/api/model-suggestions?" + params.toString());
      if (seq !== modelsLoadSeq) return;
      const body = await res.json();
      if (seq !== modelsLoadSeq) return;
      if (!res.ok) throw new Error(body.error || res.statusText);
      modelsState.providers = Array.isArray(body.providers) ? body.providers : [];
      modelsState.provider = body.provider || provider;
      modelsState.rows = Array.isArray(body.models) ? body.models : [];
      modelsState.configured = Array.isArray(body.configuredModels)
        ? body.configuredModels
        : Array.isArray(body.translationModels)
          ? body.translationModels.map((id) => ({ id, rank: 0 }))
          : [];
      modelsState.savedLocales = Array.isArray(body.localeModels) ? body.localeModels : [];
      modelsState.targetLocales = Array.isArray(body.targetLocales) ? body.targetLocales : [];
      modelsState.intoCodes = Array.isArray(body.intoCodes) ? body.intoCodes : [];
      modelsState.intoChrF = body.intoChrF !== false;
      modelsState.pendingLocales = modelsState.pendingLocales.filter((locale) => {
        return !modelsState.savedLocales.some(
          (row) => modelsLocaleKey(row.locale) === modelsLocaleKey(locale)
        );
      });
      modelsFillLocaleOptions();
      modelsRenderTabs();
      const select = document.getElementById("models-provider");
      const providerWrap = document.getElementById("models-provider-wrap");
      if (providerWrap) providerWrap.hidden = modelsState.providers.length < 2;
      select.innerHTML = modelsState.providers
        .map((name) => {
          const selected = name === modelsState.provider ? " selected" : "";
          return (
            '<option value="' +
            escapeHtml(name) +
            '"' +
            selected +
            ">" +
            escapeHtml(name) +
            "</option>"
          );
        })
        .join("");
      const attr = body.attribution || {};
      const lb = attr.languagebench || {};
      const arena = attr.arena || {};
      const md = attr.modelsDev || {};
      document.getElementById("models-attribution").textContent = t(
        "Scores: languagebench ChrF ({{lbLicense}}, {{lbUrl}}); Arena Score ({{arenaLicense}}, {{arenaUrl}}); prices: provider catalog or models.dev ({{mdLicense}}, {{mdUrl}}).",
        {
          lbLicense: lb.license || "",
          lbUrl: lb.url || "",
          arenaLicense: arena.license || "",
          arenaUrl: arena.url || "",
          mdLicense: md.license || "",
          mdUrl: md.url || "",
        }
      );
      const warnings = Array.isArray(body.warnings) ? body.warnings : [];
      if (headerChecked) {
        if (!modelsSelectTopRows()) {
          modelsKeepPreviousSelection(previousSelected);
        } else {
          modelsSetStatus(warnings.join(" "), warnings.length > 0);
        }
      } else {
        modelsKeepPreviousSelection(previousSelected);
        modelsSetStatus(warnings.join(" "), warnings.length > 0);
      }
      modelsRenderConfigured();
      modelsRenderTable();
      ready = true;
      return true;
    } catch (e) {
      if (seq !== modelsLoadSeq) return false;
      modelsSetStatus(e instanceof Error ? e.message : String(e), true);
      return false;
    } finally {
      if (seq === modelsLoadSeq) modelsSetLoading(false, ready);
    }
  }

  function modelsFilterOnEnter(event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    void modelsLoad();
  }

  function modelsTopOnEnter(event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const box = document.getElementById("models-select-top");
    if (!box.checked) return;
    if (!modelsSelectTopRows()) return;
    modelsRenderTable();
    modelsReportSelection();
  }

  function modelsOnHeaderToggle() {
    if (modelsHeaderSync) return;
    const box = document.getElementById("models-select-top");
    if (!box.checked) {
      modelsState.selected = [];
      modelsRenderTable();
      modelsReportSelection();
      return;
    }
    if (!modelsSelectTopRows()) {
      modelsHeaderSync = true;
      box.checked = false;
      modelsHeaderSync = false;
      return;
    }
    modelsRenderTable();
    modelsReportSelection();
  }

  function modelsInit() {
    document.getElementById("models-btn-reload").addEventListener("click", () => {
      void modelsLoad();
    });
    document.getElementById("models-select-top").addEventListener("change", modelsOnHeaderToggle);
    document.getElementById("models-top").addEventListener("keydown", modelsTopOnEnter);
    document.getElementById("models-priority").addEventListener("change", () => {
      void modelsLoad();
    });
    document.getElementById("models-provider").addEventListener("change", () => {
      modelsState.pendingLocales = [];
      modelsState.locale = "";
      modelsState.selected = [];
      const top = document.getElementById("models-top");
      if (top) top.value = "8";
      const box = document.getElementById("models-select-top");
      if (box) box.checked = false;
      modelsRenderTabs();
      void modelsLoad();
    });
    document.getElementById("models-tab-project").addEventListener("click", () => {
      modelsSelectLocale("");
    });
    document.getElementById("models-tab-add").addEventListener("click", () => {
      const dialog = document.getElementById("models-add-dialog");
      const input = document.getElementById("models-add-input");
      const error = document.getElementById("models-add-error");
      if (error) error.textContent = "";
      if (input) input.value = "";
      if (dialog && typeof dialog.showModal === "function") dialog.showModal();
      if (input) input.focus();
    });
    document.getElementById("models-add-cancel").addEventListener("click", () => {
      const dialog = document.getElementById("models-add-dialog");
      if (dialog && typeof dialog.close === "function") dialog.close();
    });
    document.getElementById("models-add-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const input = document.getElementById("models-add-input");
      const error = document.getElementById("models-add-error");
      const locale = input ? input.value.trim() : "";
      if (!locale) {
        if (error) error.textContent = t("Enter a BCP-47 locale.");
        return;
      }
      const key = modelsLocaleKey(locale);
      const saved = modelsState.savedLocales.find((row) => modelsLocaleKey(row.locale) === key);
      const dialog = document.getElementById("models-add-dialog");
      if (dialog && typeof dialog.close === "function") dialog.close();
      if (saved) {
        modelsSelectLocale(saved.locale);
        return;
      }
      if (!modelsState.pendingLocales.some((item) => modelsLocaleKey(item) === key)) {
        modelsState.pendingLocales.push(locale);
      }
      modelsSelectLocale(locale);
    });
    document.getElementById("models-max-price").addEventListener("change", () => {
      void modelsLoad();
    });
    document.getElementById("models-max-output").addEventListener("change", () => {
      void modelsLoad();
    });
    document.getElementById("models-min-delta").addEventListener("change", () => {
      void modelsLoad();
    });
    document.getElementById("models-max-price").addEventListener("keydown", modelsFilterOnEnter);
    document.getElementById("models-max-output").addEventListener("keydown", modelsFilterOnEnter);
    document.getElementById("models-min-delta").addEventListener("keydown", modelsFilterOnEnter);
    document.getElementById("models-btn-apply").addEventListener("click", async () => {
      if (modelsState.selected.length === 0) {
        modelsSetStatus(t("Select at least one model."), true);
        return;
      }
      if (modelsState.locale && modelsState.intoChrF === false) {
        modelsSetStatus(
          t(
            "{{locale}} has no languagebench into-language ChrF for {{codes}}. The index is Arena only.",
            {
              locale: modelsState.locale,
              codes: (modelsState.intoCodes || []).join(", "),
            }
          ),
          true
        );
        return;
      }
      const confirmed = window.confirm(
        modelsState.locale
          ? t(
              'Write localeModels for "{{locale}}" with {{count}} models? The current config file will be copied to a timestamped backup first.',
              {
                plurals: true,
                locale: modelsState.locale,
                count: modelsState.selected.length,
              }
            )
          : t(
              'Replace translationModels for provider "{{provider}}" with {{count}} models? The current config file will be copied to a timestamped backup first.',
              { plurals: true, provider: modelsState.provider, count: modelsState.selected.length }
            )
      );
      if (!confirmed) return;
      modelsSetStatus(t("Updating config…"), false);
      try {
        const res = await fetch(
          modelsState.locale
            ? "/api/model-suggestions/apply-locale"
            : "/api/model-suggestions/apply",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              modelsState.locale
                ? {
                    provider: modelsState.provider,
                    locale: modelsState.locale,
                    models: modelsState.selected,
                  }
                : {
                    provider: modelsState.provider,
                    models: modelsState.selected,
                  }
            ),
          }
        );
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || res.statusText);
        const appliedMsg = modelsState.locale
          ? t("Updated localeModels for {{locale}}. Backup → {{path}}.", {
              locale: modelsState.locale,
              path: body.backupPath || "",
            })
          : t("Updated translationModels. Backup → {{path}}.", {
              path: body.backupPath || "",
            });
        modelsSetStatus(appliedMsg, false);
        const reloaded = await modelsLoad();
        if (reloaded) modelsSetStatus(appliedMsg, false);
      } catch (e) {
        modelsSetStatus(e instanceof Error ? e.message : String(e), true);
      }
    });
    document.getElementById("models-btn-remove").addEventListener("click", async () => {
      const locale = modelsState.locale;
      if (!locale) return;
      const saved = modelsState.savedLocales.some(
        (row) => modelsLocaleKey(row.locale) === modelsLocaleKey(locale)
      );
      if (!saved) {
        modelsState.pendingLocales = modelsState.pendingLocales.filter(
          (item) => modelsLocaleKey(item) !== modelsLocaleKey(locale)
        );
        modelsSelectLocale("");
        return;
      }
      const confirmed = window.confirm(
        t(
          'Remove localeModels for "{{locale}}"? The current config file will be copied to a timestamped backup first.',
          { locale }
        )
      );
      if (!confirmed) return;
      modelsSetStatus(t("Updating config…"), false);
      try {
        const res = await fetch("/api/model-suggestions/remove-locale", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider: modelsState.provider, locale }),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || res.statusText);
        modelsState.pendingLocales = modelsState.pendingLocales.filter(
          (item) => modelsLocaleKey(item) !== modelsLocaleKey(locale)
        );
        const removedMsg = t("Removed localeModels for {{locale}}. Backup → {{path}}.", {
          locale,
          path: body.backupPath || "",
        });
        modelsState.locale = "";
        modelsState.selected = [];
        const top = document.getElementById("models-top");
        if (top) top.value = "8";
        const reloaded = await modelsLoad();
        if (reloaded) modelsSetStatus(removedMsg, false);
      } catch (e) {
        modelsSetStatus(e instanceof Error ? e.message : String(e), true);
      }
    });
    document.getElementById("models-btn-copy").addEventListener("click", async () => {
      const text = modelsState.locale
        ? JSON.stringify(
            {
              localeModels: [{ locale: modelsState.locale, models: modelsState.selected }],
            },
            null,
            2
          )
        : JSON.stringify({ translationModels: modelsState.selected }, null, 2);
      try {
        await navigator.clipboard.writeText(text);
        modelsSetStatus(
          modelsState.locale ? t("Copied localeModels JSON.") : t("Copied translationModels JSON."),
          false
        );
      } catch (e) {
        modelsSetStatus(e instanceof Error ? e.message : String(e), true);
      }
    });
  }

  function openDashboardTab(tab) {
    const btn = document.querySelector(`.tabs button[data-tab="${tab}"]`);
    if (!btn) return;
    document.querySelectorAll(".tabs button").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`panel-${tab}`).classList.add("active");
    if (tab === "glossary-review") void grOpen();
  }

  async function refreshGlossaryReviewBadge() {
    const badge = document.getElementById("glossary-review-badge");
    if (!badge) return;
    try {
      const res = await fetch("/api/glossary-review");
      if (!res.ok) {
        badge.hidden = true;
        return;
      }
      const data = await res.json();
      const count = data.counts?.openSegments || 0;
      badge.textContent = String(count);
      badge.hidden = count === 0;
    } catch {
      badge.hidden = true;
    }
  }

  function grSelectedIds() {
    return [...document.querySelectorAll("#gr-list input[data-gr-id]:checked")].map((el) =>
      el.getAttribute("data-gr-id")
    );
  }

  let grLlmById = {};
  let grView = "open";
  let grHelpReturnFocus = null;
  let grFixDraft = null;
  let grFixReturnFocus = null;
  const grModelsState = {
    loading: false,
    loaded: false,
    defaultModel: "",
    rows: [],
    pending: null,
  };

  function grSetLoading(loading, message) {
    const panel = document.getElementById("panel-glossary-review");
    const body = document.getElementById("gr-body");
    const loadingEl = document.getElementById("gr-loading");
    if (loadingEl) loadingEl.textContent = loading ? message || "" : "";
    if (body) body.toggleAttribute("inert", loading);
    if (panel) panel.setAttribute("aria-busy", String(loading));
  }

  function grFormatCost(value) {
    return typeof value === "number" && Number.isFinite(value) ? "$" + value.toFixed(2) : "—";
  }

  function grFormatIndex(value) {
    return typeof value === "number" && Number.isFinite(value) ? value.toFixed(1) : "—";
  }

  function grModelLabel(row) {
    return (
      row.id + " (" + grFormatCost(row.blendedPerMTokens) + "/" + grFormatIndex(row.index) + ")"
    );
  }

  function grModelRows() {
    const rows = grModelsState.rows.slice();
    const ids = new Set(rows.map((row) => row.id));
    if (
      !grModelsState.loaded &&
      grModelsState.defaultModel &&
      !ids.has(grModelsState.defaultModel)
    ) {
      rows.unshift({
        id: grModelsState.defaultModel,
        blendedPerMTokens: null,
        index: null,
      });
    }
    return rows;
  }

  function grFillOneModelSelect(select, preferred) {
    if (!select) return;
    const previous = select.value;
    const rows = grModelRows();
    select.innerHTML = rows
      .map((row) => {
        return (
          '<option value="' +
          escapeHtml(row.id) +
          '">' +
          escapeHtml(grModelLabel(row)) +
          "</option>"
        );
      })
      .join("");
    const next =
      (previous && rows.some((row) => row.id === previous) && previous) ||
      (preferred && rows.some((row) => row.id === preferred) && preferred) ||
      grModelsState.defaultModel ||
      (rows[0] && rows[0].id) ||
      "";
    if (next) select.value = next;
  }

  function grFillModelSelect() {
    grFillOneModelSelect(document.getElementById("gr-model"));
    const toolbar = document.getElementById("gr-model")?.value || grModelsState.defaultModel;
    document.querySelectorAll("#gr-list select.gr-entry-model").forEach((select) => {
      grFillOneModelSelect(select, toolbar);
    });
  }

  function grCreateEntryModelSelect() {
    const select = document.createElement("select");
    select.className = "gr-entry-model";
    select.title = t("Model used when retranslating this segment.");
    select.setAttribute("aria-label", t("Retranslate model"));
    const toolbar = document.getElementById("gr-model")?.value || grModelsState.defaultModel;
    grFillOneModelSelect(select, toolbar);
    return select;
  }

  function grHeaderModel(model) {
    return model ? " · " + model : "";
  }

  function grSeedModelsFromReview(data) {
    if (typeof data.defaultModel === "string" && data.defaultModel) {
      grModelsState.defaultModel = data.defaultModel;
    } else if (
      !grModelsState.defaultModel &&
      Array.isArray(data.translationModels) &&
      typeof data.translationModels[0] === "string"
    ) {
      grModelsState.defaultModel = data.translationModels[0];
    }
    if (
      !grModelsState.loaded &&
      grModelsState.rows.length === 0 &&
      Array.isArray(data.translationModels)
    ) {
      grModelsState.rows = data.translationModels
        .filter((id) => typeof id === "string" && id.trim())
        .map((id) => ({ id, blendedPerMTokens: null, index: null }));
    }
    grFillModelSelect();
  }

  async function grEnsureModels() {
    if (grModelsState.loaded) return;
    if (grModelsState.pending) return grModelsState.pending;
    grModelsState.loading = true;
    grModelsState.pending = (async () => {
      try {
        const modelsRes = await fetch("/api/model-suggestions?priority=quality&list=cache");
        const modelsData = await modelsRes.json().catch(() => ({}));
        if (!modelsRes.ok || !Array.isArray(modelsData.models)) return;
        if (modelsData.servingCache === "missing") return;
        grModelsState.rows = modelsData.models;
        if (
          !grModelsState.defaultModel &&
          Array.isArray(modelsData.translationModels) &&
          typeof modelsData.translationModels[0] === "string"
        ) {
          grModelsState.defaultModel = modelsData.translationModels[0];
        }
        grModelsState.loaded = true;
        grFillModelSelect();
      } catch (err) {
        console.error(err);
      } finally {
        grModelsState.loading = false;
        grModelsState.pending = null;
      }
    })();
    return grModelsState.pending;
  }

  async function grOpen() {
    const modelsReady = grEnsureModels();
    grSetLoading(true, t("Loading glossary review…"));
    try {
      await loadGlossaryReview();
    } finally {
      grSetLoading(false);
    }
    void modelsReady;
  }

  function grFiltersActive() {
    const locale = document.getElementById("gr-filter-locale")?.value.trim() || "";
    const filePath = document.getElementById("gr-filter-path")?.value.trim() || "";
    const term = document.getElementById("gr-filter-term")?.value.trim() || "";
    return Boolean(locale || filePath || term);
  }

  function grEmptyMessage(view, filtered) {
    if (filtered) return t("No matching glossary-review items.");
    if (view === "acknowledged") return t("No acknowledged glossary-label warnings.");
    if (view === "corrections") return t("No saved glossary-review corrections.");
    if (view === "needs-review") return t("No glossary-review decisions need review.");
    return t("No open glossary-label issues.");
  }

  function grSetCount(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(typeof value === "number" ? value : 0);
  }

  function grSetView(view) {
    grView = view;
    document.querySelectorAll("#gr-view [data-gr-view]").forEach((btn) => {
      const active = btn.getAttribute("data-gr-view") === view;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function grUpdateLlmButtons() {
    const reviews = Object.values(grLlmById);
    const hasFalse = reviews.some((review) => review.verdict === "FALSE_POSITIVE");
    const hasFixes = reviews.some(
      (review) => review.verdict === "TRUE_POSITIVE" && review.suggestedText
    );
    const ackBtn = document.getElementById("gr-btn-ack-false");
    const fixBtn = document.getElementById("gr-btn-apply-fixes");
    const selectFalse = document.getElementById("gr-btn-select-false");
    if (ackBtn) ackBtn.hidden = grView !== "open" || !hasFalse;
    if (fixBtn) fixBtn.hidden = grView !== "open" || !hasFixes;
    if (selectFalse) selectFalse.hidden = grView !== "open" || !hasFalse;
  }

  function grUpdateChrome(counts, visibleCount) {
    grSetCount("gr-count-open", counts?.openIssues);
    grSetCount("gr-count-acknowledged", counts?.acknowledgedIssues);
    grSetCount("gr-count-corrections", counts?.corrections);
    grSetCount("gr-count-needs-review", counts?.needsReview);

    const modelRow = document.getElementById("gr-model-row");
    const bulk = document.getElementById("gr-bulk");
    const empty = document.getElementById("gr-empty");
    const checkBtn = document.getElementById("gr-btn-check");
    const ackSelected = document.getElementById("gr-btn-ack-selected");
    const undoSelected = document.getElementById("gr-btn-undo-selected");
    const openView = grView === "open";
    if (modelRow) modelRow.hidden = !openView;
    if (ackSelected) ackSelected.hidden = !openView;
    if (undoSelected) undoSelected.hidden = openView;
    if (checkBtn) checkBtn.disabled = visibleCount === 0;
    if (bulk) bulk.hidden = visibleCount === 0;
    if (empty) {
      empty.hidden = visibleCount > 0;
      empty.textContent = visibleCount > 0 ? "" : grEmptyMessage(grView, grFiltersActive());
    }
    grUpdateLlmButtons();
  }

  function grVerdictLabel(verdict) {
    if (verdict === "FALSE_POSITIVE") return t("False positive");
    if (verdict === "TRUE_POSITIVE") return t("True positive");
    return t("Unsure");
  }

  function grAuditKindLabel(kind) {
    if (kind === "changed-terms") return t("Glossary terms changed");
    if (kind === "unmatched-source") return t("Source changed or missing");
    if (kind === "unavailable-input") return t("Source or glossary unavailable");
    if (kind === "pending-output") return t("Correction not yet in the translated document");
    if (kind === "unused") return t("Unused decision");
    return kind;
  }

  function grRenderAuditResult(data) {
    const status = document.getElementById("gr-status");
    const result = document.getElementById("gr-audit-result");
    const findings = Array.isArray(data.findings) ? data.findings : [];
    const summary = data.complete
      ? findings.length === 0
        ? t("Audit completed. No issues found in saved decisions.")
        : findings.length === 1
          ? t("Audit completed. 1 finding.")
          : t("Audit completed. {{count}} findings.", { count: findings.length })
      : t("Audit is incomplete.");
    if (status) status.textContent = summary;
    if (!result) return;
    result.hidden = false;
    result.className =
      data.complete && findings.length === 0 ? "gr-audit-result ok" : "gr-audit-result warn";
    result.replaceChildren();
    const heading = document.createElement("div");
    heading.textContent = summary;
    result.appendChild(heading);
    if (findings.length === 0) return;
    const list = document.createElement("ul");
    for (const finding of findings) {
      const item = document.createElement("li");
      const parts = [grAuditKindLabel(finding.kind)];
      if (finding.relPath) parts.push(finding.relPath);
      if (finding.locale) parts.push(finding.locale);
      if (finding.detail) parts.push(finding.detail);
      item.textContent = parts.join(" · ");
      list.appendChild(item);
    }
    result.appendChild(list);
  }

  async function grPost(path, body) {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    return data;
  }

  async function loadGlossaryReview() {
    const status = document.getElementById("gr-status");
    const list = document.getElementById("gr-list");
    const view = grView;
    const locale = document.getElementById("gr-filter-locale").value.trim();
    const filePath = document.getElementById("gr-filter-path").value.trim();
    const term = document.getElementById("gr-filter-term").value.trim().toLowerCase();
    const params = new URLSearchParams();
    if (locale) params.set("locale", locale);
    if (filePath) params.set("path", filePath);
    if (view === "acknowledged" || view === "corrections" || view === "needs-review") {
      params.set("status", view);
    } else {
      params.set("status", "open");
    }
    try {
      const res = await fetch(`/api/glossary-review?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      const issues = (data.issues || []).filter((issue) => {
        if (view === "open" && issue.status !== "open") return false;
        if (view === "acknowledged" && issue.status !== "acknowledged") return false;
        if (term && !(issue.term || "").toLowerCase().includes(term)) return false;
        return view === "open" || view === "acknowledged";
      });
      const decisions = (data.decisions || []).filter((decision) => {
        if (term && !(decision.term || "").toLowerCase().includes(term)) return false;
        if (view === "corrections") return decision.kind === "fix";
        if (view === "needs-review") {
          return (
            decision.status === "needs-review" ||
            decision.status === "suspended" ||
            decision.status === "unmatched" ||
            decision.status === "pending-output"
          );
        }
        return false;
      });
      status.textContent = t("{{open}} open segments · {{review}} decisions need review", {
        open: data.counts.openSegments,
        review: data.counts.needsReview,
      });
      list.innerHTML = "";
      grSeedModelsFromReview(data);
      for (const issue of issues) {
        const review = grLlmById[issue.id];
        const card = document.createElement("div");
        card.className = "gr-card";
        card.innerHTML = `
          <label><input type="checkbox" data-gr-id="${escapeHtml(issue.id)}" data-gr-verdict="${escapeHtml(review?.verdict || "")}" /> <code>${escapeHtml(issue.id)}</code></label>
          <div class="gr-card-header">${escapeHtml(issue.locale)} · ${escapeHtml(issue.relPath)} · ${escapeHtml(issue.term)} → ${escapeHtml(issue.expectedTranslation)}${escapeHtml(grHeaderModel(issue.chosenModel))}</div>
          <div class="gr-compare">
            <div><strong>${escapeHtml(t("Source"))}</strong><pre>${escapeHtml(issue.sourceText)}</pre></div>
            <div><strong>${escapeHtml(t("Current translation"))}</strong><pre>${escapeHtml(issue.chosenText)}</pre></div>
          </div>
          <div class="gr-verdict-slot"></div>
          <div class="gr-actions"></div>
        `;
        if (review) {
          const slot = card.querySelector(".gr-verdict-slot");
          const box = document.createElement("div");
          box.className = "gr-verdict";
          box.innerHTML = `<strong>${escapeHtml(grVerdictLabel(review.verdict))}</strong> <span class="gr-verdict-reason">${escapeHtml(review.reason || "")}</span>`;
          if (review.suggestedText) {
            const suggested = document.createElement("pre");
            suggested.textContent = review.suggestedText;
            box.appendChild(suggested);
          }
          slot.appendChild(box);
        }
        const actions = card.querySelector(".gr-actions");
        if (issue.status === "open") {
          const ack = document.createElement("button");
          ack.type = "button";
          ack.textContent = t("Acknowledge");
          ack.addEventListener("click", async () => {
            await grPost("/api/glossary-review/ack", {
              id: issue.id,
              revision: data.storeRevision,
            });
            delete grLlmById[issue.id];
            await loadGlossaryReview();
            await refreshGlossaryReviewBadge();
          });
          const fix = document.createElement("button");
          fix.type = "button";
          fix.className = "gr-btn-secondary";
          fix.textContent = t("Edit a correction");
          fix.addEventListener("click", () => {
            grOpenFixModal(
              {
                id: issue.id,
                issueId: issue.id,
                revision: data.storeRevision,
                text: review?.suggestedText || issue.chosenText,
                sourceText: issue.sourceText,
                title: t("Edit a correction"),
              },
              fix
            );
          });
          actions.append(ack, fix);
          if (review?.suggestedText) {
            const accept = document.createElement("button");
            accept.type = "button";
            accept.textContent = t("Accept model suggestion");
            accept.addEventListener("click", async () => {
              try {
                await grPost("/api/glossary-review/fix", {
                  id: issue.id,
                  text: review.suggestedText,
                  revision: data.storeRevision,
                  ...(review.reason ? { note: `Model review: ${review.reason}` } : {}),
                });
                delete grLlmById[issue.id];
                await loadGlossaryReview();
                await refreshGlossaryReviewBadge();
              } catch (err) {
                const status = document.getElementById("gr-status");
                if (status) status.textContent = err instanceof Error ? err.message : String(err);
              }
            });
            actions.append(accept);
          }
          const modelSelect = grCreateEntryModelSelect();
          const retranslate = document.createElement("button");
          retranslate.type = "button";
          retranslate.className = "gr-btn-secondary";
          retranslate.textContent = t("Retranslate");
          retranslate.addEventListener("click", () => {
            void grRetranslateIssue(issue, modelSelect);
          });
          actions.append(
            grOpenDocsButton(issue.sourceHash, issue.locale),
            modelSelect,
            retranslate,
            grDeleteTranslationButton(issue.sourceHash, issue.locale)
          );
        }
        list.appendChild(card);
      }
      for (const decision of decisions) {
        const card = document.createElement("div");
        card.className = "gr-card";
        card.innerHTML = `
          <label><input type="checkbox" data-gr-id="${escapeHtml(decision.id)}" /> <code>${escapeHtml(decision.id)}</code></label>
          <div class="gr-card-header">${escapeHtml(decision.kind)} · ${escapeHtml(decision.status)} · ${escapeHtml(decision.locale)} · ${escapeHtml(decision.relPath)}${escapeHtml(grHeaderModel(decision.chosenModel))}</div>
          <div>${escapeHtml(decision.reason || "")}</div>
          <div class="gr-compare">
            <div><strong>${escapeHtml(t("Saved wording"))}</strong><pre>${escapeHtml(decision.approvedText || decision.currentText || "")}</pre></div>
            <div><strong>${escapeHtml(t("Source"))}</strong><pre>${escapeHtml(decision.sourceText)}</pre></div>
          </div>
          <div class="gr-actions"></div>
        `;
        const actions = card.querySelector(".gr-actions");
        const undo = document.createElement("button");
        undo.type = "button";
        undo.className = "gr-btn-danger";
        undo.textContent = t("Undo");
        undo.addEventListener("click", async () => {
          if (!confirm(t("Undo this glossary-review decision?"))) return;
          await grPost("/api/glossary-review/undo", {
            id: decision.id,
            revision: data.storeRevision,
          });
          await loadGlossaryReview();
          await refreshGlossaryReviewBadge();
        });
        actions.append(undo);
        if (decision.kind === "fix") {
          const edit = document.createElement("button");
          edit.type = "button";
          edit.className = "gr-btn-secondary";
          edit.textContent = t("Edit correction");
          edit.addEventListener("click", () => {
            grOpenFixModal(
              {
                id: decision.id,
                revision: data.storeRevision,
                text: decision.approvedText || "",
                sourceText: decision.sourceText,
                title: t("Edit correction"),
              },
              edit
            );
          });
          actions.append(edit);
        }
        actions.append(grOpenDocsButton(decision.sourceHash, decision.locale));
        if (decision.status === "unmatched") {
          const attach = document.createElement("button");
          attach.type = "button";
          attach.className = "gr-btn-secondary";
          attach.textContent = t("Attach to current source");
          attach.addEventListener("click", async () => {
            const nextPath = prompt(t("Current document path"), decision.relPath);
            const nextHash = prompt(t("Current source hash"), decision.sourceHash);
            if (!nextPath || !nextHash) return;
            if (!confirm(t("Attach this decision to the reviewed source segment?"))) return;
            await grPost("/api/glossary-review/attach", {
              id: decision.id,
              path: nextPath,
              sourceHash: nextHash,
              locale: decision.locale,
              revision: data.storeRevision,
            });
            await loadGlossaryReview();
          });
          actions.append(attach);
        }
        actions.append(grDeleteTranslationButton(decision.sourceHash, decision.locale));
        list.appendChild(card);
      }
      grUpdateChrome(data.counts, issues.length + decisions.length);
      await refreshGlossaryReviewBadge();
    } catch (err) {
      status.textContent = err instanceof Error ? err.message : String(err);
    }
  }

  async function grOpenDocumentation(sourceHash, locale) {
    const filename = document.getElementById("seg-filter-filename");
    const filepathSelect = document.getElementById("seg-filter-filepath-select");
    const localeSelect = document.getElementById("seg-filter-locale");
    const modelSelect = document.getElementById("seg-filter-model");
    const hashInput = document.getElementById("seg-filter-source-hash");
    const sourceText = document.getElementById("seg-filter-source-text");
    const translatedText = document.getElementById("seg-filter-translated-text");
    const lastHit = document.getElementById("seg-filter-last-hit");
    if (filename) filename.value = "";
    if (filepathSelect) filepathSelect.value = "";
    if (modelSelect) modelSelect.value = "";
    if (sourceText) sourceText.value = "";
    if (translatedText) translatedText.value = "";
    if (lastHit) lastHit.value = "";
    if (localeSelect && localeSelect.options.length <= 1) {
      await segLoadLocales();
    }
    if (localeSelect && locale) {
      if (!Array.from(localeSelect.options).some((option) => option.value === locale)) {
        const option = document.createElement("option");
        option.value = locale;
        option.textContent = locale;
        localeSelect.appendChild(option);
      }
      localeSelect.value = locale;
    }
    if (hashInput) hashInput.value = sourceHash || "";
    openDashboardTab("segments");
    segApplyFilters();
  }

  function grOpenDocsButton(sourceHash, locale) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "gr-btn-secondary";
    button.textContent = t("Open in Documentation");
    button.title = t("Open the Documentation tab filtered to this source hash and locale.");
    button.addEventListener("click", () => {
      void grOpenDocumentation(sourceHash, locale);
    });
    return button;
  }

  function grDeleteTranslationButton(sourceHash, locale) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "gr-btn-danger gr-btn-delete";
    button.textContent = t("Delete translation");
    button.title = t(
      "Delete the cached translation so the next translate-docs or sync can ask the model again."
    );
    button.addEventListener("click", () => {
      void grDeleteCachedTranslation(sourceHash, locale);
    });
    return button;
  }

  async function grDeleteCachedTranslation(sourceHash, locale) {
    if (!sourceHash || !locale) return;
    if (
      !confirm(
        t(
          "Delete this cached translation? The next translate-docs or sync can ask the model again. The current document file stays until that run."
        )
      )
    ) {
      return;
    }
    try {
      const res = await fetch(
        `/api/translations/${encodeURIComponent(sourceHash)}/${encodeURIComponent(locale)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error(await res.text());
      await loadGlossaryReview();
      await refreshGlossaryReviewBadge();
      const status = document.getElementById("gr-status");
      if (status) {
        status.textContent = t(
          "Cached translation deleted. Run translate-docs or sync to ask the model again."
        );
      }
    } catch (err) {
      alert(
        t("Error deleting: {{message}}", {
          message: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }

  function grCloseFixModal() {
    document.getElementById("gr-fix-overlay")?.classList.add("hidden");
    grFixDraft = null;
    const error = document.getElementById("gr-fix-error");
    if (error) error.textContent = "";
    if (grFixReturnFocus && typeof grFixReturnFocus.focus === "function") {
      grFixReturnFocus.focus();
    }
    grFixReturnFocus = null;
  }

  function grOpenFixModal(draft, trigger) {
    grFixDraft = draft;
    grFixReturnFocus = trigger || null;
    const title = document.getElementById("gr-fix-title");
    const source = document.getElementById("gr-fix-source");
    const textarea = document.getElementById("gr-fix-textarea");
    const error = document.getElementById("gr-fix-error");
    if (title) title.textContent = draft.title;
    if (source) source.value = draft.sourceText || "";
    if (textarea) textarea.value = draft.text || "";
    if (error) error.textContent = "";
    document.getElementById("gr-fix-overlay")?.classList.remove("hidden");
    textarea?.focus();
  }

  async function grRetranslateIssue(issue, modelSelect) {
    const model = modelSelect?.value.trim() || "";
    if (!model) {
      const status = document.getElementById("gr-status");
      if (status) status.textContent = t("Select a model to retranslate this segment.");
      return;
    }
    if (
      !confirm(
        t("Retranslate this segment with {{model}}? This can incur cost.", {
          model,
        })
      )
    ) {
      return;
    }
    const status = document.getElementById("gr-status");
    try {
      grSetLoading(true, t("Calling the model, please wait for the response…"));
      if (status) {
        status.textContent = t("Retranslating this segment with {{model}}…", { model });
      }
      const result = await grPost("/api/glossary-review/retranslate", {
        id: issue.id,
        model,
      });
      delete grLlmById[issue.id];
      await loadGlossaryReview();
      await refreshGlossaryReviewBadge();
      if (status) {
        status.textContent = result.glossaryWarning
          ? t(
              "Retranslated with {{model}}. The locked-label warning is still open. Run translate-docs or sync to refresh the document.",
              { model: result.model || model }
            )
          : t("Retranslated with {{model}}. Run translate-docs or sync to refresh the document.", {
              model: result.model || model,
            });
      }
    } catch (err) {
      if (status) status.textContent = err instanceof Error ? err.message : String(err);
    } finally {
      grSetLoading(false);
    }
  }

  async function grSaveFixModal() {
    if (!grFixDraft) return;
    const textarea = document.getElementById("gr-fix-textarea");
    const error = document.getElementById("gr-fix-error");
    const saveBtn = document.getElementById("gr-btn-fix-save");
    const text = textarea ? textarea.value.trim() : "";
    if (!text) {
      if (error) error.textContent = t("Enter the approved translation.");
      textarea?.focus();
      return;
    }
    try {
      if (saveBtn) saveBtn.disabled = true;
      await grPost("/api/glossary-review/fix", {
        id: grFixDraft.id,
        text,
        revision: grFixDraft.revision,
      });
      if (grFixDraft.issueId) delete grLlmById[grFixDraft.issueId];
      grCloseFixModal();
      await loadGlossaryReview();
    } catch (err) {
      if (error) error.textContent = err instanceof Error ? err.message : String(err);
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  }

  function grCloseHelp() {
    document.getElementById("gr-help-overlay")?.classList.add("hidden");
    if (grHelpReturnFocus && typeof grHelpReturnFocus.focus === "function") {
      grHelpReturnFocus.focus();
    }
    grHelpReturnFocus = null;
  }

  function grInit() {
    document.getElementById("gr-btn-apply")?.addEventListener("click", () => loadGlossaryReview());
    document.getElementById("gr-btn-clear")?.addEventListener("click", () => {
      const locale = document.getElementById("gr-filter-locale");
      const filePath = document.getElementById("gr-filter-path");
      const term = document.getElementById("gr-filter-term");
      if (locale) locale.value = "";
      if (filePath) filePath.value = "";
      if (term) term.value = "";
      void loadGlossaryReview();
    });
    ["gr-filter-locale", "gr-filter-path", "gr-filter-term"].forEach((id) => {
      document.getElementById(id)?.addEventListener("keydown", (event) => {
        if (event.key === "Enter") void loadGlossaryReview();
      });
    });
    document.getElementById("gr-view")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-gr-view]");
      if (!button) return;
      const view = button.getAttribute("data-gr-view");
      if (!view || view === grView) return;
      grSetView(view);
      void loadGlossaryReview();
    });
    document.getElementById("gr-btn-help")?.addEventListener("click", () => {
      grHelpReturnFocus = document.getElementById("gr-btn-help");
      document.getElementById("gr-help-overlay")?.classList.remove("hidden");
      document.getElementById("gr-btn-help-close")?.focus();
    });
    document.getElementById("gr-btn-help-close")?.addEventListener("click", () => {
      grCloseHelp();
    });
    document.getElementById("gr-help-overlay")?.addEventListener("click", (e) => {
      if (e.target === document.getElementById("gr-help-overlay")) {
        grCloseHelp();
      }
    });
    document.getElementById("gr-btn-fix-cancel")?.addEventListener("click", () => {
      grCloseFixModal();
    });
    document.getElementById("gr-btn-fix-save")?.addEventListener("click", () => {
      void grSaveFixModal();
    });
    document.getElementById("gr-fix-overlay")?.addEventListener("click", (e) => {
      if (e.target === document.getElementById("gr-fix-overlay")) {
        grCloseFixModal();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      const fixOverlay = document.getElementById("gr-fix-overlay");
      if (fixOverlay && !fixOverlay.classList.contains("hidden")) {
        event.preventDefault();
        grCloseFixModal();
        return;
      }
      const overlay = document.getElementById("gr-help-overlay");
      if (overlay && !overlay.classList.contains("hidden")) {
        event.preventDefault();
        grCloseHelp();
      }
    });
    document.getElementById("gr-btn-select-all")?.addEventListener("click", () => {
      document.querySelectorAll("#gr-list input[data-gr-id]").forEach((el) => {
        el.checked = true;
      });
    });
    document.getElementById("gr-btn-select-false")?.addEventListener("click", () => {
      document.querySelectorAll("#gr-list input[data-gr-id]").forEach((el) => {
        const id = el.getAttribute("data-gr-id");
        el.checked = Boolean(id && grLlmById[id] && grLlmById[id].verdict === "FALSE_POSITIVE");
      });
    });
    document.getElementById("gr-btn-check")?.addEventListener("click", async () => {
      const status = document.getElementById("gr-status");
      const button = document.getElementById("gr-btn-check");
      const model = document.getElementById("gr-model")?.value.trim() || "";
      if (
        !confirm(
          t("Ask {{model}} to review the open glossary-label warnings? This can incur cost.", {
            model: model || t("the configured model"),
          })
        )
      ) {
        return;
      }
      try {
        if (button) button.disabled = true;
        grSetLoading(true, t("Calling the model, please wait for the response…"));
        status.textContent = t("Asking a model to review the open glossary-label warnings…");
        const locale = document.getElementById("gr-filter-locale").value.trim();
        const filePath = document.getElementById("gr-filter-path").value.trim();
        const data = await grPost("/api/glossary-review/check", {
          ...(locale ? { locale } : {}),
          ...(filePath ? { path: filePath } : {}),
          ...(model ? { model } : {}),
        });
        grLlmById = {};
        for (const review of data.reviews || []) {
          grLlmById[review.id] = review;
        }
        const counts = {
          falsePositive: (data.reviews || []).filter(
            (review) => review.verdict === "FALSE_POSITIVE"
          ).length,
          truePositive: (data.reviews || []).filter((review) => review.verdict === "TRUE_POSITIVE")
            .length,
          unsure: (data.reviews || []).filter((review) => review.verdict === "UNSURE").length,
        };
        await loadGlossaryReview();
        const summary = t(
          "Model review: {{falsePositive}} false positives, {{truePositive}} true positives, {{unsure}} unsure. No decisions were saved.",
          counts
        );
        status.textContent = summary;
        const modelSummary = document.getElementById("gr-model-summary");
        if (modelSummary) {
          modelSummary.hidden = false;
          modelSummary.textContent = summary;
        }
      } catch (err) {
        status.textContent = err instanceof Error ? err.message : String(err);
      } finally {
        if (button) {
          button.disabled = document.querySelectorAll("#gr-list .gr-card").length === 0;
        }
        grSetLoading(false);
      }
    });
    document.getElementById("gr-btn-ack-false")?.addEventListener("click", async () => {
      const ids = Object.values(grLlmById)
        .filter((review) => review.verdict === "FALSE_POSITIVE")
        .map((review) => review.id);
      if (ids.length === 0) return;
      if (
        !confirm(
          t("Acknowledge {{count}} warnings the model marked as false positives?", {
            count: ids.length,
          })
        )
      ) {
        return;
      }
      await grPost("/api/glossary-review/ack", { ids });
      for (const id of ids) delete grLlmById[id];
      await loadGlossaryReview();
    });
    document.getElementById("gr-btn-apply-fixes")?.addEventListener("click", async () => {
      const reviews = Object.values(grLlmById).filter(
        (review) => review.verdict === "TRUE_POSITIVE" && review.suggestedText
      );
      if (reviews.length === 0) return;
      if (
        !confirm(
          t("Save {{count}} suggested corrections after validation?", { count: reviews.length })
        )
      ) {
        return;
      }
      const status = document.getElementById("gr-status");
      const errors = [];
      for (const review of reviews) {
        try {
          await grPost("/api/glossary-review/fix", {
            id: review.id,
            text: review.suggestedText,
            note: review.reason ? `Model review: ${review.reason}` : undefined,
          });
          delete grLlmById[review.id];
        } catch (err) {
          errors.push(err instanceof Error ? err.message : String(err));
        }
      }
      await loadGlossaryReview();
      if (errors.length > 0) {
        status.textContent = errors.join(" ");
      }
    });
    document.getElementById("gr-btn-audit")?.addEventListener("click", async () => {
      const status = document.getElementById("gr-status");
      const result = document.getElementById("gr-audit-result");
      const button = document.getElementById("gr-btn-audit");
      const scanning = t("Scanning current sources…");
      if (button) button.disabled = true;
      if (status) status.textContent = scanning;
      if (result) {
        result.hidden = false;
        result.className = "gr-audit-result";
        result.textContent = scanning;
      }
      try {
        const res = await fetch("/api/glossary-review/audit");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || res.statusText);
        grRenderAuditResult(data);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (status) status.textContent = message;
        if (result) {
          result.hidden = false;
          result.className = "gr-audit-result warn";
          result.textContent = message;
        }
      } finally {
        if (button) button.disabled = false;
      }
    });
    document.getElementById("gr-btn-prune")?.addEventListener("click", async () => {
      const status = document.getElementById("gr-status");
      try {
        const preview = await grPost("/api/glossary-review/prune", {});
        if (!preview.complete) {
          status.textContent = preview.reason || t("Incomplete audit cannot prune decisions");
          return;
        }
        if (!preview.ids || preview.ids.length === 0) {
          status.textContent = t("No unused glossary-review decisions.");
          return;
        }
        if (
          !confirm(
            t("Delete {{count}} unused glossary-review decisions?", { count: preview.ids.length })
          )
        ) {
          return;
        }
        await grPost("/api/glossary-review/prune", { confirm: true });
        await loadGlossaryReview();
      } catch (err) {
        status.textContent = err instanceof Error ? err.message : String(err);
      }
    });
    document.getElementById("gr-btn-ack-selected")?.addEventListener("click", async () => {
      const ids = grSelectedIds();
      if (ids.length === 0) return;
      if (!confirm(t("Acknowledge {{count}} selected issues?", { count: ids.length }))) return;
      await grPost("/api/glossary-review/ack", { ids });
      await loadGlossaryReview();
    });
    document.getElementById("gr-btn-undo-selected")?.addEventListener("click", async () => {
      const ids = grSelectedIds();
      if (ids.length === 0) return;
      if (!confirm(t("Undo {{count}} selected decisions?", { count: ids.length }))) return;
      await grPost("/api/glossary-review/undo", { ids });
      await loadGlossaryReview();
    });
    document.querySelectorAll("[data-open-tab]").forEach((btn) => {
      btn.addEventListener("click", () => openDashboardTab(btn.getAttribute("data-open-tab")));
    });
  }

  // ---------- Tabs ----------
  document.querySelectorAll(".tabs button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.getAttribute("data-tab");
      if (!tab) return;
      document.querySelectorAll(".tabs button").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`panel-${tab}`).classList.add("active");
      if (tab === "ui") loadUiStrings();
      if (tab === "failures") {
        failLoadFilterOptions();
        failLoadRowsAndSummary();
      }
      if (tab === "md-issues") {
        mdissLoadFilterOptions();
        mdissLoadRowsAndSummary();
      }
      if (tab === "ui-plurals") loadUiPlurals();
      if (tab === "glossary") loadGlossary();
      if (tab === "glossary-review") void grOpen();
      if (tab === "stats") loadStats();
      if (tab === "usage") loadUsage();
      if (tab === "models" && !modelsState.loading) void modelsLoad();
    });
  });

  segInit();
  failInit();
  mdissInit();
  uiInitListeners();
  upInitListeners();
  glInitListeners();
  grInit();
  usageInit();
  modelsInit();
  loadUiI18n();
  loadProjectPath();
  loadVersionInfo();
  refreshGlossaryReviewBadge();
})();
