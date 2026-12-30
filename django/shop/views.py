import json
import re

from django.contrib import messages
from django.contrib.admin.views.decorators import staff_member_required
from django.db import transaction
from django.db.models import Count, Q
from django.http import JsonResponse
from django.templatetags.static import static
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST

from . import cart as cart_lib
from .forms import CheckoutForm
from .models import Order, OrderItem, Product, SupportHandoff, SupportQuestionLog

SORTS = {
    "newest": "-created_at",
    "price-asc": "price",
    "price-desc": "-price",
    "rating": "-rating",
    "name": "name",
}


def _wishlist_ids(request):
    return [int(i) for i in request.session.get("wishlist", [])]


def _ctx(request, **extra):
    ids = _wishlist_ids(request)
    return {"cart_count": cart_lib.count(request.session),
            "wishlist_ids": ids, "wishlist_count": len(ids), **extra}


def wishlist_view(request):
    products = Product.objects.filter(pk__in=_wishlist_ids(request))
    return render(request, "shop/wishlist.html", _ctx(request, products=products))


@require_POST
def wishlist_toggle(request, product_id):
    get_object_or_404(Product, pk=product_id)
    ids = _wishlist_ids(request)
    if product_id in ids:
        ids.remove(product_id)
        messages.success(request, "از علاقه‌مندی‌ها حذف شد.")
    else:
        ids.append(product_id)
        messages.success(request, "به علاقه‌مندی‌ها اضافه شد.")
    request.session["wishlist"] = ids
    request.session.modified = True
    return redirect(request.POST.get("next") or "shop:wishlist")


def special_offers(request):
    products = [p for p in Product.objects.all() if p.discount_percent]
    products.sort(key=lambda p: p.discount_percent, reverse=True)
    return render(request, "shop/special_offers.html", _ctx(request, products=products))


CATEGORY_META = {
    "home": ("🏠", "linear-gradient(140deg,#ffe2a8,#f6c9ae)"),
    "beauty": ("🌸", "linear-gradient(140deg,#f9d5e5,#f3b8c6)"),
    "digital": ("🎧", "linear-gradient(140deg,#d8dec4,#aeb98a)"),
    "food": ("🍯", "linear-gradient(140deg,#ffe9b8,#f2c879)"),
    "fashion": ("🧣", "linear-gradient(140deg,#f0c9ae,#d99a76)"),
}
ART = {
    "home": ("#ffe2a8", "#f6d9c9"), "beauty": ("#f9d5e5", "#f6d9c9"),
    "digital": ("#dfe5cc", "#cfd8ae"), "food": ("#ffe9b8", "#f6d9a8"),
    "fashion": ("#f3d7bd", "#e8b48f"),
}


def _search_index():
    return [{
        "name": p.name, "category": p.category,
        "category_label": p.get_category_display(),
        "price": p.price, "rating": float(p.rating),
        "discount": p.discount_percent, "icon": p.icon, "image": static(p.image_static),
        "in_stock": p.in_stock, "description": p.description,
        "url": p.get_absolute_url(),
    } for p in Product.objects.all()]


def product_list(request):
    products = Product.objects.all()
    q = request.GET.get("q", "").strip()
    category = request.GET.get("category", "")
    sort = request.GET.get("sort", "newest")
    if q:
        products = products.filter(Q(name__icontains=q) | Q(description__icontains=q))
    if category in Product.Category.values:
        products = products.filter(category=category)
    products = list(products.order_by(SORTS.get(sort, "-created_at")))
    all_products = list(Product.objects.all())
    counts = {value: 0 for value in Product.Category.values}
    for p in all_products:
        counts[p.category] = counts.get(p.category, 0) + 1
        p.art1, p.art2 = ART.get(p.category, ART["home"])
    featured = [p for p in all_products if p.featured][:4]
    avg_rating = (sum(float(p.rating) for p in all_products) / len(all_products)
                  if all_products else 0)
    return render(request, "shop/list.html", _ctx(
        request,
        products=products,
        categories=Product.Category.choices,
        category_tiles=[{
            "value": value, "label": label, "count": counts.get(value, 0),
            "icon": CATEGORY_META[value][0], "bg": CATEGORY_META[value][1],
        } for value, label in Product.Category.choices],
        q=q,
        category=category,
        sort=sort,
        featured=featured,
        search_index=_search_index(),
        total_products=len(all_products),
        discounted_count=sum(1 for p in all_products if p.discount_percent),
        avg_rating=f"{avg_rating:.1f}",
    ))


def product_detail(request, slug):
    product = get_object_or_404(Product, slug=slug)
    related = Product.objects.filter(category=product.category).exclude(pk=product.pk)[:4]
    return render(request, "shop/detail.html", _ctx(request, product=product, related=related))


