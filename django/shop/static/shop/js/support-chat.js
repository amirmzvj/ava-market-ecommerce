/* Ava Market — rule-based Persian support chat v4 (offline, no LLM, no
   external API; the header/note say so honestly). Persian NLP: Arabic/Persian
   normalization, ZWNJ, synonyms, Tehrani + Tabrizi colloquial slang,
   mixed-English terms, strong typo tolerance (Damerau transpositions,
   phonetic folding ث/س ذ/ز/ض/ظ ت/ط ح/ه ق/غ, fuzzy products), number words;
   long multi-question messages answered part by part (unanswered parts are
   named, not dropped); remembered preferences (budget + category, kept in
   localStorage); REAL in-chat actions — add to cart, apply a validated
   discount code (DEMO10/AVA15/TABRIZ20), order tracking by mobile number
   (Django: real Order lookup + seeded demo orders; static: demo orders +
   orders placed in the demo, via window.avaShop); stage-aware quick-reply
   chips, dark mode synced with the site theme, smoother animations;
   question/unanswered logging (Django server-side + report view; static
   localStorage + in-chat report) and a human-handoff summary that can be
   registered server-side. Shared verbatim with the static index.html demo;
   per-version values come from data-* attributes on #ava-support. */
(function () {
  "use strict";
  var root = document.getElementById("ava-support");
  if (!root) return;
  var fab = root.querySelector(".ava-support-fab");
  var panel = root.querySelector(".ava-support-panel");
  var msgs = root.querySelector(".ava-support-msgs");
  var chipsBox = root.querySelector(".ava-support-chips");
  var form = root.querySelector(".ava-support-form");
  var input = root.querySelector(".ava-support-input");
  var sendBtn = root.querySelector(".ava-support-send");
  var closeBtn = root.querySelector(".ava-support-close");
  var reduced = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var cfg = {
    home: root.getAttribute("data-home-url") || "#home",
    cart: root.getAttribute("data-cart-url") || "#home",
    offers: root.getAttribute("data-offers-url") || "#special-offers",
    wishlist: root.getAttribute("data-wishlist-url") || "#wishlist",
    shippingFee: parseInt(root.getAttribute("data-shipping-fee") || "85000", 10),
    freeThreshold: parseInt(root.getAttribute("data-free-threshold") || "2000000", 10),
    feedbackUrl: root.getAttribute("data-feedback-url") || "",
    actionUrl: root.getAttribute("data-action-url") || "",
    reportUrl: root.getAttribute("data-report-url") || ""
  };
  function faNum(n) { return Number(n).toLocaleString("fa-IR"); }
  function money(n) { return faNum(n) + " تومان"; }

  /* ---------- Normalization: Arabic/Persian chars, digits, ZWNJ ---------- */
  function normalize(s) {
    s = String(s || "");
    var digits = "۰۱۲۳۴۵۶۷۸۹", arabicDigits = "٠١٢٣٤٥٦٧٨٩";
    s = s.replace(/[۰-۹]/g, function (d) { return digits.indexOf(d); })
         .replace(/[٠-٩]/g, function (d) { return arabicDigits.indexOf(d); });
    return s
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/ة/g, "ه")
      .replace(/[أإآ]/g, "ا").replace(/ؤ/g, "و").replace(/ئ/g, "ی")
      .replace(/‌/g, " ").replace(/[ً-ٰٟ]/g, "").replace(/ـ/g, "")
      .replace(/[؟?!.،,؛;:«»"'()[\]{}<>|/\\@#$%^&*+=~`_-]+/g, " ")
      .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, " ")
      .replace(/([اآ-ی])\1{2,}/g, "$1")   /* سلااام -> سلام */
      .toLowerCase().replace(/\s+/g, " ").trim();
  }
  function has(q, words) {
    for (var i = 0; i < words.length; i++) if (q.indexOf(words[i]) > -1) return true;
    return false;
  }

  /* ---------- NLP v3: synonyms, fuzzy typos, number words ---------- */
  var SYNONYMS = {
    "shipping": "ارسال", "delivery": "ارسال", "discount": "تخفیف", "coupon": "کد تخفیف", "code": "کد",
    "price": "قیمت", "return": "بازگشت", "refund": "بازگشت", "payment": "پرداخت",
    "pay": "پرداخت", "tracking": "پیگیری", "track": "پیگیری", "cart": "سبد خرید",
    "basket": "سبد خرید", "wishlist": "علاقه مندی", "stock": "موجودی",
    "available": "موجود", "offer": "پیشنهاد ویژه", "sale": "حراج",
    "support": "پشتیبانی", "human": "پشتیبانی انسانی", "agent": "پشتیبانی انسانی",
    "order": "سفارش", "buy": "خرید", "checkout": "ثبت سفارش", "warranty": "گارانتی",
    "size": "سایز", "invoice": "فاکتور", "address": "آدرس", "phone": "تلفن",
    "email": "ایمیل", "cancel": "لغو", "hello": "سلام", "thanks": "ممنون",
    "ارزون": "ارزان", "گرون": "گران", "چجوری": "چطور", "چطوری": "چطور",
    "میخوام": "می خواهم", "میخام": "می خواهم", "واسه": "برای", "کنسل": "لغو",
    "مرجوعی": "مرجوع", "تخفیف کد": "کد تخفیف", "پستش": "ارسال", "برگردونم": "برگردانم",
    "تموم": "تمام", "میشه": "می شود", "نمیشه": "نمی شود", "هستش": "هست",
    "چقده": "چقدر", "انلاین": "آنلاین", "آف": "تخفیف",
    /* Tehrani colloquial */
    "داداش": "دوست", "آبجی": "دوست", "مشتی": "دوست", "چاکریم": "سلام",
    "چاکر": "سلام", "مخلصم": "سلام", "قربونت": "ممنون", "نوکرتم": "ممنون",
    "دمتون گرم": "ممنون", "باحال": "خوب", "خفن": "خوب", "توپ": "خوب",
    "ردیفه": "خوب", "حله": "خوب", "اوکیه": "خوب", "اوکی": "خوب",
    "بیخیال": "لغو", "ولش کن": "لغو", "بنداز تو سبد": "به سبد خرید اضافه کن",
    "بندازش تو سبد": "به سبد خرید اضافه کن", "ورش دار": "بردار",
    "یه دونه": "یک عدد", "یه": "یک", "بذار": "بگذار", "نمیاد": "نمی رسد",
    "کی میاد دستم": "کی می رسد", "پولش چنده": "قیمت چقدر است",
    "پولم برگرده": "بازگشت مبلغ", "پسش بدم": "برگردانم",
    "گرونه": "گران است", "ارزونتر": "ارزان تر", "ارزونترش": "ارزان تر",
    "چی میگی": "چه می گویی", "بگو ببینم": "بگو", "جونم": "سلام",
    "سفارشمو ببینم": "پیگیری سفارش", "کجا مونده": "پیگیری سفارش",
    /* Tabrizi / Azeri-flavoured colloquial */
    "قارداش": "دوست", "یاخچی": "خوب", "چوخ": "خیلی", "ساغ اول": "ممنون",
    "ساغول": "ممنون", "یاواش": "آرام", "هله": "هنوز", "نمنه": "چه",
    "گوروم": "ببینم", "باخ": "ببین", "آخی": "آخر", "دای": "دیگر",
    "هاردا": "کجا", "هارادا": "کجا", "نجه": "چطور", "یاخشی": "خوب"
  };
  function expandSynonyms(q) {
    var out = " " + q + " ";
    Object.keys(SYNONYMS).forEach(function (k) {
      if (out.indexOf(" " + k + " ") > -1) out += SYNONYMS[k] + " ";
    });
    return out.replace(/\s+/g, " ").trim();
  }
  /* Phonetic folding: letters Persians swap when typing fast. */
  function phoneticFold(w) {
    return String(w || "")
      .replace(/[ثص]/g, "س").replace(/[ذضظ]/g, "ز").replace(/ط/g, "ت")
      .replace(/ح/g, "ه").replace(/غ/g, "ق").replace(/ع/g, "ا")
      .replace(/ؤ/g, "و").replace(/ة/g, "ه");
  }
  function editDistance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 99;
    var prev = [], prev2 = null, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      var cur = [i];
      for (j = 1; j <= b.length; j++) {
        var cost = a[i - 1] === b[j - 1] ? 0 : 1;
        var best = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        /* Damerau transposition: «ارسلا»~«ارسال», «پردخات»~«پرداخت» */
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
          best = Math.min(best, prev2[j - 2] + 1);
        cur[j] = best;
      }
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  /* Fuzzy token match: typos, transpositions, phonetic swaps, missing or
     extra letters («پردخت», «بازگشط», «ثبت سفارش» typed «صبت», «ارسال»~«ارصاال»).
     1 edit for short words, 2 for long ones; phonetic equality counts free. */
  function fuzzyHas(qTokens, word) {
    if (word.length < 4) return false;
    var folded = phoneticFold(word);
    var limit = word.length >= 7 ? 2 : 1;
    for (var i = 0; i < qTokens.length; i++) {
      var t = qTokens[i];
      if (t.length < 4 || t === word) continue;
      var ft = phoneticFold(t);
      if (ft === folded) return true;
      if (editDistance(t, word) <= limit || editDistance(ft, folded) <= limit)
        return true;
      /* doubled/missing letter skeleton: «ارساال»~«ارسال» */
      if (t.replace(/(.)\1+/g, "$1") === word.replace(/(.)\1+/g, "$1")) return true;
    }
    return false;
  }
  var NUM_WORDS = { "یک": 1, "دو": 2, "سه": 3, "چهار": 4, "پنج": 5, "شش": 6,
    "هفت": 7, "هشت": 8, "نه": 9, "ده": 10, "یازده": 11, "دوازده": 12,
    "پانزده": 15, "بیست": 20, "سی": 30, "چهل": 40, "پنجاه": 50, "صد": 100,
    "نیم": 0.5 };
  function parseAmountFa(q) {
    var m = q.match(/(\d+(?:\.\d+)?|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده|یازده|دوازده|پانزده|بیست|سی|چهل|پنجاه|صد|نیم)\s*(میلیارد|میلیون|هزار)?\s*(تومان|تومن)?/);
    if (!m) return null;
    var v = /^\d/.test(m[1]) ? parseFloat(m[1]) : NUM_WORDS[m[1]];
    if (!v) return null;
    if (m[2] === "میلیارد") v *= 1e9;
    else if (m[2] === "میلیون") v *= 1e6;
    else if (m[2] === "هزار") v *= 1e3;
    else if (!m[3] && v < 10000) return null; /* bare small number: quantity, not money */
    return v;
  }
  function parseQuantity(q) {
    var m = q.match(/(\d+|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده)\s*(تا|عدد|دانه)/);
    if (!m) return null;
    return /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : NUM_WORDS[m[1]];
  }

  /* ---------- Product lookup from rendered cards (both versions) ---------- */
  function pageProducts() {
    var out = [], seen = {};
    document.querySelectorAll(".card, [data-product-id]").forEach(function (card) {
      var titleEl = card.querySelector("h3") || card.querySelector("h1");
      var name = (card.getAttribute("data-name") ||
                  card.getAttribute("data-product-name") ||
                  (titleEl ? titleEl.textContent : "")).trim();
      if (!name || seen[name]) return;
      seen[name] = true;
      var priceEl = card.querySelector(".price strong") || card.querySelector(".price");
      var priceText = card.getAttribute("data-price") ||
        card.getAttribute("data-product-price") ||
        (priceEl ? normalize(priceEl.textContent).replace(/[^\d]/g, "") : "");
      var stockEl = card.querySelector(".stock");
      var catEl = card.querySelector(".card-cat");
      out.push({
        id: card.getAttribute("data-id") || card.getAttribute("data-product-id") || "",
        name: name, norm: normalize(name),
        category: card.getAttribute("data-category") ||
                  card.getAttribute("data-product-category") || "",
        categoryLabel: catEl ? catEl.textContent.trim() : "",
        price: priceText ? parseInt(String(priceText).replace(/[^\d]/g, ""), 10) : 0,
        stock: stockEl ? stockEl.textContent.trim() : "",
        link: (card.querySelector("h3 a") || card.querySelector(".card-art") || {}).href || ""
      });
    });
    return out;
  }
  function findProduct(q) {
    var products = pageProducts(), best = null, bestScore = 0;
    var tokens = q.split(" ");
    products.forEach(function (p) {
      var score = 0;
      p.norm.split(" ").forEach(function (w) {
        if (w.length >= 3 && q.indexOf(w) > -1) score += w.length;
        else if (w.length >= 4 && fuzzyHas(tokens, w)) score += w.length * 0.7;
      });
      if (score > bestScore) { bestScore = score; best = p; }
    });
    return bestScore >= 3 ? best : null;
  }
  /* Category vocabulary across both versions (Django + static ids). */
  var CATEGORY_PREFS = [
    { id: "home", label: "خانه و آشپزخانه", keys: ["خانه", "آشپزخانه", "قوری", "لیوان", "شمع"] },
    { id: "beauty", label: "زیبایی و مراقبت", keys: ["زیبایی", "مراقبت پوست", "پوستی", "آرایشی", "کرم", "روغن"] },
    { id: "digital", label: "کالای دیجیتال", keys: ["دیجیتال", "فناوری", "تکنولوژی", "گجت", "هدفون", "ایربادز", "کیبورد", "پاوربانک", "اسپیکر"] },
    { id: "tech", label: "فناوری", keys: ["فناوری", "تکنولوژی", "گجت"] },
    { id: "food", label: "خوراکی و نوشیدنی", keys: ["خوراکی", "نوشیدنی", "غذا", "قهوه", "عسل", "زعفران", "خرما"] },
    { id: "fashion", label: "پوشاک و اکسسوری", keys: ["پوشاک", "لباس", "مد", "شال", "کیف", "کتانی", "کت"] },
    { id: "accessories", label: "اکسسوری", keys: ["اکسسوری", "ساعت", "عینک", "کیف پول"] },
    { id: "lifestyle", label: "سبک زندگی", keys: ["سبک زندگی", "عطر", "چراغ", "کوله"] }
  ];
  function detectCategory(q) {
    var best = null, bestLen = 0;
    CATEGORY_PREFS.forEach(function (c) {
      c.keys.forEach(function (k) {
        if (q.indexOf(k) > -1 && k.length > bestLen) { best = c; bestLen = k.length; }
      });
    });
    return best;
  }
  function productAnswer(p) {
    state.lastProduct = p;
    var text = "«" + p.name + "»" +
      (p.price ? " — قیمت: " + money(p.price) : "") +
      (p.stock ? " — وضعیت: " + p.stock : "") +
      ".\nبرای جزئیات و افزودن به سبد، روی کارت محصول بزنید.";
    return { text: text,
      card: { title: p.name, badge: p.stock || "",
              rows: p.price ? [["قیمت", money(p.price)],
                               ["با کد DEMO10", money(Math.round(p.price * 0.9))]] : [] },
      actions: [{ label: "افزودن به سبد 🛒", do: "add_to_cart",
                  productId: p.id, productName: p.name, quantity: 1 }]
        .concat(p.link ? [{ label: "مشاهده محصول", href: p.link }] : [])
        .concat([{ label: "کپی کد DEMO10", copy: "DEMO10" }]),
      chips: ["همین را به سبد اضافه کن", "دو تاش چقدر می‌شود؟",
              "ارزان‌ترش را داری؟", "کد DEMO10 را اعمال کن"] };
  }

  /* ---------- Knowledge base / intents ---------- */
  var lastIntent = null, fallbackCount = 0;
  var state = { lastProduct: null, orderCode: "", askedIntents: [],
                askedQuestions: [], turnCount: 0, ratingShown: false,
                lastUserText: "", stage: "start", awaitingPhone: false,
                unanswered: [], cartCount: 0, coupon: "",
                preferences: { budget: null, category: "", categoryLabel: "" } };
  function savePreferences() {
    try { localStorage.setItem("ava-support-preferences",
      JSON.stringify(state.preferences)); } catch (e) { /* private mode */ }
  }
  function loadPreferences() {
    try {
      var saved = JSON.parse(localStorage.getItem("ava-support-preferences") || "null");
      if (saved && typeof saved === "object") {
        state.preferences.budget = saved.budget || null;
        state.preferences.category = saved.category || "";
        state.preferences.categoryLabel = saved.categoryLabel || "";
      }
    } catch (e) { /* private mode */ }
  }
  loadPreferences();
  /* Remember budget/category whenever the user states them, in any phrasing. */
  function detectPreferences(q) {
    var changed = false;
    var amount = parseAmountFa(q);
    if (amount && has(q, ["بودجه", "تا", "زیر", "سقف", "حداکثر", "بیشتر از", "خرج"])) {
      if (state.preferences.budget !== amount) changed = true;
      state.preferences.budget = amount;
    }
    var cat = detectCategory(q);
    if (cat && has(q, ["می خواهم", "میخوام", "دنبال", "برای", "دسته", "علاقه",
                       "پیشنهاد", "چی داری", "چی دارید", "بخرم", "بودجه"])) {
      if (state.preferences.category !== cat.id) changed = true;
      state.preferences.category = cat.id;
      state.preferences.categoryLabel = cat.label;
    }
    if (changed) savePreferences();
    return changed;
  }
  function preferencesText() {
    var bits = [];
    if (state.preferences.budget) bits.push("بودجه: " + money(state.preferences.budget));
    if (state.preferences.categoryLabel)
      bits.push("دستهٔ موردعلاقه: " + state.preferences.categoryLabel);
    return bits.join(" · ");
  }

  /* ---------- v4 helpers: phone tracking, recommendations, logging ---------- */
  function extractPhone(q) {
    var digits = String(q || "").replace(/[^0-9]/g, "");
    var m = digits.match(/09\d{9}/) || digits.match(/989\d{9}/);
    if (!m) return "";
    return m[0].length === 12 ? "0" + m[0].slice(2) : m[0];
  }
  function maskPhone(phone) {
    return phone ? phone.slice(0, 4) + "***" + phone.slice(-2) : "";
  }
  function trackByPhone(phone) {
    state.awaitingPhone = false; state.stage = "tracking";
    return { intent: "tracking",
      text: "در حال جست‌وجوی سفارش‌های شمارهٔ " + maskPhone(phone) + "… 🔎",
      pendingAction: { type: "track_order", phone: phone },
      chips: ["پیگیری سفارش", "هزینه ارسال چقدر است؟", "صحبت با پشتیبانی انسانی"] };
  }
  function recommendAnswer(q) {
    detectPreferences(q);
    var budget = parseAmountFa(q) || state.preferences.budget;
    var cat = detectCategory(q);
    var catId = (cat && cat.id) || state.preferences.category;
    var catLabel = (cat && cat.label) || state.preferences.categoryLabel;
    var ps = pageProducts().filter(function (p) { return p.price > 0; });
    if (catId) {
      var inCat = ps.filter(function (p) {
        return p.category === catId ||
          (catLabel && p.categoryLabel && normalize(p.categoryLabel) === normalize(catLabel)) ||
          (catId === "digital" && p.category === "tech") ||
          (catId === "tech" && p.category === "digital");
      });
      if (inCat.length) ps = inCat;
    }
    if (budget && ps.length) {
      var under = ps.filter(function (p) { return p.price <= budget; })
                    .sort(function (a, b) { return b.price - a.price; }).slice(0, 3);
      if (under.length) {
        state.lastProduct = under[0]; state.stage = "browsing";
        return { text: "در بودجهٔ " + money(budget) +
            (catLabel ? " و دستهٔ «" + catLabel + "»" : "") +
            " این گزینه‌ها را پیشنهاد می‌دهم (بودجه و دسته‌تان را یادم نگه داشتم): 🎁\n" +
            under.map(function (p) { return "• «" + p.name + "» — " + money(p.price); }).join("\n") +
            "\nبا کد DEMO10 روی همه ۱۰٪ دیگر هم کم می‌شود؛ بنویسید «همین را به سبد اضافه کن» تا اولی را اضافه کنم.",
          card: { title: "پیشنهاد در بودجهٔ شما", badge: money(budget),
                  rows: under.map(function (p) { return [p.name, money(p.price)]; }) },
          actions: [{ label: "افزودن اولی به سبد 🛒", do: "add_to_cart",
                      productId: under[0].id, productName: under[0].name, quantity: 1 },
                    { label: "اعمال DEMO10", do: "apply_coupon", code: "DEMO10" }],
          chips: ["همین را به سبد اضافه کن", "ارزان‌ترش را داری؟", "چی یادت مونده؟"] };
      }
      return { text: "در این صفحه" + (catLabel ? " در دستهٔ «" + catLabel + "»" : "") +
          " محصولی زیر " + money(budget) + " پیدا نکردم؛ پیشنهادهای ویژه را ببینید و با TABRIZ20 بیست درصد هم کم کنید.",
        actions: [{ label: "پیشنهادهای ویژه", href: cfg.offers },
                  { label: "اعمال TABRIZ20", do: "apply_coupon", code: "TABRIZ20" }] };
    }
    if (ps.length && catId) {
      var picks = ps.slice().sort(function (a, b) { return a.price - b.price; }).slice(0, 3);
      state.lastProduct = picks[0]; state.stage = "browsing";
      return { text: "در دستهٔ «" + catLabel + "» این‌ها را داریم (دسته‌تان را یادم نگه داشتم): 🛍️\n" +
          picks.map(function (p) { return "• «" + p.name + "» — " + money(p.price); }).join("\n") +
          "\nبودجه‌تان را هم بگویید تا دقیق‌تر پیشنهاد بدهم؛ مثلاً «تا دو میلیون».",
        card: { title: catLabel, rows: picks.map(function (p) { return [p.name, money(p.price)]; }) },
        actions: [{ label: "افزودن اولی به سبد 🛒", do: "add_to_cart",
                    productId: picks[0].id, productName: picks[0].name, quantity: 1 }],
        chips: ["تا دو میلیون چه محصولی پیشنهاد می‌دهی؟", "همین را به سبد اضافه کن"] };
    }
    return { text: "بودجه و دستهٔ موردعلاقه‌تان را بگویید تا پیشنهاد بدهم و یادم بماند؛ مثلاً: «بودجه‌ام دو میلیون است و پوشاک می‌خواهم» 🎁",
      chips: ["تا دو میلیون چه محصولی پیشنهاد می‌دهی؟", "چی یادت مونده؟", "ارزان‌ترین محصول چیست؟"] };
  }
  /* Question logging: localStorage always; Django also server-side.
     Phone numbers are masked before anything is stored. */
  function readLog() {
    try { return JSON.parse(localStorage.getItem("ava-support-log") || "[]"); }
    catch (e) { return []; }
  }
  function logQuestion(question, intent, answered) {
    var masked = String(question || "").replace(/09\d{9}/g, function (m) {
      return m.slice(0, 4) + "***" + m.slice(-2);
    }).slice(0, 1000);
    if (!masked.trim()) return;
    try {
      var log = readLog();
      log.push({ q: masked, intent: intent || "", answered: !!answered,
                 at: new Date().toISOString() });
      localStorage.setItem("ava-support-log", JSON.stringify(log.slice(-200)));
    } catch (e) { /* private mode */ }
    if (!answered && state.unanswered.indexOf(masked) === -1)
      state.unanswered.push(masked);
    if (cfg.actionUrl && window.fetch) {
      var tokenEl = root.querySelector("[name=csrfmiddlewaretoken]");
      fetch(cfg.actionUrl, { method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json",
                   "X-CSRFToken": tokenEl ? tokenEl.value : "" },
        body: JSON.stringify({ action: "log_question", question: masked,
                               intent: intent || "", answered: !!answered })
      }).catch(function () { /* local log already kept */ });
    }
  }
  function reportAnswer() {
    var log = readLog();
    var unanswered = log.filter(function (e) { return !e.answered; });
    var byIntent = {};
    log.forEach(function (e) { if (e.intent) byIntent[e.intent] = (byIntent[e.intent] || 0) + 1; });
    var top = Object.keys(byIntent).sort(function (a, b) { return byIntent[b] - byIntent[a]; })
      .slice(0, 5);
    var text = "📋 گزارش پشتیبانی (همین مرورگر" +
      (cfg.actionUrl ? " + سرور جنگو" : " — نسخهٔ ایستا") + "):\n" +
      "• کل پرسش‌های ثبت‌شده: " + faNum(log.length) + "\n" +
      "• بی‌پاسخ: " + faNum(unanswered.length) +
      (top.length ? "\n• پرتکرارترین موضوع‌ها: " +
        top.map(function (i) { return i + " (" + faNum(byIntent[i]) + ")"; }).join("، ") : "") +
      (unanswered.length ? "\n❓ آخرین بی‌پاسخ‌ها:\n" +
        unanswered.slice(-5).map(function (e) { return "• " + e.q; }).join("\n") : "");
    var actions = [];
    if (cfg.reportUrl) actions.push({ label: "گزارش کامل مدیر سایت", href: cfg.reportUrl });
    actions.push({ label: "کپی گزارش", copy: text });
    return { text: text,
      card: { title: "گزارش پرسش‌ها", badge: faNum(log.length) + " پرسش",
              rows: [["پاسخ‌داده‌شده", faNum(log.length - unanswered.length)],
                     ["بی‌پاسخ", faNum(unanswered.length)],
                     ["تحویل به انسان", faNum(state.askedIntents.indexOf("handoff") > -1 ? 1 : 0)]] },
      actions: actions,
      chips: ["صحبت با پشتیبانی انسانی", "کمک"] };
  }
  var INTENT_LABELS = {
    "greeting": ["سلام و شروع", "سلام"], "coupon": ["کد تخفیف", "کد تخفیف چیست؟"],
    "offers": ["پیشنهاد ویژه و تخفیف‌ها", "پیشنهاد ویژه"],
    "free-shipping": ["ارسال رایگان", "ارسال رایگان چطور است؟"],
    "shipping-cost": ["هزینهٔ ارسال", "هزینه ارسال چقدر است؟"],
    "shipping-time": ["زمان تحویل", "سفارشم کی می‌رسد؟"],
    "shipping": ["ارسال و تحویل", "ارسال چطور است؟"],
    "returns": ["بازگشت و تعویض کالا", "شرایط بازگشت کالا"],
    "payment": ["پرداخت", "روش‌های پرداخت"],
    "tracking": ["پیگیری سفارش", "پیگیری سفارش"],
    "cancel": ["لغو سفارش", "لغو سفارش چطور است؟"],
    "stock": ["موجودی محصول", "موجودی محصول"],
    "price": ["قیمت محصول", "قیمت محصول"],
    "how-to-buy": ["نحوهٔ خرید", "چطور خرید کنم؟"],
    "cart": ["سبد خرید", "سبد خرید"], "wishlist": ["علاقه‌مندی‌ها", "علاقه‌مندی‌ها"],
    "search": ["جست‌وجوی محصول", "جست‌وجوی محصول"],
    "categories": ["دسته‌بندی محصولات", "چه محصولاتی دارید؟"],
    "warranty": ["گارانتی و اصالت", "گارانتی دارید؟"],
    "contact": ["تماس با پشتیبانی", "تماس با پشتیبانی"],
    "budget": ["پیشنهاد در بودجهٔ شما", "تا دو میلیون چه محصولی پیشنهاد می‌دهی؟"],
    "add-to-cart": ["افزودن به سبد خرید", "همین را به سبد اضافه کن"],
    "apply-coupon": ["اعمال کد تخفیف", "کد DEMO10 را اعمال کن"],
    "report": ["گزارش پرسش‌ها", "گزارش سؤال‌ها"],
    "preferences": ["ترجیحات ذخیره‌شده", "چی یادت مونده؟"],
    "handoff": ["صحبت با پشتیبانی انسانی", "صحبت با پشتیبانی انسانی"],
    "help": ["راهنمای موضوع‌ها", "کمک"]
  };
  var SHIP = money(cfg.shippingFee), FREE = money(cfg.freeThreshold);
  var INTENTS = [
    { id: "greeting", keys: ["سلام", "درود", "وقت بخیر", "صبح بخیر", "عصر بخیر", "hello", "چاکریم", "مخلصم", "جونم", "قارداش", "داداش"],
      reply: function () { return { text: "سلام! 👋 به پشتیبانی آوا مارکت خوش آمدید.\nمن یک پاسخ‌گوی خودکار قاعده‌محورم (بدون هوش مصنوعی)؛ دربارهٔ خرید، ارسال، تخفیف، بازگشت کالا یا پیگیری سفارش هر سؤالی دارید بپرسید — حتی چند سؤال با هم." +
        (preferencesText() ? "\nترجیحات قبلی‌تان را یادم هست: " + preferencesText() : ""),
        chips: DEFAULT_CHIPS }; } },
    { id: "thanks", keys: ["ممنون", "تشکر", "مرسی", "دمت گرم", "thanks", "قربونت", "ساغ اول", "ساغول", "نوکرتم"],
      reply: function () { return { text: "خواهش می‌کنم! 😊 اگر سؤال دیگری دارید در خدمتم.", chips: DEFAULT_CHIPS }; } },
    { id: "bye", keys: ["خداحافظ", "فعلا", "بای", "bye"],
      reply: function () { return { text: "خداحافظ و خرید خوبی داشته باشید! 🌿 هر وقت سؤالی بود، همین‌جا هستم." }; } },
    { id: "coupon", keys: ["تخفیف", "کد تخفیف", "کوپن", "demo10", "کد تخفیف چیه", "تخفیف چطور", "چطور تخفیف"],
      reply: function () { return { text: "کدهای تخفیف نمایشی آوا: 🎉\n• DEMO10 — ۱۰٪\n• AVA15 — ۱۵٪\n• TABRIZ20 — ۲۰٪\nهمین‌جا در چت هم می‌توانم اعمالشان کنم؛ فقط بنویسید «کد AVA15 را اعمال کن» یا دکمهٔ زیر را بزنید.",
        actions: [{ label: "اعمال DEMO10", do: "apply_coupon", code: "DEMO10" },
                  { label: "اعمال AVA15", do: "apply_coupon", code: "AVA15" },
                  { label: "رفتن به سبد خرید", href: cfg.cart }],
        chips: ["کد TABRIZ20 را اعمال کن", "سبد خرید", "پیشنهاد ویژه"] }; } },
    { id: "offers", keys: ["پیشنهاد ویژه", "حراج", "تخفیف دار", "تخفیف ها", "ارزان ترین", "ارزون ترین", "گران ترین", "گرون ترین", "پرفروش"],
      reply: function (q) {
        if (has(q, ["ارزان", "ارزون", "گران", "گرون"])) {
          var ps = pageProducts().filter(function (p) { return p.price > 0; });
          if (ps.length) {
            ps.sort(function (a, b) { return a.price - b.price; });
            var pick = has(q, ["گران", "گرون"]) ? ps[ps.length - 1] : ps[0];
            return { text: (has(q, ["گران", "گرون"]) ? "گران‌ترین" : "ارزان‌ترین") +
              " محصول این صفحه «" + pick.name + "» با قیمت " + money(pick.price) + " است." +
              "\nبا کد DEMO10 ده درصد هم تخفیف می‌گیرید.",
              actions: [{ label: "پیشنهادهای ویژه", href: cfg.offers }] };
          }
        }
        return { text: "محصولات تخفیف‌دار در صفحهٔ «پیشنهاد ویژه» از بیشترین تخفیف مرتب شده‌اند. ⭐\nبا کد DEMO10 روی همان قیمت‌ها ۱۰٪ دیگر هم کم می‌شود.",
          actions: [{ label: "مشاهده پیشنهاد ویژه", href: cfg.offers }, { label: "کپی کد DEMO10", copy: "DEMO10" }] };
      } },
    { id: "free-shipping", keys: ["ارسال رایگان", "رایگان میشه", "رایگان می شود", "رایگان هست", "بالای چقدر"],
      reply: function () { return { text: "ارسال برای سفارش‌های " + FREE + " و بیشتر رایگان است. 🚚\nدر سبد خرید دقیقاً می‌بینید چقدر تا ارسال رایگان فاصله دارید.",
        actions: [{ label: "سبد خرید", href: cfg.cart }] }; } },
    { id: "shipping-cost", keys: ["هزینه ارسال", "هزینه پست", "کرایه", "پول ارسال", "ارسال چقدر", "هزینه اش چقدر", "چقدر هزینه"],
      reply: function () { return { text: "هزینهٔ ارسال " + SHIP + " است و برای سفارش‌های بالای " + FREE + " رایگان می‌شود. 📦" }; } },
    { id: "shipping-time", keys: ["چند روز", "کی میرسه", "کی می رسد", "زمان ارسال", "مدت ارسال", "چقدر طول", "تحویل کی", "زمان تحویل"],
      reply: function () { return { text: "در سناریوی نمایشی آوا، سفارش‌ها معمولاً ۲ تا ۴ روز کاری بعد از ثبت تحویل داده می‌شوند؛ شهرهای دورتر ممکن است یک روز بیشتر طول بکشد. 🚚\n(این فروشگاه نمایشی است و ارسال واقعی انجام نمی‌شود.)" }; } },
    { id: "shipping", keys: ["ارسال", "پست", "تحویل", "فرستادن", "می فرستید"],
      reply: function () { return { text: "ارسال به سراسر کشور انجام می‌شود: هزینه " + SHIP + " و برای سفارش‌های بالای " + FREE + " رایگان؛ زمان تحویل نمایشی ۲ تا ۴ روز کاری است. 📦",
        chips: ["هزینه ارسال چقدر است؟", "ارسال رایگان چطور است؟", "پیگیری سفارش"] }; } },
    { id: "returns", keys: ["بازگشت", "برگردوندن", "برگردانم", "مرجوع", "پس دادن", "پس بدم", "تعویض", "خراب بود", "آسیب دیده"],
      reply: function () { return { text: "بازگشت کالا تا ۱۴ روز پس از تحویل، بدون قید و شرط و با بازگرداندن کامل مبلغ ممکن است. ↩️\nاگر کالا آسیب‌دیده رسید، همان روز به پشتیبانی اطلاع دهید تا تعویض یا استرداد سریع‌تر انجام شود.\n(در این دموی نمایشی، بازگشت واقعی ثبت نمی‌شود.)" }; } },
    { id: "payment", keys: ["پرداخت", "درگاه", "کارت بانکی", "آنلاین پرداخت", "پول بدم", "پرداخت هنگام تحویل", "نقدی", "اقساط", "قسطی"],
      reply: function (q) {
        if (has(q, ["اقساط", "قسطی"])) return { text: "پرداخت اقساطی در آوا مارکت فعال نیست؛ پرداخت به‌صورت آنلاین آزمایشی یا هنگام تحویل انجام می‌شود. 💳" };
        if (has(q, ["هنگام تحویل", "نقدی"])) return { text: "بله، در فرم تسویه می‌توانید «پرداخت هنگام تحویل» را انتخاب کنید. 💵" };
        return { text: "پرداخت آنلاین آزمایشی و پرداخت هنگام تحویل هر دو در فرم تسویه در دسترس‌اند. 💳\nهیچ اطلاعات بانکی واقعی دریافت یا ذخیره نمی‌شود؛ این یک فروشگاه نمایشی است." };
      } },
    { id: "tracking", keys: ["پیگیری", "سفارشم کجاست", "سفارش من", "وضعیت سفارش", "کد رهگیری", "رهگیری", "سفارشمو", "سفارشم", "کجا مونده", "هارادا"],
      reply: function (q) {
        var phone = extractPhone(q);
        if (phone) return trackByPhone(phone);
        var code = q.match(/(ava|demo)[ -]?(\d{3,})/i);
        if (code) { state.orderCode = code[0].toUpperCase().replace(" ", "-"); }
        state.awaitingPhone = true; state.stage = "tracking";
        return { text: "برای پیگیری، شماره موبایلی را که با آن سفارش داده‌اید همین‌جا بنویسید تا سفارش‌هایتان را پیدا کنم. 📱" +
            (state.orderCode ? "\nکد سفارش‌تان («" + state.orderCode + "») را هم یادداشت کردم." : "") +
            "\nبرای امتحان در این دمو: 09120000000 (دو سفارش نمایشی دارد).",
          chips: ["09120000000", "کد سفارشم را گم کرده‌ام", "سفارشم کی می‌رسد؟"] };
      } },
    { id: "lost-code", keys: ["گم کرده", "گم کردم", "کد سفارش ندارم", "شماره سفارش ندارم"],
      reply: function () { return { text: "نگران نباشید؛ با شماره موبایلی که سفارش داده‌اید، پشتیبانی کد سفارش را پیدا می‌کند. 📱\nدر این دمو می‌توانید یک سفارش آزمایشی تازه ثبت کنید تا کد جدید بگیرید.",
        actions: [{ label: "مشاهده محصولات", href: cfg.home }] }; } },
    { id: "cancel", keys: ["لغو سفارش", "کنسل", "لغو کنم", "سفارش رو لغو", "سفارش را لغو"],
      reply: function () { return { text: "تا پیش از ارسال، لغو سفارش رایگان است و مبلغ حداکثر ۷۲ ساعت کاری بعد برمی‌گردد. بعد از ارسال، از مسیر بازگشت ۱۴ روزه استفاده کنید. ↩️" }; } },
    { id: "edit-order", keys: ["تغییر آدرس", "آدرس رو عوض", "آدرس را عوض", "ویرایش سفارش", "تغییر سفارش", "اشتباه وارد کردم"],
      reply: function () { return { text: "تا پیش از ارسال، تغییر آدرس یا اقلام سفارش از طریق پشتیبانی ممکن است. ✏️\nکد سفارش و آدرس درست را آماده داشته باشید." }; } },
    { id: "stock", keys: ["موجود", "موجودی", "ناموجود", "تمام شده", "تموم شده", "شارژ میشه", "کی موجود"],
      reply: function (q) {
        var p = findProduct(q);
        if (p) return productAnswer(p);
        return { text: "وضعیت موجودی هر محصول روی کارت و صفحهٔ همان محصول نوشته شده است («موجود» یا «ناموجود»). 📦\nنام محصول را بنویسید تا همین‌جا بررسی کنم؛ مثلاً: «هدفون موجود است؟»" };
      } },
    { id: "price", keys: ["قیمت", "چنده", "چند است", "چقدره", "چقدر است"],
      reply: function (q) {
        var p = findProduct(q);
        if (p) return productAnswer(p);
        return { text: "قیمت همهٔ محصولات به تومان روی کارت آن‌ها نوشته شده و قابل مرتب‌سازی از ارزان به گران است. 🏷️\nنام محصول را بگویید تا قیمتش را همین‌جا بگویم.",
          chips: ["ارزان‌ترین محصول چیست؟", "کد تخفیف چیست؟"] };
      } },
    { id: "how-to-buy", keys: ["چطور بخرم", "چجوری بخرم", "چگونه بخرم", "خرید کنم", "ثبت سفارش", "سفارش بدم", "سفارش بدهم", "خرید"],
      reply: function () { return { text: "خرید در سه قدم ساده است: 🛒\n۱) روی «افزودن به سبد» محصول بزنید.\n۲) در سبد خرید، در صورت تمایل کد DEMO10 را اعمال کنید.\n۳) فرم تسویه را با نام، موبایل و آدرس کامل کنید و سفارش آزمایشی را ثبت کنید.",
        actions: [{ label: "مشاهده محصولات", href: cfg.home }, { label: "سبد خرید", href: cfg.cart }] }; } },
    { id: "cart", keys: ["سبد خرید", "سبدم", "سبد"],
      reply: function () { return { text: "در سبد خرید می‌توانید تعداد را کم‌وزیاد، کالا را حذف و کد تخفیف DEMO10 را اعمال کنید؛ هزینهٔ ارسال و مبلغ نهایی هم زنده محاسبه می‌شود. 🧺",
        actions: [{ label: "باز کردن سبد خرید", href: cfg.cart }] }; } },
    { id: "wishlist", keys: ["علاقه مندی", "علاقه‌مندی", "قلب", "نشان کردن", "ذخیره کنم"],
      reply: function () { return { text: "با زدن روی قلب ♡ هر محصول، آن را به علاقه‌مندی‌ها اضافه می‌کنید و بعداً از صفحهٔ علاقه‌مندی‌ها می‌توانید به سبد منتقلش کنید. ❤️",
        actions: [{ label: "علاقه‌مندی‌های من", href: cfg.wishlist }] }; } },
    { id: "search", keys: ["جستجو", "جست وجو", "سرچ", "پیدا کنم", "دنبال"],
      reply: function (q) {
        var p = findProduct(q);
        if (p) return productAnswer(p);
        return { text: "از کادر جست‌وجوی بالای ویترین می‌توانید نام یا دستهٔ محصول را بنویسید؛ نتیجه‌ها زنده فیلتر می‌شوند. 🔎\nنام محصول موردنظرتان را همین‌جا هم می‌توانید بپرسید." };
      } },
    { id: "categories", keys: ["دسته بندی", "دسته ها", "چه محصولاتی", "چی میفروشید", "چی دارید", "محصولات"],
      reply: function () { return { text: "آوا مارکت در دسته‌های خانه و آشپزخانه، زیبایی و مراقبت، کالای دیجیتال، خوراکی و نوشیدنی و پوشاک و اکسسوری محصول دارد. 🛍️\nاز فیلتر دسته‌بندی بالای ویترین می‌توانید سریع‌تر پیدا کنید.",
        actions: [{ label: "مشاهده محصولات", href: cfg.home }] }; } },
    { id: "warranty", keys: ["گارانتی", "ضمانت", "اصل بودن", "اصل هست", "اورجینال", "سلامت کالا", "کیفیت"],
      reply: function () { return { text: "همهٔ کالاها ضمانت اصالت و سلامت فیزیکی دارند و در صورت مغایرت، تا ۱۴ روز بدون قید و شرط برگشت داده می‌شوند. ✅" }; } },
    { id: "size", keys: ["سایز", "اندازه", "راهنمای سایز"],
      reply: function () { return { text: "راهنمای سایز در توضیحات هر محصول پوشاک آمده است. 📏\nاگر بین دو سایز مردد هستید، سایز بزرگ‌تر را انتخاب کنید؛ تعویض سایز در بازهٔ بازگشت ۱۴ روزه ممکن است." }; } },
    { id: "account", keys: ["حساب کاربری", "ثبت نام", "ورود", "لاگین", "رمز عبور", "عضویت"],
      reply: function () { return { text: "برای خرید در این دمو نیازی به ساخت حساب نیست؛ سبد و علاقه‌مندی‌ها در همین مرورگر/نشست نگه داشته می‌شوند. 👤" }; } },
    { id: "invoice", keys: ["فاکتور", "رسید", "صورتحساب"],
      reply: function () { return { text: "بعد از ثبت سفارش، صفحهٔ تأیید با کد سفارش و جمع مبلغ نمایش داده می‌شود که همان رسید نمایشی شماست. 🧾" }; } },
    { id: "privacy", keys: ["حریم خصوصی", "اطلاعات من", "امنیت", "اطلاعاتم"],
      reply: function () { return { text: "اطلاعات فرم تسویه فقط برای نمایش بررسی می‌شود و هیچ دادهٔ بانکی واقعی دریافت یا ذخیره نمی‌شود. 🔒" }; } },
    { id: "contact", keys: ["تماس", "تلفن", "شماره تماس", "ایمیل", "آدم", "صحبت کنم", "آدرس فروشگاه", "کجایید"],
      reply: function () { return { text: "راه‌های تماس نمایشی آوا مارکت: 📞\nتلفن: ۰۲۱-۰۰۰۰ ۰۰۰۰\nایمیل: demo@example.com\nنشانی: تبریز، خیابان خیالی آوا، پلاک ۱۰\nپاسخ‌گویی هر روز ۹ صبح تا ۹ شب." }; } },
    { id: "hours", keys: ["ساعت کاری", "چه ساعتی", "کی باز", "ساعت پاسخ"],
      reply: function () { return { text: "پشتیبانی آوا هر روز از ۹ صبح تا ۹ شب پاسخ‌گوست؛ این چت‌بات نمایشی اما همیشه بیدار است. 🕘" }; } },
    { id: "demo", keys: ["واقعی هست", "واقعی است", "نمایشی", "دمو", "برند واقعی", "فروش واقعی"],
      reply: function () { return { text: "آوا مارکت یک فروشگاه نمایشی (نمونه‌کار) است؛ برند و محصولات خیالی‌اند و سفارش یا پرداخت واقعی انجام نمی‌شود. 🎨\nهمهٔ قابلیت‌ها—سبد، تخفیف، تسویه و همین پشتیبانی—برای نمایش تجربهٔ خرید ساخته شده‌اند." }; } },
    { id: "complaint", keys: ["شکایت", "ناراضی", "مشکل دارم", "خراب", "افتضاح", "بد بود"],
      reply: function () { return { text: "از تجربهٔ نامطلوب‌تان متأسفیم. 🙏\nاگر موضوع بازگشت یا تعویض است، تا ۱۴ روز بدون قید و شرط انجام می‌شود. برای پیگیری انسانی با ۰۲۱-۰۰۰۰ ۰۰۰۰ یا demo@example.com در تماس باشید.",
        chips: ["شرایط بازگشت کالا", "تماس با پشتیبانی"] }; } },
    { id: "handoff", keys: ["پشتیبانی انسانی", "با انسان", "اپراتور", "آدم واقعی", "مشاور انسانی", "کسی جواب بده", "human", "agent"],
      reply: function () { return handoffAnswer(); } },
    { id: "budget", keys: ["بودجه", "پیشنهاد میدی", "پیشنهاد می دهی", "چی بخرم", "چی پیشنهاد", "تا سقف", "زیر قیمت", "پیشنهاد بده", "چی داری"],
      reply: function (q) { return recommendAnswer(q); } },
    { id: "report", keys: ["گزارش سؤال", "گزارش سوال", "گزارش پرسش", "سؤال های بی پاسخ", "سوال های بی پاسخ", "آمار پشتیبانی", "گزارش پشتیبانی"],
      reply: function () { return reportAnswer(); } },
    { id: "preferences", keys: ["چی یادت مونده", "چه یادت مانده", "ترجیحاتم", "بودجه ام چقدر", "بودجه‌ام چقدر", "علاقه ام چیه", "یادت هست"],
      reply: function () {
        var t = preferencesText();
        return { text: t ? "این‌ها را از گفت‌وگوی‌مان یادم مانده و برای پیشنهادها استفاده می‌کنم: 🧠\n" + t +
              "\nاگر عوض شده، بودجه یا دستهٔ تازه را بگویید؛ یا بنویسید «ترجیحاتم را پاک کن»."
            : "هنوز ترجیحی ذخیره نکرده‌ام. بودجه و دستهٔ موردعلاقه‌تان را بگویید؛ مثلاً «بودجه‌ام دو میلیون است و پوشاک می‌خواهم» تا یادم بماند. 🧠",
          chips: ["تا دو میلیون چه محصولی پیشنهاد می‌دهی؟", "ترجیحاتم را پاک کن"] };
      } },
    { id: "forget-preferences", keys: ["ترجیحاتم را پاک", "ترجیحات رو پاک", "پاک کن ترجیحات", "فراموش کن بودجه"],
      reply: function () {
        state.preferences = { budget: null, category: "", categoryLabel: "" };
        savePreferences();
        return { text: "ترجیحات ذخیره‌شده (بودجه و دسته) پاک شد. 🧹", chips: DEFAULT_CHIPS };
      } },
    { id: "help", keys: ["کمک", "راهنمایی", "چه کار میتونی", "چه کار می توانی", "موضوعات", "منو"],
      reply: function () { return { text: "می‌توانم دربارهٔ این موضوع‌ها کمک کنم: 🧭\n• خرید و سبد خرید\n• هزینه و زمان ارسال\n• کد تخفیف و پیشنهاد ویژه\n• بازگشت و تعویض کالا\n• پرداخت و پیگیری سفارش\n• موجودی و قیمت محصول\n• تماس با پشتیبانی", chips: DEFAULT_CHIPS }; } }
  ];
  var DEFAULT_CHIPS = ["هزینه ارسال چقدر است؟", "کد تخفیف چیست؟", "پیگیری سفارش",
    "شرایط بازگشت کالا", "روش‌های پرداخت", "پیشنهاد ویژه", "تماس با پشتیبانی"];

  /* Follow-ups resolved from the previous topic ("چقدر طول می‌کشه؟" etc.) */
  function followUp(q) {
    if (!lastIntent) return null;
    if (has(q, ["چقدر طول", "کی میرسه", "کی می رسد", "چند روز"]) &&
        ["shipping", "shipping-cost", "free-shipping", "tracking"].indexOf(lastIntent) > -1)
      return INTENTS.filter(function (i) { return i.id === "shipping-time"; })[0];
    if (has(q, ["هزینه اش", "چقدر میشه", "چقدر می شود", "قیمتش"]) &&
        ["shipping", "shipping-time", "returns"].indexOf(lastIntent) > -1)
      return INTENTS.filter(function (i) { return i.id === "shipping-cost"; })[0];
    if (has(q, ["چطور", "چجوری", "چگونه"]) && lastIntent === "coupon")
      return INTENTS.filter(function (i) { return i.id === "how-to-buy"; })[0];
    if (q === "بله" || q === "اره" || q === "آره")
      return { id: "yes", reply: function () { return { text: "عالی! موضوع را کمی دقیق‌تر بگویید تا دقیق جواب بدهم؛ یا یکی از گزینه‌های زیر را انتخاب کنید.", chips: DEFAULT_CHIPS }; } };
    if (state.lastProduct && has(q, ["ارزان تر", "ارزون تر", "ارزانتر", "مشابه", "اون یکی", "دیگه چی", "دیگر چه"])) {
      var cur = state.lastProduct;
      return { id: "cheaper", reply: function () {
        var alts = pageProducts().filter(function (p) {
          return p.price > 0 && cur.price && p.price < cur.price && p.name !== cur.name;
        }).sort(function (a, b) { return b.price - a.price; }).slice(0, 3);
        if (!alts.length) return { text: "در این صفحه گزینهٔ ارزان‌تری از «" + cur.name + "» پیدا نکردم؛ پیشنهادهای ویژه را ببینید.",
          actions: [{ label: "پیشنهادهای ویژه", href: cfg.offers }] };
        state.lastProduct = alts[0];
        return { text: "ارزان‌تر از «" + cur.name + "» این‌ها را داریم: 💡\n" +
          alts.map(function (p) { return "• «" + p.name + "» — " + money(p.price); }).join("\n"),
          card: { title: "گزینه‌های ارزان‌تر", rows: alts.map(function (p) { return [p.name, money(p.price)]; }) } };
      } };
    }
    if (q === "نه" || q === "خیر")
      return { id: "no", reply: function () { return { text: "باشه؛ هر وقت سؤال دیگری داشتید در خدمتم. 🌿", chips: DEFAULT_CHIPS }; } };
    return null;
  }

  function handoffSummary() {
    var topics = state.askedIntents.map(function (id) {
      return INTENT_LABELS[id] ? INTENT_LABELS[id][0] : id;
    }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var lines = ["خلاصهٔ گفت\u200cوگو با پشتیبانی آوا مارکت"];
    if (topics.length) lines.push("موضوع\u200cها: " + topics.join("، "));
    if (state.lastProduct) lines.push("آخرین محصول: " + state.lastProduct.name +
      (state.lastProduct.price ? " (" + money(state.lastProduct.price) + ")" : ""));
    if (preferencesText()) lines.push("ترجیحات: " + preferencesText());
    if (state.cartCount) lines.push("سبد خرید: " + faNum(state.cartCount) + " قلم" +
      (state.coupon ? " · کد تخفیف " + state.coupon : ""));
    if (state.orderCode) lines.push("کد سفارش: " + state.orderCode);
    if (state.unanswered.length)
      lines.push("پرسش‌های بی‌پاسخ: " + state.unanswered.slice(-3).join(" | "));
    if (state.lastUserText) lines.push("آخرین پرسش: " + state.lastUserText);
    return lines.join("\n");
  }
  function handoffAnswer() {
    var summary = handoffSummary();
    return { text: "حتماً؛ شما را به پشتیبانی انسانی وصل می\u200cکنم. 🙋\n" +
        "تلفن نمایشی: ۰۲۱-۰۰۰۰ ۰۰۰۰ · ایمیل: demo@example.com (هر روز ۹ تا ۲۱)\n" +
        "خلاصهٔ گفت\u200cوگوی\u200cمان آماده است؛ با دکمهٔ زیر کپی کنید و برای اپراتور بفرستید تا دوباره توضیح ندهید.",
      card: { title: "خلاصه برای اپراتور انسانی", badge: "تحویل به انسان",
              rows: summary.split("\n").slice(1).map(function (l) {
                var i = l.indexOf(":"); return i > -1 ? [l.slice(0, i), l.slice(i + 1).trim()] : [l, ""];
              }) },
      actions: [{ label: "ثبت تحویل به اپراتور", do: "handoff", summary: summary },
                { label: "کپی خلاصهٔ گفت\u200cوگو", copy: summary },
                { label: "ارسال ایمیل", href: "mailto:demo@example.com" }],
      chips: ["هزینه ارسال چقدر است؟", "پیگیری سفارش"] };
  }

  function scoreIntents(q) {
    var tokens = q.split(" "), compactQ = q.replace(/\s+/g, "");
    return INTENTS.map(function (intent) {
      var score = 0;
      intent.keys.forEach(function (k) {
        var nk = normalize(k);
        if (!nk) return;
        if (q.indexOf(nk) > -1) score += nk.split(" ").length * 2 + nk.length / 10;
        else if (nk.indexOf(" ") > -1 && compactQ.indexOf(nk.replace(/\s+/g, "")) > -1)
          score += 2.5;                       /* کدتخفیف / علاقهمندی بدون فاصله */
        else if (nk.indexOf(" ") === -1 && fuzzyHas(tokens, nk))
          score += 2.1;                       /* غلط تایپی: پردخت ~ پرداخت */
        else if (nk.indexOf(" ") > -1) {
          /* Multi-word key with typos: «هزینه ارصاال» ~ «هزینه ارسال» */
          var parts = nk.split(" "), matched = 0;
          parts.forEach(function (w) {
            if (q.indexOf(w) > -1 || fuzzyHas(tokens, w)) matched++;
          });
          if (matched === parts.length) score += 3.6;
          else if (matched >= 2) score += 2.2;
        }
      });
      return { intent: intent, score: score };
    }).sort(function (a, b) { return b.score - a.score; });
  }
  function remember(intentId) {
    lastIntent = intentId;
    if (intentId && state.askedIntents.indexOf(intentId) === -1)
      state.askedIntents.push(intentId);
  }
  /* One clause -> answer object (or null when nothing matches). */
  function singleAnswer(q) {
    /* --- Real in-chat actions (v4) --- */
    var phoneOnly = extractPhone(q);
    if (phoneOnly && (state.awaitingPhone || q.split(" ").length <= 2 ||
        has(q, ["پیگیری", "سفارش", "موبایل", "شماره"])))
      return trackByPhone(phoneOnly);
    var couponMatch = q.match(/\b(demo10|ava15|tabriz20)\b/i) ||
                      q.match(/کد\s+([a-z0-9]{3,})/i);
    if (couponMatch && has(q, ["اعمال", "بزن", "استفاده", "فعال", "apply"])) {
      var code = couponMatch[1].toUpperCase();
      state.stage = "cart";
      return { intent: "apply-coupon",
        text: "در حال بررسی و اعمال کد " + code + "… 🎟️",
        pendingAction: { type: "apply_coupon", code: code },
        chips: ["سبد خرید", "هزینه ارسال چقدر است؟", "پیگیری سفارش"] };
    }
    if (has(q, ["به سبد اضافه", "اضافه کن به سبد", "بنداز تو سبد", "بندازش تو سبد",
                "سبد خرید اضافه", "add to cart"]) ||
        (has(q, ["اضافه کن", "اضافه‌اش کن"]) && (findProduct(q) || state.lastProduct))) {
      var target = findProduct(q) || state.lastProduct;
      if (!target)
        return { intent: "add-to-cart",
          text: "کدام محصول را به سبد اضافه کنم؟ نامش را بنویسید؛ مثلاً «هدفون را به سبد اضافه کن». 🛒",
          chips: ["ارزان‌ترین محصول چیست؟", "پیشنهاد ویژه"] };
      var qtyAdd = parseQuantity(q) || 1;
      state.lastProduct = target; state.stage = "cart";
      return { intent: "add-to-cart",
        text: "در حال افزودن «" + target.name + "» به سبد خرید… 🛒",
        pendingAction: { type: "add_to_cart", productId: target.id,
                         productName: target.name, quantity: qtyAdd },
        chips: ["کد DEMO10 را اعمال کن", "سبد خرید", "هزینه ارسال چقدر است؟"] };
    }
    /* Quantity follow-up on the remembered product: «دو تاش چقدر می\u200cشود؟» */
    var qty = parseQuantity(q);
    if (qty && state.lastProduct && state.lastProduct.price &&
        has(q, ["چقدر", "قیمت", "مجموع", "می شود", "میشه", "بخرم", "تا"])) {
      var p = state.lastProduct, total = p.price * qty;
      var ship = total >= cfg.freeThreshold ? 0 : cfg.shippingFee;
      return { intent: "quantity",
        text: faNum(qty) + " عدد «" + p.name + "» می\u200cشود " + money(total) +
          (ship ? "؛ با هزینهٔ ارسال " + money(total + ship) + " (ارسال " + SHIP + ")."
                : " و چون بالای " + FREE + " است، ارسالش رایگان است. 🚚") +
          "\nبا کد DEMO10 هم " + money(Math.round(total * 0.9)) + " می\u200cشود (بدون ارسال).",
        card: { title: "محاسبهٔ خرید", badge: faNum(qty) + " عدد",
                rows: [["جمع کالا", money(total)],
                       ["ارسال", ship ? money(ship) : "رایگان"],
                       ["با کد DEMO10", money(Math.round(total * 0.9))]] },
        actions: [{ label: "سبد خرید", href: cfg.cart }, { label: "کپی کد DEMO10", copy: "DEMO10" }] };
    }
    /* Budget phrasing without the word بودجه: «تا دو میلیون چی داری؟» */
    if ((parseAmountFa(q) && has(q, ["تا", "زیر", "حداکثر", "سقف", "بودجه"])) ||
        (detectCategory(q) && has(q, ["پیشنهاد", "چی داری", "چی دارید", "می خواهم", "دنبال"]))) {
      var br = recommendAnswer(q); br.intent = "budget"; return br;
    }
    var scored = scoreIntents(q), best = scored[0], second = scored[1];
    if (best && best.score >= 2) {
      /* Clarification: two strong, close intents in one short clause. */
      var social = ["greeting", "thanks", "bye"];
      if (second && second.score >= 2 && second.score >= best.score * 0.8 &&
          q.split(" ").length <= 6 && social.indexOf(best.intent.id) === -1 &&
          social.indexOf(second.intent.id) === -1 &&
          INTENT_LABELS[best.intent.id] && INTENT_LABELS[second.intent.id] &&
          best.intent.id !== second.intent.id) {
        return { intent: "clarify", clarify: true,
          text: "برای اینکه دقیق جواب بدهم: منظورتان «" + INTENT_LABELS[best.intent.id][0] +
                "» است یا «" + INTENT_LABELS[second.intent.id][0] + "»؟ 🤔",
          chips: [INTENT_LABELS[best.intent.id][1], INTENT_LABELS[second.intent.id][1]] };
      }
      var r = best.intent.reply(q); r.intent = best.intent.id; return r;
    }
    var fu = followUp(q);
    if (fu) { var fr = fu.reply(q); fr.intent = fu.id; return fr; }
    var prod = findProduct(q);
    if (prod) { var pr = productAnswer(prod); pr.intent = "product"; return pr; }
    return null;
  }
  function fallbackAnswer() {
    fallbackCount++;
    state.stage = "support";
    var tips = [
      "مطمئن نیستم درست فهمیده باشم. 🤔 می\u200cتوانید سؤال را کوتاه\u200cتر بپرسید؛ مثلاً «هزینه ارسال؟» یا «کد تخفیف؟»",
      "هنوز جواب دقیقی برای این سؤال ندارم. موضوع\u200cهای زیر را بلدم؛ یکی را انتخاب کنید یا نام محصولی را بنویسید:",
      "برای این مورد پاسخ آماده\u200cای ندارم؛ اگر مایل باشید خلاصهٔ گفت\u200cوگو را برای پشتیبانی انسانی آماده می\u200cکنم:"
    ];
    return { intent: "fallback",
      text: tips[Math.min(fallbackCount - 1, tips.length - 1)],
      chips: fallbackCount >= 3
        ? ["صحبت با پشتیبانی انسانی"].concat(DEFAULT_CHIPS.slice(0, 4)) : DEFAULT_CHIPS };
  }
  function splitClauses(rawText) {
    /* Long / multi-question messages: split on punctuation first, then on
       Persian connectors, keeping every part (nothing silently dropped). */
    var byPunct = String(rawText).split(/[؟?!.؛;\n]+/);
    var clauses = [];
    byPunct.forEach(function (part) {
      var normalized = expandSynonyms(normalize(part));
      normalized.split(/\s+(?:و هم|همچنین|راستی|ضمنا|بعدش|و)\s+/).forEach(function (c) {
        c = c.trim();
        if (c.split(" ").length >= 2 || extractPhone(c)) clauses.push(c);
      });
    });
    return clauses;
  }
  function answer(raw) {
    var rawText = String(raw || "").slice(0, 4000);
    var q0 = normalize(rawText);
    if (!q0) {
      if (/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(rawText))
        return { intent: "emoji",
          text: /😡|😠|👎/.test(rawText)
            ? "متأسفم که تجربه\u200cتان خوب نبوده 🙏 موضوع را بنویسید (مثلاً بازگشت کالا یا پیگیری سفارش) تا سریع راهنمایی کنم؛ یا «پشتیبانی انسانی» را بزنید."
            : "😊 ممنون! سؤالی دربارهٔ خرید، ارسال، تخفیف یا بازگشت کالا دارید؟ بنویسید یا یکی از گزینه\u200cها را انتخاب کنید.",
          chips: DEFAULT_CHIPS };
      return { intent: "empty", text: "سؤالتان را بنویسید تا کمک کنم. 😊", chips: DEFAULT_CHIPS };
    }
    state.lastUserText = rawText.trim();
    var q = expandSynonyms(q0);
    detectPreferences(q);
    var clauses = splitClauses(rawText);
    if (clauses.length >= 2) {
      var parts = [], unansweredParts = [], seen = {};
      clauses.forEach(function (c) {
        var r = singleAnswer(c);
        if (r && !r.clarify && r.intent !== "fallback") {
          if (!seen[r.intent] || r.pendingAction) { parts.push(r); seen[r.intent] = true; }
        } else if (c.split(" ").length >= 3) {
          unansweredParts.push(c);
        }
      });
      if (parts.length >= 2 || (parts.length === 1 && unansweredParts.length)) {
        fallbackCount = 0;
        parts.forEach(function (r) { remember(r.intent); });
        var actions = [], chips = [], pending = [];
        parts.forEach(function (r) {
          (r.actions || []).forEach(function (a) {
            if (!actions.some(function (x) { return x.label === a.label; })) actions.push(a);
          });
          (r.chips || []).forEach(function (c) { if (chips.indexOf(c) === -1) chips.push(c); });
          if (r.pendingAction) pending.push(r.pendingAction);
        });
        var numbered = parts.map(function (r, i) {
          return faNum(i + 1) + ") " + r.text;
        });
        if (unansweredParts.length)
          numbered.push("❓ این بخش را متوجه نشدم: «" + unansweredParts.join("» و «") +
            "» — اگر کوتاه‌تر بپرسید یا «پشتیبانی انسانی» را بزنید، حتماً پیگیری می‌شود.");
        var firstCard = parts.filter(function (r) { return r.card; })[0];
        return { intent: parts.map(function (r) { return r.intent; }).join("+"),
          answered: unansweredParts.length === 0,
          text: (parts.length >= 2 ? "چند سؤال پرسیدید؛ یکی‌یکی جواب می‌دهم:\n" : "") +
                numbered.join("\n———\n"),
          card: firstCard && firstCard.card,
          actions: actions.slice(0, 4), pendingActions: pending,
          chips: chips.length ? chips.slice(0, 6) : DEFAULT_CHIPS };
      }
    }
    var res = singleAnswer(q);
    if (!res) {
      if (/^[a-z0-9 ]+$/.test(q) && q.replace(/\s/g, "").length >= 8 &&
          !/[aeiou]/.test(q.replace(/\s/g, "")))
        return { intent: "gibberish", answered: false,
          text: "این پیام را متوجه نشدم 🙏 اگر سؤال\u200cتان فارسی است همان را بنویسید؛ مثلاً «هزینه ارسال چقدر است؟» یا یکی از گزینه\u200cهای زیر را انتخاب کنید.",
          chips: DEFAULT_CHIPS };
      var fb = fallbackAnswer(); fb.answered = false; return fb;
    }
    if (!res.clarify) { remember(res.intent); fallbackCount = 0; }
    if (res.pendingAction) res.pendingActions = [res.pendingAction];
    return res;
  }

  /* ---------- Rendering ---------- */
  function scrollDown() { msgs.scrollTop = msgs.scrollHeight; }
  var statusEl = root.querySelector(".ava-support-head p");
  var statusOrig = statusEl ? statusEl.textContent : "";
  function setStatus(text) { if (statusEl) statusEl.textContent = text; }
  function timeNow() {
    try { return new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }); }
    catch (e) { return ""; }
  }
  function copyText(text, btn, doneLabel) {
    var done = function () { if (btn) btn.textContent = doneLabel || "کپی شد ✓"; };
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(text).then(done, function () { legacyCopy(text); done(); });
    else { legacyCopy(text); done(); }
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); ta.remove();
    } catch (e) { /* clipboard unavailable */ }
  }
  function renderCard(card) {
    var box = document.createElement("span");
    box.className = "ava-card";
    var head = document.createElement("span"); head.className = "ava-card-head";
    var title = document.createElement("b"); title.textContent = card.title;
    head.appendChild(title);
    if (card.badge) {
      var badge = document.createElement("i"); badge.textContent = card.badge;
      head.appendChild(badge);
    }
    box.appendChild(head);
    (card.rows || []).forEach(function (row) {
      var line = document.createElement("span"); line.className = "ava-card-row";
      var k = document.createElement("span"); k.textContent = row[0];
      var v = document.createElement("b"); v.textContent = row[1];
      line.appendChild(k); line.appendChild(v); box.appendChild(line);
    });
    return box;
  }
  function addMsg(text, who, actions, card) {
    var div = document.createElement("div");
    div.className = "ava-msg " + who;
    div.appendChild(document.createTextNode(text));
    if (card) div.appendChild(renderCard(card));
    if (actions && actions.length) {
      var box = document.createElement("span");
      box.className = "ava-actions";
      actions.forEach(function (a) {
        if (a.do) {
          var ab = document.createElement("button");
          ab.type = "button"; ab.textContent = a.label;
          ab.addEventListener("click", function () {
            ab.disabled = true;
            executeAction({ type: a.do, productId: a.productId,
                            productName: a.productName, quantity: a.quantity,
                            code: a.code, summary: a.summary, phone: a.phone })
              .then(function (result) {
                addMsg(result.text, "bot", result.actions, result.card);
                renderChips(result.chips);
                saveHistory();
              });
          });
          box.appendChild(ab);
        } else if (a.copy) {
          var b = document.createElement("button");
          b.type = "button"; b.textContent = a.label;
          b.addEventListener("click", function () {
            copyText(a.copy, b);
            if (window.avaToast) window.avaToast("کپی شد ✓");
          });
          box.appendChild(b);
        } else {
          var link = document.createElement("a");
          link.href = a.href; link.textContent = a.label;
          /* Static demo: cart is a drawer, not a page. */
          if (a.href === "#cart" && typeof window.openCart === "function") {
            link.addEventListener("click", function (ev) {
              ev.preventDefault(); closeChat(false); window.openCart();
            });
          }
          box.appendChild(link);
        }
      });
      div.appendChild(box);
    }
    var meta = document.createElement("span");
    meta.className = "ava-meta";
    meta.textContent = timeNow() + (who === "user" ? " · ✓ ارسال شد" : "");
    div.appendChild(meta);
    msgs.appendChild(div);
    scrollDown();
    return div;
  }
  function stageChips() {
    /* Smart quick replies follow the conversation stage. */
    if (state.awaitingPhone) return ["09120000000", "کد سفارشم را گم کرده‌ام"];
    switch (state.stage) {
      case "browsing": return ["همین را به سبد اضافه کن", "ارزان‌ترش را داری؟",
                               "کد DEMO10 را اعمال کن", "چی یادت مونده؟"];
      case "cart": return ["کد AVA15 را اعمال کن", "سبد خرید",
                           "هزینه ارسال چقدر است؟", "چطور خرید کنم؟"];
      case "tracking": return ["پیگیری سفارش", "سفارشم کی می‌رسد؟",
                               "صحبت با پشتیبانی انسانی"];
      case "support": return ["صحبت با پشتیبانی انسانی", "گزارش سؤال‌ها", "کمک"];
      default: return DEFAULT_CHIPS;
    }
  }
  function renderChips(list) {
    chipsBox.innerHTML = "";
    var items = (list || stageChips()).slice();
    stageChips().forEach(function (c) {
      if (items.indexOf(c) === -1 && items.length < 7) items.push(c);
    });
    /* Dynamic chips: drop already-asked ones, offer a human when stuck. */
    var fresh = items.filter(function (c) {
      return state.askedQuestions.indexOf(normalize(c)) === -1;
    });
    if (fresh.length >= 2) items = fresh;
    if ((fallbackCount > 0 || state.turnCount >= 4) &&
        items.indexOf("صحبت با پشتیبانی انسانی") === -1)
      items = items.slice(0, 6).concat(["صحبت با پشتیبانی انسانی"]);
    items.slice(0, 7).forEach(function (label) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "ava-chip"; b.textContent = label;
      b.addEventListener("click", function () { ask(label); });
      chipsBox.appendChild(b);
    });
  }

  /* ---------- Real actions: Django endpoint or static window.avaShop ---------- */
  var DEMO_ORDERS = {
    "09120000000": [
      { code: "AVA-00012", status: "ارسال‌شده", total: 4930000, city: "تبریز",
        items: ["هدفون بی‌سیم نوا پرو ×۱"] },
      { code: "AVA-00007", status: "تحویل‌شده", total: 1065000, city: "تبریز",
        items: ["عسل طبیعی کوهستان ×۱"] }
    ],
    "09121111111": [
      { code: "AVA-00021", status: "در انتظار بررسی", total: 2850000, city: "تهران",
        items: ["کیف چرمی دست‌دوز آوا ×۱"] }
    ]
  };
  function cartCard(cart) {
    if (!cart) return null;
    var rows = (cart.items || []).map(function (i) {
      return [i.name + " ×" + faNum(i.quantity), money(i.line_total)];
    });
    rows.push(["جمع کالاها", money(cart.subtotal || 0)]);
    if (cart.discount) rows.push(["تخفیف " + (cart.coupon || ""), "− " + money(cart.discount)]);
    rows.push(["ارسال", cart.shipping ? money(cart.shipping) : "رایگان"]);
    rows.push(["مبلغ نهایی", money(cart.total || 0)]);
    return { title: "سبد خرید شما", badge: faNum(cart.count || 0) + " قلم", rows: rows };
  }
  function updateCartBadge(count) {
    state.cartCount = count || 0;
    document.querySelectorAll('a[href="' + cfg.cart + '"] .badge, #cartCount')
      .forEach(function (el) { el.textContent = faNum(count || 0); });
  }
  function formatActionResult(req, data) {
    if (req.type === "track_order") {
      var orders = (data && data.orders) || [];
      if (!orders.length)
        return { text: "برای شمارهٔ " + maskPhone(req.phone) +
            " سفارشی پیدا نکردم. 🤔 شماره را بررسی کنید؛ در دمو می‌توانید 09120000000 را امتحان کنید.",
          chips: ["پیگیری سفارش", "صحبت با پشتیبانی انسانی"] };
      state.orderCode = orders[0].code;
      return { text: "سفارش‌های شمارهٔ " + maskPhone(req.phone) + ": 📦\n" +
          orders.map(function (o) {
            return "• " + o.code + " — " + o.status + " — " + money(o.total) +
              (o.city ? " — " + o.city : "") +
              (o.items && o.items.length ? "\n  " + o.items.join("، ") : "");
          }).join("\n"),
        card: { title: "پیگیری سفارش", badge: orders[0].status,
                rows: orders.map(function (o) { return [o.code, o.status + " · " + money(o.total)]; }) },
        actions: [{ label: "کپی کد سفارش", copy: orders[0].code }],
        chips: ["سفارشم کی می‌رسد؟", "شرایط بازگشت کالا", "صحبت با پشتیبانی انسانی"] };
    }
    if (data && data.cart) updateCartBadge(data.cart.count);
    if (req.type === "apply_coupon" && data && data.ok) state.coupon = req.code;
    var ok = !!(data && data.ok);
    return { text: (data && data.message) ||
              (ok ? "انجام شد. ✅" : "انجام نشد؛ دوباره تلاش کنید."),
      card: data && data.cart ? cartCard(data.cart) : null,
      actions: ok && req.type !== "handoff"
        ? [{ label: "باز کردن سبد خرید", href: cfg.cart }] : [],
      chips: req.type === "handoff"
        ? ["هزینه ارسال چقدر است؟", "پیگیری سفارش"]
        : ["کد AVA15 را اعمال کن", "سبد خرید", "هزینه ارسال چقدر است؟"] };
  }
  function executeAction(req) {
    if (cfg.actionUrl && window.fetch) {
      var tokenEl = root.querySelector("[name=csrfmiddlewaretoken]");
      var payload = { action: req.type, product_id: req.productId || null,
        product_name: req.productName || "", quantity: req.quantity || 1,
        code: req.code || "", phone: req.phone || "", summary: req.summary || "" };
      return fetch(cfg.actionUrl, { method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json",
                   "X-CSRFToken": tokenEl ? tokenEl.value : "" },
        body: JSON.stringify(payload) })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (data) { return formatActionResult(req, data); })
        .catch(function () {
          return { text: "ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید. 🙏",
                   chips: stageChips() };
        });
    }
    /* Static demo bridge (window.avaShop from index.html), with fallbacks. */
    return Promise.resolve().then(function () {
      var shop = window.avaShop;
      if (req.type === "add_to_cart") {
        if (shop && shop.addToCart)
          return formatActionResult(req, shop.addToCart(req.productId, req.productName, req.quantity));
        var btn = document.querySelector('[data-add="' + req.productId + '"]');
        if (btn) { btn.click(); return { text: "«" + req.productName + "» به سبد خرید اضافه شد. 🛒",
          actions: [{ label: "باز کردن سبد خرید", href: cfg.cart }], chips: stageChips() }; }
        return { text: "این محصول را در ویترین پیدا نکردم. 🤔", chips: stageChips() };
      }
      if (req.type === "apply_coupon") {
        if (shop && shop.applyCoupon)
          return formatActionResult(req, shop.applyCoupon(req.code));
        return { text: "اعمال کد در این نسخه ممکن نیست.", chips: stageChips() };
      }
      if (req.type === "track_order") {
        var orders = (shop && shop.trackOrders && shop.trackOrders(req.phone)) ||
                     DEMO_ORDERS[req.phone] || [];
        return formatActionResult(req, { ok: true, orders: orders });
      }
      if (req.type === "handoff") {
        try {
          var queue = JSON.parse(localStorage.getItem("ava-support-handoffs") || "[]");
          queue.push({ summary: req.summary, at: new Date().toISOString() });
          localStorage.setItem("ava-support-handoffs", JSON.stringify(queue.slice(-20)));
        } catch (e) { /* private mode */ }
        return formatActionResult(req, { ok: true,
          message: "خلاصهٔ گفت‌وگو برای پشتیبانی انسانی ثبت شد (در همین مرورگر). 🙋" });
      }
      return { text: "این اقدام پشتیبانی نمی‌شود.", chips: stageChips() };
    });
  }
  function showRating() {
    if (state.ratingShown) return;
    state.ratingShown = true;
    var row = document.createElement("div");
    row.className = "ava-rating";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", "امتیاز رضایت از پشتیبانی");
    var label = document.createElement("span");
    label.textContent = "پاسخ\u200cها چقدر کمک\u200cتان کرد؟";
    row.appendChild(label);
    [1, 2, 3, 4, 5].forEach(function (n) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = "★";
      b.setAttribute("aria-label", "امتیاز " + n.toLocaleString("fa-IR") + " از ۵");
      b.addEventListener("click", function () { submitRating(n, row); });
      row.appendChild(b);
    });
    msgs.appendChild(row); scrollDown();
  }
  function submitRating(n, row) {
    try {
      localStorage.setItem("ava-support-rating",
        JSON.stringify({ rating: n, intent: lastIntent, at: new Date().toISOString() }));
    } catch (e) { /* private mode */ }
    if (cfg.feedbackUrl && window.fetch) {
      var tokenEl = root.querySelector("[name=csrfmiddlewaretoken]");
      fetch(cfg.feedbackUrl, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json",
                   "X-CSRFToken": tokenEl ? tokenEl.value : "" },
        body: JSON.stringify({ rating: n, intent: lastIntent || "" })
      }).catch(function () { /* rating already kept locally */ });
    }
    row.innerHTML = "";
    var thanks = document.createElement("span");
    thanks.textContent = n >= 4 ? "ممنون از امتیازتان! 🌿"
      : "ممنون که گفتید؛ برای جبران، پشتیبانی انسانی در خدمتم. 🙏";
    row.appendChild(thanks);
    if (n <= 2) renderChips(["صحبت با پشتیبانی انسانی", "شرایط بازگشت کالا", "تماس با پشتیبانی"]);
    scrollDown();
  }
  var busy = false;
  function ask(text) {
    text = String(text || "").trim();
    if (!text) { input.focus(); setStatus("سؤالتان را بنویسید…"); return; }
    if (busy) return;
    state.askedQuestions.push(normalize(text));
    var userMsg = addMsg(text, "user");
    input.value = "";
    busy = true; sendBtn.disabled = true;
    setStatus("در حال نوشتن…");
    var meta = userMsg.querySelector(".ava-meta");
    if (meta) meta.textContent = timeNow() + " · ✓✓ دیده شد";
    var typing = document.createElement("div");
    typing.className = "ava-typing";
    typing.setAttribute("role", "status");
    typing.setAttribute("aria-label", "پشتیبانی در حال نوشتن است");
    typing.innerHTML = "<i></i><i></i><i></i>";
    msgs.appendChild(typing); scrollDown();
    var delay = reduced ? 60 : Math.min(1100, 450 + text.length * 14);
    setTimeout(function () {
      typing.remove();
      var res = answer(text);
      state.turnCount++;
      var answered = res.answered !== false &&
        res.intent !== "fallback" && res.intent !== "gibberish" &&
        res.intent !== "empty";
      logQuestion(text, res.intent, answered);
      addMsg(res.text, "bot", res.actions, res.card);
      renderChips(res.chips);
      input.placeholder = state.awaitingPhone
        ? "شماره موبایل را بنویسید… مثلاً 09120000000"
        : "سؤالتان را بنویسید… مثلاً: هزینه ارسال؟";
      var pending = res.pendingActions || [];
      var chain = Promise.resolve();
      pending.forEach(function (req) {
        chain = chain.then(function () { return executeAction(req); })
          .then(function (result) {
            addMsg(result.text, "bot", result.actions, result.card);
            renderChips(result.chips);
          });
      });
      chain.then(function () {
        setStatus(statusOrig);
        busy = false; sendBtn.disabled = false;
        saveHistory();
        if (state.turnCount >= 3 || res.intent === "bye" || res.intent === "thanks")
          setTimeout(showRating, reduced ? 0 : 500);
      });
    }, delay);
  }

  /* ---------- History (session only) ---------- */
  function saveHistory() {
    try {
      var items = [];
      msgs.querySelectorAll(".ava-msg").forEach(function (m) {
        items.push({ who: m.classList.contains("user") ? "user" : "bot",
                     text: m.childNodes[0] ? m.childNodes[0].textContent : m.textContent });
      });
      sessionStorage.setItem("ava-support-history", JSON.stringify(items.slice(-30)));
    } catch (e) { /* private mode etc. */ }
  }
  function restoreHistory() {
    try {
      var items = JSON.parse(sessionStorage.getItem("ava-support-history") || "[]");
      if (!items.length) return false;
      items.forEach(function (m) { addMsg(m.text, m.who); });
      return true;
    } catch (e) { return false; }
  }

  /* ---------- Open / close ---------- */
  var greeted = false;
  function openChat() {
    panel.hidden = false;
    requestAnimationFrame(function () { panel.classList.add("open"); });
    fab.setAttribute("aria-expanded", "true");
    fab.setAttribute("aria-label", "بستن چت پشتیبانی");
    if (!greeted) {
      greeted = true;
      if (!restoreHistory())
        addMsg("سلام! 👋 من پشتیبان خودکار آوا مارکت هستم — قاعده‌محور و بدون هوش مصنوعی (LLM)، اما می‌توانم واقعاً به سبد اضافه کنم، کد تخفیف اعمال کنم و سفارش را با شماره موبایل پیگیری کنم.\nچند سؤال را هم می‌توانید با هم بپرسید؛ یکی‌یکی جواب می‌دهم." +
          (preferencesText() ? "\nترجیحات قبلی‌تان یادم هست: " + preferencesText() : ""), "bot");
      renderChips(stageChips());
    }
    setTimeout(function () { input.focus(); }, reduced ? 0 : 180);
  }
  function closeChat(returnFocus) {
    panel.classList.remove("open");
    fab.setAttribute("aria-expanded", "false");
    fab.setAttribute("aria-label", "باز کردن چت پشتیبانی");
    setTimeout(function () { if (!panel.classList.contains("open")) panel.hidden = true; },
               reduced ? 0 : 270);
    if (returnFocus) fab.focus();
  }
  fab.addEventListener("click", function () {
    if (panel.classList.contains("open")) closeChat(false); else openChat();
  });
  closeBtn.addEventListener("click", function () { closeChat(true); });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && panel.classList.contains("open")) closeChat(true);
    /* Focus trap-ish: Tab cycles inside the open panel. */
    if (ev.key === "Tab" && panel.classList.contains("open")) {
      var focusables = Array.prototype.filter.call(
        panel.querySelectorAll("button, a[href], input"),
        function (el) { return !el.disabled && el.offsetParent !== null; });
      if (!focusables.length) return;
      var first = focusables[0], last = focusables[focusables.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
  });
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    ask(input.value);
  });
  /* Deep-link: #support opens the chat (footer/help links can use it). */
  if (location.hash === "#support" || location.hash === "#support-report") {
    openChat();
    if (location.hash === "#support-report")
      setTimeout(function () { ask("گزارش سؤال‌ها"); }, reduced ? 0 : 350);
  }
  /* Dark mode stays synced with the site theme toggle (html[data-theme]). */
  function syncTheme() {
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    root.classList.toggle("ava-dark", dark);
    root.setAttribute("data-ava-theme", dark ? "dark" : "light");
  }
  syncTheme();
  if (window.MutationObserver)
    new MutationObserver(syncTheme).observe(document.documentElement,
      { attributes: true, attributeFilter: ["data-theme"] });
  window.avaSupport = { open: openChat, close: closeChat, ask: ask,
                        normalize: normalize, answer: answer, state: state,
                        executeAction: executeAction, stageChips: stageChips,
                        logQuestion: logQuestion, readLog: readLog,
                        preferencesText: preferencesText, version: 4 };
})();
