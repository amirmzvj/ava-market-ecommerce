# 🛍️ Ava Market — Persian E-commerce Website

### آوا مارکت · فروشگاه اینترنتی فارسی (راست‌چین)

[![CI](https://github.com/amirmzvj/ava-market-ecommerce/actions/workflows/ci.yml/badge.svg)](https://github.com/amirmzvj/ava-market-ecommerce/actions/workflows/ci.yml)
![Django](https://img.shields.io/badge/Django-5.x-092E20?logo=django&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)
[![Live Demo](https://img.shields.io/badge/Live-Demo-brightgreen)](https://amirmzvj.github.io/ava-market-ecommerce/)


> ## 🌐 [**Open the live website →**](https://amirmzvj.github.io/ava-market-ecommerce/)
>
> 💻 Source code: https://github.com/amirmzvj/ava-market-ecommerce

A complete Persian RTL e-commerce website with a warm cream/terracotta editorial design, built twice in one repo: a self-contained **HTML / CSS / JavaScript** live version and a full **Django** backend with the same design, real models, session cart, admin panel and tests. Built by **Amir Mahdi Zeynali**.

> **Honest note:** this is a portfolio demo project. The brand, products and data are fictional and no real orders or payments are processed.

## Features

| Area | What it does |
|---|---|
| 🛒 Catalogue | 15 products with inline SVG artwork, prices in تومان, ratings and stock |
| 🔎 Discovery | Live Persian search with suggestion dropdown (thumbnail, category, price, highlight), Persian/Arabic + digit normalization, recent & popular searches, instant grid filtering, category tiles, price-range and discounted-only filters, sorting (price / rating / discount / newest), result count, empty state with suggestions, full keyboard navigation (↑ ↓ Enter Esc) — in both versions |
| 👁️ Product view | Quick-view modal and full product detail pages |
| 🧺 Cart | Cart drawer/page with quantities, discount code `DEMO10`, free-shipping threshold logic |
| ❤️ Wishlist | Separate wishlist page — add/remove favorites, move items to cart |
| ⭐ Special offers | Separate special-offers page with discounted products, sorted by discount |
| ✅ Checkout | Validated checkout form (Iranian mobile number) with order confirmation |
| 🛠️ Admin | Django admin for products, orders and order items |
| 💬 Support chat v4 | Honestly-labelled **rule-based** Persian support widget (offline, no LLM/API) in both versions: strong typo tolerance (Damerau + phonetic folding), Tehrani/Tabrizi colloquial slang, long multi-question messages answered part by part, remembered budget/category preferences, **real in-chat actions** (add to cart, validated coupons DEMO10/AVA15/TABRIZ20, order tracking by mobile — Django real `Order` lookup + seeded demo orders, static demo orders), stage-aware quick-reply chips, dark mode synced with the site, question/unanswered logging (Django server-side + staff report at `/support/report/`; static localStorage + in-chat report), human-handoff summary — accessible (ARIA, Esc to close), RTL, reduced-motion aware |
| ✨ Polish | Showcase redesign: mesh-gradient hero with glassmorphism, floating product chips and stats, gradient category tiles, promo banner, testimonials, brand marquee, rich footer, dark mode (persisted), scroll-progress bar, back-to-top, reveal-on-scroll, card hover lift/zoom, toast notifications, local Vazirmatn font in the Django version, reduced-motion support |
| 📱 Design | Fully responsive Persian RTL layout, SEO/OpenGraph meta, ARIA basics, no external images |

## Pages & routes

**Static live version** (single-page, hash routing):

| Page | Route |
|---|---|
| Home / catalogue | [`/`](https://amirmzvj.github.io/ava-market-ecommerce/) |
| Wishlist | [`/#wishlist`](https://amirmzvj.github.io/ava-market-ecommerce/#wishlist) |
| Special offers | [`/#special-offers`](https://amirmzvj.github.io/ava-market-ecommerce/#special-offers) |

**Django version:**

| Page | Route |
|---|---|
| Product list | `/` |
| Product detail | `/product/<slug>/` |
| Wishlist | `/wishlist/` |
| Special offers | `/special-offers/` |
| Cart | `/cart/` |
| Checkout | `/checkout/` |
| Order success | `/order/<id>/success/` |
| Admin | `/admin/` |

## Architecture

| Version | Where | Stack | Purpose |
|---|---|---|---|
| Static live site | `index.html` (repo root) | HTML5 · CSS3 · vanilla JavaScript | Public demo on GitHub Pages, zero dependencies |
| Django backend | `django/` | Django 5 · Python · SQLite · Django templates | Runnable full-stack version: `Product` / `Order` / `OrderItem` models, session cart & wishlist, forms with validation, migrations, seed command, admin, tests |

Both versions share the same visual design and feature set; the Django version persists orders in a database instead of browser state.

## Tech stack

Django 5 · Python 3.12 · HTML5 · CSS3 · JavaScript · SQLite · GitHub Pages · GitHub Actions

## Quick start

### Static live version (HTML / CSS / JavaScript)

No build step and no dependencies — open `index.html` in a browser, or serve it:

```bash
python -m http.server 8000
# then open http://127.0.0.1:8000/
```

### Django version (full backend)

```bash
cd django
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo       # seeds 15 products (idempotent)
python manage.py runserver
```

Open http://127.0.0.1:8000/ — admin panel at `/admin/` after `python manage.py createsuperuser`.

### Tests

```bash
cd django
python manage.py test
```


**30 Django tests** cover the catalogue, cart, checkout validation, wishlist, special offers, page rendering, the support-chat widget and its real actions (add-to-cart, coupons, tracking by mobile, logging, handoff, report) — all passing, and run in CI on every push.

## Project structure

```
.
├── index.html                  # static live site (GitHub Pages)
├── README.md
├── LICENSE                     # MIT
├── .gitignore
└── django/
    ├── manage.py
    ├── requirements.txt        # Django>=5,<6
    ├── config/                 # settings, urls, wsgi/asgi
    ├── templates/base.html
    └── shop/
        ├── models.py           # Product, Order, OrderItem
        ├── views.py / urls.py / forms.py / cart.py
        ├── admin.py
        ├── templates/shop/     # list, detail, cart, checkout, wishlist, special_offers, success
        ├── static/shop/        # css + js
        ├── management/commands/seed_demo.py
        ├── migrations/
        └── tests.py            # 13 tests
```

## Author

**Amir Mahdi Zeynali** — AI & Computer Vision Developer · Tabriz, Iran

[GitHub](https://github.com/amirmzvj) · [LinkedIn](https://www.linkedin.com/in/amir-mahdi-zeynali) · [ML Portfolio](https://github.com/amirmzvj/amir-mahdi-zeynali-machine-learning-portfolio-)

## License

MIT — see [LICENSE](LICENSE).

## عکس‌های محصول

عکس‌های واقعی محصول‌ها و هیرو از منابع عمومی وب گردآوری و به‌صورت محلی (آفلاین) در پروژه ذخیره شده‌اند؛ منبع هر عکس:

- `lajevardi-teapot`: https://www.desertcart.no/products/448044521-
- `crystal-glasses`: https://images.auctionet.com/uploads/item_3092057_ae70fe3528.jpg
- `cinnamon-candle`: https://www.parfumvoorinhuis.nl/products/perfumed-natural-candle-300-gr-orange-cinnamon
- `argan-oil`: https://www.pinterest.com/ideas/argan-oil-photography/947940117484/
- `rose-soap`: https://hyggecrafters.de/10-soap-making-for-beginners-cold-process/
- `aloe-cream`: https://www.vecteezy.com/free-photos/aloe-vera-lotion
- `wireless-headphones`: https://cms.cloudinary.vpsvc.com/image/fetch/c_scale,dpr_3.0,f_auto,q_auto:best,w_816/https%3A%2F%2Frendering.documents.cimpress.io%2Fv1%2Fvistaprint-prod%2Fpreview%3Fwidth%3D1500%26scene%3Dhttps%253A%252F%252Fcdn.scenes.documents.cimpress.io%252Fv3%252Fassets%252F2f182b46-705e-4905-a5c9-3923e35e04b5%252Frevisions%252F8ae813ba-3429-466b-8b6a-605d8b7d7c36%252Fcontent
- `smart-watch`: https://www.suagenda.com/discover-the-best-smartwatch-for-huawei.html
- `powerbank-20000`: https://www.printzone.ae/corporate-gifts
- `mountain-honey`: https://es.vecteezy.com/foto/59280379-miel-con-panal-en-vaso-tarro
- `arabica-coffee`: https://www.neat-packaging.com//assets/images/products/gallery-coffee-design-1-china-manufacturer.jpg
- `saffron-1mesghal`: https://www.greenvalleyspices.com.au/shop/saffron-threads-1gm/
- `piyarom-dates`: https://d3ectyws4rj41r.cloudfront.net/prod_granville/82/dates.png
- `handwoven-scarf`: https://constantinus-handweaving.com/wp-content/uploads/2026/08/12-768x1024.png
- `leather-bag`: https://www.bmaistudio.com/
- `s-leather-bag`: https://www.pinterest.jp/pin/choice-cuts-industries-large-leather-tote-bag-in-butterscotch--382313455883114968/
- `s-headphones`: https://www.creativemarketingincentives.biz/rhino190/incentives
- `s-sneakers`: http://311.biz/items/doz6vjofZt3wOvj75dCoKJtet3-mV0yv0I7pNeZWMmfYv.html
- `s-watch`: https://static.vecteezy.com/system/resources/thumbnails/065/405/656/small_2x/wristwatch-with-leather-strap-on-white-background-free-photo.jpg
- `s-sunglasses`: https://www.behance.net/gallery/192763591/The-Collective-High-End-Retouch
- `s-perfume`: https://plusmood.com/25-spring-floral-perfume-ideas/
- `s-coat`: https://www.vecteezy.com/free-photos/plaid-skirt?page=2
- `s-keyboard`: https://www.globalsources.com/Mechanical-keyboard/keyboard-1209470078p.htm
- `s-speaker`: https://colladojohan13.github.io/interactive-store-woocommerce/index.html
- `s-silk-scarf`: https://thesimplyluxuriouslife.com/wp-content/uploads/2025/09/dqzQyt8JDfyps2syW5b71kOrGCgC9FIx-1.webp
- `s-backpack`: https://www.mopak.com/products/urban-daypack
- `s-earbuds`: https://www.rawpixel.com/image/2779720/free-photo-image-headphones-music-accessory
- `s-lamp`: https://www.orynthlight.com/products/ceramic-sculptural-table-lamp-with-textured
- `s-wallet`: https://www.uniquegiftcrafters.com/personalized-slim-wallet-fathers-day-gift-et1022283131?aid=120211230931600352&asid=120211230850310352&cid=120211230846010352&utm_medium=paid&utm_source=fb&utm_id=120211230846010352&utm_content=120211230931600352&utm_term=120211230850310352&utm_campaign=120211230846010352
- `s-smartwatch`: https://sotymarket.ru/200003803/33036474512
- `hero`: https://leonwebstudio.netlify.app/