@require_POST
def cart_add(request, product_id):
    product = get_object_or_404(Product, pk=product_id)
    if not product.in_stock:
        messages.error(request, "این محصول ناموجود است.")
        return redirect(product.get_absolute_url())
    try:
        quantity = int(request.POST.get("quantity", 1))
    except ValueError:
        quantity = 1
    cart_lib.add(request.session, product.pk, max(1, quantity))
    messages.success(request, f"«{product.name}» به سبد خرید اضافه شد.")
    return redirect("shop:cart")


@require_POST
def cart_remove(request, product_id):
    cart_lib.remove(request.session, product_id)
    return redirect("shop:cart")


@require_POST
def cart_update(request, product_id):
    try:
        quantity = int(request.POST.get("quantity", 1))
    except ValueError:
        quantity = 1
    cart_lib.set_quantity(request.session, product_id, quantity)
    return redirect("shop:cart")


def cart_view(request):
    if request.method == "POST":  # apply coupon
        code = request.POST.get("coupon", "").strip().upper()
        if code in cart_lib.COUPONS:
            request.session["coupon"] = code
            messages.success(request, f"کد تخفیف {round(cart_lib.COUPONS[code] * 100)}٪ اعمال شد.")
        else:
            request.session.pop("coupon", None)
            messages.error(request, "کد تخفیف معتبر نیست.")
        return redirect("shop:cart")
    return render(request, "shop/cart.html", _ctx(request, cart=cart_lib.summary(request.session)))


def checkout(request):
    summary = cart_lib.summary(request.session)
    if not summary["items"]:
        messages.error(request, "سبد خرید خالی است.")
        return redirect("shop:list")
    form = CheckoutForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        with transaction.atomic():
            order = Order.objects.create(
                **form.cleaned_data,
                subtotal=summary["subtotal"],
                discount=summary["discount"],
                shipping=summary["shipping"],
                total=summary["total"],
            )
            for item in summary["items"]:
                OrderItem.objects.create(
                    order=order,
                    product=item["product"],
                    name=item["product"].name,
                    price=item["product"].price,
                    quantity=item["quantity"],
                )
                product = item["product"]
                product.stock = max(0, product.stock - item["quantity"])
                product.save(update_fields=["stock"])
        cart_lib.clear(request.session)
        return redirect("shop:success", order_id=order.pk)
    return render(request, "shop/checkout.html", _ctx(request, form=form, cart=summary))


def checkout_success(request, order_id):
    order = get_object_or_404(Order.objects.prefetch_related("items"), pk=order_id)
    return render(request, "shop/success.html", _ctx(request, order=order))


@require_POST
def support_feedback(request):
    """Store a support-chat satisfaction rating (1-5) in the session.

    Demo-only: no model/migration; the widget also keeps the rating in
    localStorage, and the static version works without this endpoint.
    """
    try:
        data = json.loads(request.body.decode("utf-8") or "{}")
        rating = int(data.get("rating"))
    except (ValueError, TypeError, UnicodeDecodeError):
        return JsonResponse({"ok": False, "error": "invalid rating"}, status=400)
    if rating < 1 or rating > 5:
        return JsonResponse({"ok": False, "error": "invalid rating"}, status=400)
    entry = {"rating": rating, "intent": str(data.get("intent") or "")[:60]}
    feedback = request.session.get("support_feedback", [])
    feedback.append(entry)
    request.session["support_feedback"] = feedback[-20:]
    request.session.modified = True
    return JsonResponse({"ok": True, "rating": rating})


# ---------------------------------------------------------------------------
# Support chat v4: real in-chat actions, question logging, human handoff.
# The bot is honest rule-based software (no LLM); these endpoints only do
# deterministic shop operations and store masked logs for the report view.
# ---------------------------------------------------------------------------

_FA_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")


def _json_body(request):
    try:
        data = json.loads(request.body.decode("utf-8") or "{}")
    except (ValueError, UnicodeDecodeError):
        return None
    return data if isinstance(data, dict) else None


def _mask_phones(text):
    """Mask Iranian mobile numbers before anything is logged/stored."""
    text = str(text or "").translate(_FA_DIGITS)
    return re.sub(r"09\d{9}", lambda m: m.group(0)[:4] + "***" + m.group(0)[-2:], text)


def _cart_payload(request):
    summary = cart_lib.summary(request.session)
    return {
        "count": summary["count"], "subtotal": summary["subtotal"],
        "discount": summary["discount"], "shipping": summary["shipping"],
        "total": summary["total"], "coupon": summary["coupon"],
        "coupon_rate": summary["coupon_rate"],
        "items": [{"name": i["product"].name, "quantity": i["quantity"],
                   "price": i["product"].price, "line_total": i["line_total"]}
                  for i in summary["items"]],
    }


