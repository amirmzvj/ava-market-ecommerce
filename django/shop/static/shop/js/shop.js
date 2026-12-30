// Progressive enhancement: auto-submit the toolbar when sort/category changes.
document.querySelectorAll("[data-autosubmit]").forEach(function (el) {
  el.addEventListener("change", function () { el.form.submit(); });
});
/* Category/sort are handled instantly by search.js when present. */


/* ===== v2 polish: scroll progress, back-to-top, reveal-on-scroll, toast ===== */
(function () {
  "use strict";
  var reduced = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Toast: reuse the static demo's #toast when present, else create one. */
  var toastEl = document.getElementById("toast"), toastTimer = null;
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.className = "ava-toast";
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    document.body.appendChild(toastEl);
  }
  window.avaToast = function (msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2800);
  };

  /* Scroll progress + header shadow + back-to-top (rAF-throttled). */
  var bar = document.getElementById("ava-progress");
  var toTop = document.getElementById("ava-to-top");
  var header = document.querySelector(".site-header") || document.querySelector("header");
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.scrollY || document.documentElement.scrollTop;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar) bar.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + "%";
      if (toTop) toTop.classList.toggle("show", y > 600);
      if (header) header.classList.toggle("scrolled", y > 8);
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();
  if (toTop) toTop.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  });

  /* Reveal-on-scroll (progressive: content is only hidden once JS runs,
     and never when the user prefers reduced motion). */
  var SELECTOR = ".card, .perk, .cat-tile, .testi, .promo, .section-title, .sec-head, .detail, .summary, .form-card, .success-card";
  if (!reduced && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -4% 0px" });
    var watch = function (scope) {
      scope.querySelectorAll(SELECTOR).forEach(function (el) {
        if (!el.classList.contains("reveal")) {
          el.classList.add("reveal");
          io.observe(el);
        }
      });
    };
    watch(document);
    /* Cards re-render in the static demo (search/filter/wishlist). */
    if ("MutationObserver" in window) {
      var pending = false;
      new MutationObserver(function () {
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () { pending = false; watch(document); });
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  /* Click-to-copy for any [data-copy-text] (e.g. coupon code in footer). */
  document.querySelectorAll("[data-copy-text]").forEach(function (el) {
    el.style.cursor = "pointer";
    el.title = "برای کپی کلیک کنید";
    el.addEventListener("click", function () {
      var text = el.getAttribute("data-copy-text");
      var done = function () { window.avaToast("کد " + text + " کپی شد ✓"); };
      if (navigator.clipboard && navigator.clipboard.writeText)
        navigator.clipboard.writeText(text).then(done, done);
      else done();
    });
  });
})();

/* ===== v3: dark-mode toggle (persisted) ===== */
(function () {
  "use strict";
  var btn = document.getElementById("theme-toggle");
  function sync() {
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    if (btn) { btn.textContent = dark ? "☀️" : "🌙";
      btn.setAttribute("aria-label", dark ? "حالت روشن" : "حالت تاریک");
      btn.setAttribute("aria-pressed", dark ? "true" : "false"); }
  }
  sync();
  if (btn) btn.addEventListener("click", function () {
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    if (dark) document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", "dark");
    try { localStorage.setItem("ava-theme", dark ? "light" : "dark"); } catch (e) {}
    sync();
  });
})();
