/* آوا مارکت — live search: suggestions, instant filtering, filters, keyboard nav.
   Works on the Django list page (cards + #ava-search-index JSON). */
(function () {
  "use strict";
  var input = document.getElementById("ava-search-input");
  if (!input) return;
  var box = document.getElementById("ava-suggest");
  var grid = document.getElementById("product-grid");
  var emptyEl = document.getElementById("search-empty");
  var resultLine = document.getElementById("result-line");
  var featuredSec = document.getElementById("featured-section");
  var catSelect = document.getElementById("filter-category");
  var sortSelect = document.getElementById("filter-sort");
  var minInput = document.getElementById("filter-min");
  var maxInput = document.getElementById("filter-max");
  var offToggle = document.getElementById("filter-off");
  var clearBtn = document.getElementById("search-clear");
  var chipsWrap = document.getElementById("search-chips");
  var RECENT_KEY = "ava-recent-searches";
  var POPULAR = ["هدفون", "عسل", "زعفران", "کیف چرم", "قهوه", "قوری"];

  var index = [];
  try {
    index = JSON.parse(document.getElementById("ava-search-index").textContent) || [];
  } catch (e) { index = []; }
  var cards = grid ? Array.prototype.slice.call(grid.querySelectorAll(".card")) : [];

  /* --- Persian/Arabic + digit normalization --- */
  function normalize(s) {
    s = String(s == null ? "" : s);
    var fa = "۰۱۲۳۴۵۶۷۸۹", ar = "٠١٢٣٤٥٦٧٨٩";
    s = s.replace(/[۰-۹]/g, function (d) { return fa.indexOf(d); })
         .replace(/[٠-٩]/g, function (d) { return ar.indexOf(d); });
    return s.toLowerCase()
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/ة/g, "ه")
      .replace(/[ؤ]/g, "و").replace(/[إأآ]/g, "ا")
      .replace(/[ً-ٰٟ]/g, "")          /* diacritics */
      .replace(/[‌\s]+/g, " ")     /* ZWNJ / spaces */
      .replace(/[٬,]/g, "")
      .trim();
  }
  function faNum(n) { return Number(n).toLocaleString("fa-IR"); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function matches(hay, q) {
    if (!q) return true;
    return q.split(" ").every(function (w) { return !w || hay.indexOf(w) > -1; });
  }
  cards.forEach(function (c) {
    c.setAttribute("data-hay", normalize(c.getAttribute("data-hay") || ""));
  });
  index.forEach(function (p) {
    p._hay = normalize(p.name + " " + p.category_label + " " + (p.description || ""));
  });

  /* --- recent searches --- */
  function getRecent() {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); } catch (e) { return []; }
  }
  function saveRecent(q) {
    q = (q || "").trim();
    if (q.length < 2) return;
    var list = getRecent().filter(function (x) { return x !== q; });
    list.unshift(q);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 6))); } catch (e) {}
    renderChips();
  }
  function renderChips() {
    if (!chipsWrap) return;
    var recent = getRecent();
    var html = "";
    if (recent.length) {
      html += '<span class="chips-label">جست‌وجوهای اخیر:</span>' + recent.map(function (q) {
        return '<button type="button" class="chip recent" data-chip="' + esc(q) + '">' + esc(q) + "</button>";
      }).join("");
    }
    html += '<span class="chips-label">پرجست‌وجو:</span>' + POPULAR.map(function (q) {
      return '<button type="button" class="chip" data-chip="' + esc(q) + '">' + esc(q) + "</button>";
    }).join("");
    chipsWrap.innerHTML = html;
  }

  /* --- suggestions dropdown --- */
  var activeIdx = -1, currentItems = [];
  function highlight(name, q) {
    var nName = normalize(name), out = esc(name);
    q.split(" ").forEach(function (w) {
      if (!w) return;
      var i = nName.indexOf(w);
      if (i > -1) out = esc(name.slice(0, i)) + "<mark>" + esc(name.slice(i, i + w.length)) +
        "</mark>" + esc(name.slice(i + w.length));
    });
    return out;
  }
  function closeSuggest() {
    box.hidden = true; activeIdx = -1;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  function openSuggest() {
    var q = normalize(input.value);
    var pool = q
      ? index.filter(function (p) { return matches(p._hay, q); })
             .sort(function (a, b) {
               return normalize(a.name).indexOf(q) - normalize(b.name).indexOf(q) ||
                      b.rating - a.rating;
             }).slice(0, 7)
      : index.slice().sort(function (a, b) { return b.rating - a.rating; }).slice(0, 5);
    currentItems = pool;
    activeIdx = -1;
    if (!pool.length) {
      box.innerHTML = '<div class="suggest-empty">🔎 برای «' + esc(input.value.trim()) +
        '» پیشنهادی نداریم؛ املای دیگری را امتحان کنید یا یکی از جست‌وجوهای پرطرفدار را بزنید.</div>';
    } else {
      box.innerHTML = '<div class="suggest-head">' +
        (q ? "پیشنهادهای مرتبط" : "محبوب‌ترین‌ها") + "</div>" +
        pool.map(function (p, i) {
          return '<button type="button" class="suggest-item" role="option" id="ava-sug-' + i +
            '" data-url="' + esc(p.url) + '" data-name="' + esc(p.name) + '">' +
            (p.image ? '<img class="thumb thumb-photo" src="' + esc(p.image) + '" alt="" aria-hidden="true" loading="lazy">'
              : '<span class="thumb" aria-hidden="true">' + esc(p.icon || "🛍️") + "</span>") +
            '<span><span class="s-name">' + highlight(p.name, q) + "</span>" +
            '<span class="s-meta" style="display:block">' + esc(p.category_label) +
            " · ★ " + faNum(p.rating) + (p.discount ? " · " + faNum(p.discount) + "٪ تخفیف" : "") +
            (p.in_stock ? "" : " · ناموجود") + "</span></span>" +
            '<span class="s-price">' + faNum(p.price) + " تومان</span></button>";
        }).join("");
    }
    box.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }
  function setActive(i) {
    var items = box.querySelectorAll(".suggest-item");
    if (!items.length) return;
    activeIdx = (i + items.length) % items.length;
    items.forEach(function (el, j) { el.classList.toggle("active", j === activeIdx); });
    input.setAttribute("aria-activedescendant", "ava-sug-" + activeIdx);
    items[activeIdx].scrollIntoView({ block: "nearest" });
  }
  function pick(item) {
    if (!item) return;
    saveRecent(input.value.trim() || item.getAttribute("data-name"));
    window.location.href = item.getAttribute("data-url");
  }
  box.addEventListener("mousedown", function (e) {
    var item = e.target.closest(".suggest-item");
    if (item) { e.preventDefault(); pick(item); }
  });

  /* --- instant filtering of the rendered grid --- */
  function numVal(el) {
    if (!el || !el.value) return null;
    var v = parseInt(normalize(el.value).replace(/[^0-9]/g, ""), 10);
    return isNaN(v) ? null : v;
  }
  function applyFilters() {
    var q = normalize(input.value);
    var cat = catSelect ? catSelect.value : "";
    var min = numVal(minInput), max = numVal(maxInput);
    var onlyOff = offToggle && offToggle.checked;
    var sort = sortSelect ? sortSelect.value : "newest";
    var visible = [];
    cards.forEach(function (card) {
      var ok = matches(card.getAttribute("data-hay") || "", q) &&
        (!cat || card.getAttribute("data-category") === cat) &&
        (min === null || +card.getAttribute("data-price") >= min) &&
        (max === null || +card.getAttribute("data-price") <= max) &&
        (!onlyOff || +card.getAttribute("data-discount") > 0);
      card.hidden = !ok;
      if (ok) visible.push(card);
    });
    var by = {
      "price-asc": function (a, b) { return a.dataset.price - b.dataset.price; },
      "price-desc": function (a, b) { return b.dataset.price - a.dataset.price; },
      "rating": function (a, b) { return b.dataset.rating - a.dataset.rating; },
      "discount": function (a, b) { return b.dataset.discount - a.dataset.discount; },
      "name": function (a, b) { return a.dataset.name.localeCompare(b.dataset.name, "fa"); },
      "newest": function (a, b) { return b.dataset.id - a.dataset.id; }
    };
    if (grid && by[sort]) visible.sort(by[sort]).forEach(function (c) { grid.appendChild(c); });
    if (featuredSec) featuredSec.hidden = !!(q || cat || min !== null || max !== null || onlyOff);
    if (emptyEl) emptyEl.hidden = visible.length > 0;
    if (resultLine) {
      resultLine.innerHTML = visible.length
        ? "<b>" + faNum(visible.length) + " محصول</b> پیدا شد" +
          (input.value.trim() ? " برای «" + esc(input.value.trim()) + "»" : "")
        : "محصولی با این مشخصات پیدا نشد.";
    }
    document.querySelectorAll(".cat-tile").forEach(function (t) {
      var on = t.getAttribute("data-cat") === cat && cat !== "";
      t.classList.toggle("active", on);
      t.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (clearBtn) clearBtn.hidden = !input.value;
  }
  function resetAll() {
    input.value = "";
    if (catSelect) catSelect.value = "";
    if (minInput) minInput.value = "";
    if (maxInput) maxInput.value = "";
    if (offToggle) offToggle.checked = false;
    if (sortSelect) sortSelect.value = "newest";
    applyFilters(); closeSuggest(); input.focus();
  }

  /* --- events --- */
  var debounce;
  input.addEventListener("input", function () {
    clearTimeout(debounce);
    debounce = setTimeout(function () { applyFilters(); openSuggest(); }, 90);
  });
  input.addEventListener("focus", openSuggest);
  input.addEventListener("blur", function () { setTimeout(closeSuggest, 140); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (box.hidden) openSuggest(); setActive(activeIdx + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(activeIdx - 1); }
    else if (e.key === "Enter") {
      var items = box.querySelectorAll(".suggest-item");
      if (!box.hidden && activeIdx > -1 && items[activeIdx]) { e.preventDefault(); pick(items[activeIdx]); }
      else { saveRecent(input.value); closeSuggest(); }
    } else if (e.key === "Escape") {
      if (!box.hidden) closeSuggest(); else if (input.value) { input.value = ""; applyFilters(); }
    }
  });
  if (clearBtn) clearBtn.addEventListener("click", function () {
    input.value = ""; applyFilters(); openSuggest(); input.focus();
  });
  [catSelect, sortSelect].forEach(function (el) {
    if (el) el.addEventListener("change", applyFilters);
  });
  [minInput, maxInput].forEach(function (el) {
    if (el) el.addEventListener("input", function () {
      clearTimeout(debounce); debounce = setTimeout(applyFilters, 160);
    });
  });
  if (offToggle) offToggle.addEventListener("change", applyFilters);
  document.querySelectorAll(".cat-tile").forEach(function (tile) {
    tile.addEventListener("click", function () {
      var cat = tile.getAttribute("data-cat");
      if (catSelect) catSelect.value = (catSelect.value === cat) ? "" : cat;
      applyFilters();
      var target = document.getElementById("products-section");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
  if (chipsWrap) chipsWrap.addEventListener("click", function (e) {
    var chip = e.target.closest("[data-chip]");
    if (!chip) return;
    input.value = chip.getAttribute("data-chip");
    saveRecent(input.value);
    applyFilters(); closeSuggest();
    var target = document.getElementById("products-section");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  var resetBtn = document.getElementById("reset-filters");
  if (resetBtn) resetBtn.addEventListener("click", resetAll);
  var form = document.getElementById("search-form");
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault(); saveRecent(input.value); applyFilters(); closeSuggest();
  });

  renderChips();
  applyFilters();
})();