@require_POST
def support_action(request):
    """Execute one chat action: add_to_cart / apply_coupon / track_order /
    log_question / handoff. Returns JSON the widget renders as a card."""
    data = _json_body(request)
    if data is None:
        return JsonResponse({"ok": False, "error": "invalid json"}, status=400)
    action = str(data.get("action") or "")

    if action == "add_to_cart":
        product = None
        pid = data.get("product_id")
        if pid:
            product = Product.objects.filter(pk=pid).first()
        if product is None and data.get("product_name"):
            product = Product.objects.filter(
                name__icontains=str(data["product_name"]).strip()).first()
        if product is None:
            return JsonResponse({"ok": False, "message": "این محصول را پیدا نکردم؛ نام دقیق‌ترش را بنویسید."}, status=404)
        if not product.in_stock:
            return JsonResponse({"ok": False, "message": f"«{product.name}» فعلاً ناموجود است."}, status=409)
        try:
            quantity = max(1, min(10, int(data.get("quantity") or 1)))
        except (TypeError, ValueError):
            quantity = 1
        cart_lib.add(request.session, product.pk, quantity)
        return JsonResponse({"ok": True, "action": action,
                             "message": f"«{product.name}» ×{quantity} به سبد خرید اضافه شد. 🛒",
                             "product": {"id": product.pk, "name": product.name,
                                         "price": product.price},
                             "cart": _cart_payload(request)})

    if action == "apply_coupon":
        code = str(data.get("code") or "").strip().upper()
        if code not in cart_lib.COUPONS:
            return JsonResponse({"ok": False, "action": action,
                                 "message": "این کد تخفیف معتبر نیست. کدهای نمایشی: DEMO10 (۱۰٪)، AVA15 (۱۵٪)، TABRIZ20 (۲۰٪).",
                                 "cart": _cart_payload(request)}, status=400)
        request.session["coupon"] = code
        request.session.modified = True
        rate = round(cart_lib.COUPONS[code] * 100)
        return JsonResponse({"ok": True, "action": action,
                             "message": "کد %s اعمال شد؛ %s٪ از جمع سبد کم می‌شود. 🎉" % (code, str(rate).translate(str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹"))),
                             "cart": _cart_payload(request)})

    if action == "track_order":
        phone = re.sub(r"[^0-9]", "", str(data.get("phone") or "").translate(_FA_DIGITS))
        if phone.startswith("98") and len(phone) == 12:
            phone = "0" + phone[2:]
        if not re.fullmatch(r"09\d{9}", phone):
            return JsonResponse({"ok": False, "action": action,
                                 "message": "شماره موبایل معتبر نیست؛ مثل 09120000000 وارد کنید."}, status=400)
        orders = (Order.objects.filter(phone=phone)
                  .prefetch_related("items").order_by("-created_at")[:5])
        return JsonResponse({"ok": True, "action": action,
                             "phone_masked": _mask_phones(phone),
                             "orders": [{
                                 "code": o.code, "status": o.get_status_display(),
                                 "status_key": o.status, "total": o.total,
                                 "city": o.city,
                                 "created_at": o.created_at.strftime("%Y-%m-%d %H:%M"),
                                 "items": [f"{i.name} ×{i.quantity}" for i in o.items.all()],
                             } for o in orders]})

    if action == "log_question":
        question = _mask_phones(data.get("question"))[:1000].strip()
        if not question:
            return JsonResponse({"ok": False, "error": "empty question"}, status=400)
        SupportQuestionLog.objects.create(
            question=question,
            intent=str(data.get("intent") or "")[:80],
            answered=bool(data.get("answered", True)),
        )
        return JsonResponse({"ok": True, "action": action})

    if action == "handoff":
        summary = _mask_phones(data.get("summary"))[:4000].strip()
        if not summary:
            return JsonResponse({"ok": False, "error": "empty summary"}, status=400)
        handoff = SupportHandoff.objects.create(summary=summary)
        return JsonResponse({"ok": True, "action": action, "handoff_id": handoff.pk,
                             "message": "خلاصهٔ گفت‌وگو برای پشتیبانی انسانی ثبت شد. 🙋"})

    return JsonResponse({"ok": False, "error": "unknown action"}, status=400)


@staff_member_required
def support_report(request):
    """Behind-the-scenes report: logged questions, unanswered ones, handoffs."""
    logs = SupportQuestionLog.objects.all()
    return render(request, "shop/support_report.html", _ctx(
        request,
        total_questions=logs.count(),
        unanswered_count=logs.filter(answered=False).count(),
        unanswered=logs.filter(answered=False)[:30],
        recent=logs[:30],
        top_intents=(logs.exclude(intent="").values("intent")
                     .annotate(n=Count("id")).order_by("-n")[:10]),
        handoffs=SupportHandoff.objects.all()[:20],
    ))
