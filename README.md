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
| 🔎 Discovery | Live search, category filter and sorting (price / rating / newest) |
| 👁️ Product view | Quick-view modal and full product detail pages |
| 🧺 Cart | Cart drawer/page with quantities, discount code `DEMO10`, free-shipping threshold logic |
| ❤️ Wishlist | Separate wishlist page — add/remove favorites, move items to cart |
| ⭐ Special offers | Separate special-offers page with discounted products, sorted by discount |
| ✅ Checkout | Validated checkout form (Iranian mobile number) with order confirmation |
| 🛠️ Admin | Django admin for products, orders and order items |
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


**12 Django tests** cover the catalogue, cart, checkout validation, wishlist, special offers and page rendering — all passing, and run in CI on every push.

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
        └── tests.py            # 12 tests
```

## Author

**Amir Mahdi Zeynali** — AI & Computer Vision Developer · Tabriz, Iran

[GitHub](https://github.com/amirmzvj) · [LinkedIn](https://www.linkedin.com/in/amir-mahdi-zeynali) · [ML Portfolio](https://github.com/amirmzvj/amir-mahdi-zeynali-machine-learning-portfolio-)

## License

MIT — see [LICENSE](LICENSE).
