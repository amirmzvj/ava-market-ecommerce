from django.test import TestCase
from django.urls import reverse

from . import cart as cart_lib
from .models import Order, Product


def make_product(**kwargs):
    defaults = dict(category="home", name="محصول آزمایشی", slug="test-product",
                    price=500_000, stock=10, description="توضیح آزمایشی")
    defaults.update(kwargs)
    return Product.objects.create(**defaults)


class ShopListTests(TestCase):
    def setUp(self):
        self.p1 = make_product()
        self.p2 = make_product(name="قهوهٔ آزمایشی", slug="test-coffee", category="food", price=300_000)

    def test_list_ok(self):
        response = self.client.get(reverse("shop:list"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "محصول آزمایشی")

    def test_search_and_category_filter(self):
        response = self.client.get(reverse("shop:list"), {"q": "قهوه"})
        self.assertContains(response, "قهوهٔ آزمایشی")
        self.assertNotContains(response, "محصول آزمایشی")
        response = self.client.get(reverse("shop:list"), {"category": "home"})
        self.assertContains(response, "محصول آزمایشی")
        self.assertNotContains(response, "قهوهٔ آزمایشی")

    def test_sort_price_asc(self):
        response = self.client.get(reverse("shop:list"), {"sort": "price-asc"})
        products = list(response.context["products"])
        self.assertEqual([p.price for p in products], [300_000, 500_000])

    def test_detail_ok(self):
        response = self.client.get(self.p1.get_absolute_url())
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "توضیح آزمایشی")


class CartAndCheckoutTests(TestCase):
    def setUp(self):
        self.product = make_product(price=1_000_000)

    def test_cart_add_and_totals_with_coupon_and_shipping(self):
        self.client.post(reverse("shop:cart_add", args=[self.product.id]), {"quantity": 1})
        response = self.client.get(reverse("shop:cart"))
        cart = response.context["cart"]
        self.assertEqual(cart["subtotal"], 1_000_000)
        self.assertEqual(cart["shipping"], cart_lib.SHIPPING_FEE)  # below free threshold
        self.assertEqual(cart["total"], 1_000_000 + cart_lib.SHIPPING_FEE)

        self.client.post(reverse("shop:cart"), {"coupon": "DEMO10"})
        cart = self.client.get(reverse("shop:cart")).context["cart"]
        self.assertEqual(cart["discount"], 100_000)
        self.assertEqual(cart["total"], 900_000 + cart_lib.SHIPPING_FEE)

    def test_free_shipping_above_threshold(self):
        self.client.post(reverse("shop:cart_add", args=[self.product.id]), {"quantity": 2})
        cart = self.client.get(reverse("shop:cart")).context["cart"]
        self.assertEqual(cart["shipping"], 0)
        self.assertEqual(cart["total"], 2_000_000)

    def test_cart_update_and_remove(self):
        self.client.post(reverse("shop:cart_add", args=[self.product.id]), {"quantity": 1})
        self.client.post(reverse("shop:cart_update", args=[self.product.id]), {"quantity": 3})
        cart = self.client.get(reverse("shop:cart")).context["cart"]
        self.assertEqual(cart["count"], 3)
        self.client.post(reverse("shop:cart_remove", args=[self.product.id]))
        cart = self.client.get(reverse("shop:cart")).context["cart"]
        self.assertEqual(cart["items"], [])

    def test_checkout_creates_order_and_clears_cart(self):
        self.client.post(reverse("shop:cart_add", args=[self.product.id]), {"quantity": 2})
        response = self.client.post(reverse("shop:checkout"), {
            "name": "کاربر آزمایشی", "phone": "09123456789",
            "city": "تبریز", "address": "خیابان آزمایشی، پلاک ۱",
        })
        self.assertEqual(Order.objects.count(), 1)
        order = Order.objects.get()
        self.assertEqual(order.total, 2_000_000)
        self.assertEqual(order.items.count(), 1)
        self.assertEqual(order.items.get().quantity, 2)
        self.assertRedirects(response, reverse("shop:success", args=[order.id]))
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 8)
        cart = self.client.get(reverse("shop:cart")).context["cart"]
        self.assertEqual(cart["items"], [])

    def test_checkout_invalid_phone_rejected(self):
        self.client.post(reverse("shop:cart_add", args=[self.product.id]), {"quantity": 1})
        response = self.client.post(reverse("shop:checkout"), {
            "name": "کاربر", "phone": "123", "city": "تبریز", "address": "نشانی",
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Order.objects.count(), 0)


class WishlistAndOffersTests(TestCase):
    def setUp(self):
        self.p1 = make_product(old_price=1_000_000, price=500_000)
        self.p2 = make_product(name="بدون تخفیف", slug="no-off", price=300_000)

    def test_wishlist_page_empty_and_toggle(self):
        response = self.client.get(reverse("shop:wishlist"))
        self.assertContains(response, "هنوز محصولی")
        self.client.post(reverse("shop:wishlist_toggle", args=[self.p1.id]))
        response = self.client.get(reverse("shop:wishlist"))
        self.assertContains(response, "محصول آزمایشی")
        self.client.post(reverse("shop:wishlist_toggle", args=[self.p1.id]))
        response = self.client.get(reverse("shop:wishlist"))
        self.assertNotContains(response, "محصول آزمایشی")

    def test_special_offers_only_discounted(self):
        response = self.client.get(reverse("shop:special_offers"))
        self.assertContains(response, "محصول آزمایشی")
        self.assertNotContains(response, "بدون تخفیف")

    def test_no_demo_banner(self):
        response = self.client.get(reverse("shop:list"))
        self.assertNotContains(response, "خرید واقعی انجام نمی‌شود")


class SupportWidgetTests(TestCase):
    def test_support_chat_widget_on_home_and_cart(self):
        for url in (reverse("shop:list"), reverse("shop:cart")):
            response = self.client.get(url)
            self.assertContains(response, 'id="ava-support"')
            self.assertContains(response, "پشتیبانی آوا مارکت")
            self.assertContains(response, "shop/css/support-chat.css")
            self.assertContains(response, "shop/js/support-chat.js")
            self.assertContains(response, 'id="ava-progress"')
            self.assertContains(response, 'id="ava-to-top"')


class SearchAndShowcaseTests(TestCase):
    def setUp(self):
        make_product(old_price=1_000_000, featured=True)
        make_product(name="قهوهٔ آزمایشی", slug="test-coffee", category="food", price=300_000)

    def test_home_has_search_index_and_filters(self):
        response = self.client.get(reverse("shop:list"))
        self.assertContains(response, 'id="ava-search-input"')
        self.assertContains(response, 'id="ava-search-index"')
        self.assertContains(response, 'id="filter-off"')
        self.assertContains(response, 'id="filter-min"')
        self.assertContains(response, "shop/js/search.js")
        self.assertContains(response, "قهوهٔ آزمایشی")
        index = response.context["search_index"]
        self.assertEqual(len(index), 2)
        self.assertIn("خانه و آشپزخانه", [i["category_label"] for i in index])

    def test_home_showcase_sections(self):
        response = self.client.get(reverse("shop:list"))
        for text in ("دسته‌بندی‌ها", "محصول‌های ویژه", "حرف مشتری‌ها", "DEMO10"):
            self.assertContains(response, text)
        self.assertEqual(response.context["total_products"], 2)
        self.assertEqual(response.context["discounted_count"], 1)

class SupportFeedbackTests(TestCase):
    def test_feedback_endpoint_stores_rating_in_session(self):
        response = self.client.post(
            reverse("shop:support_feedback"),
            data='{"rating": 5, "intent": "shipping-cost"}',
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"ok": True, "rating": 5})
        self.assertEqual(self.client.session["support_feedback"],
                         [{"rating": 5, "intent": "shipping-cost"}])

    def test_feedback_endpoint_rejects_invalid_rating(self):
        for payload in ('{"rating": 9}', '{"rating": "x"}', "not-json"):
            response = self.client.post(
                reverse("shop:support_feedback"), data=payload,
                content_type="application/json")
            self.assertEqual(response.status_code, 400, payload)

    def test_widget_carries_feedback_url_and_v3_bot(self):
        from pathlib import Path
        response = self.client.get(reverse("shop:list"))
        self.assertContains(response, 'data-feedback-url="/support/feedback/"')
        js = (Path(__file__).parent / "static/shop/js/support-chat.js").read_text(
            encoding="utf-8")
        for marker in ("expandSynonyms", "fuzzyHas", "clarify", "handoffAnswer",
                       "showRating", "parseAmountFa", "دیده شد"):
            self.assertIn(marker, js)


class SupportActionTests(TestCase):
    """Bot v4: real in-chat actions against the Django shop."""

    def setUp(self):
        self.product = make_product(price=1_000_000)

    def action(self, payload):
        import json as _json
        return self.client.post(reverse("shop:support_action"),
                                data=_json.dumps(payload),
                                content_type="application/json")

    def test_add_to_cart_action_updates_session_cart(self):
        response = self.action({"action": "add_to_cart",
                                "product_id": self.product.id, "quantity": 2})
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data["ok"])
        self.assertEqual(data["cart"]["count"], 2)
        self.assertEqual(data["cart"]["subtotal"], 2_000_000)
        cart = self.client.get(reverse("shop:cart")).context["cart"]
        self.assertEqual(cart["count"], 2)

    def test_add_to_cart_unknown_product_404(self):
        response = self.action({"action": "add_to_cart", "product_id": 99999})
        self.assertEqual(response.status_code, 404)
        self.assertFalse(response.json()["ok"])

    def test_apply_coupon_validated_codes(self):
        self.action({"action": "add_to_cart", "product_id": self.product.id})
        for code, rate in (("DEMO10", 0.10), ("AVA15", 0.15), ("TABRIZ20", 0.20)):
            data = self.action({"action": "apply_coupon", "code": code}).json()
            self.assertTrue(data["ok"], code)
            self.assertEqual(data["cart"]["discount"], round(1_000_000 * rate))
        bad = self.action({"action": "apply_coupon", "code": "NOPE99"})
        self.assertEqual(bad.status_code, 400)
        self.assertFalse(bad.json()["ok"])

    def test_track_order_by_mobile_real_lookup(self):
        Order.objects.create(name="کاربر", phone="09123456789", city="تبریز",
                             address="نشانی", total=500_000,
                             status=Order.Status.SHIPPED)
        data = self.action({"action": "track_order",
                            "phone": "۰۹۱۲۳۴۵۶۷۸۹"}).json()  # Persian digits
        self.assertTrue(data["ok"])
        self.assertEqual(len(data["orders"]), 1)
        self.assertEqual(data["orders"][0]["status"], "ارسال‌شده")
        self.assertIn("***", data["phone_masked"])

    def test_track_order_invalid_phone_and_no_orders(self):
        bad = self.action({"action": "track_order", "phone": "123"})
        self.assertEqual(bad.status_code, 400)
        data = self.action({"action": "track_order", "phone": "09120000000"}).json()
        self.assertEqual(data["orders"], [])

    def test_log_question_masks_phone_and_marks_unanswered(self):
        from .models import SupportQuestionLog
        self.action({"action": "log_question",
                     "question": "سفارش 09123456789 کجاست؟",
                     "intent": "tracking", "answered": True})
        self.action({"action": "log_question", "question": "سؤال عجیب بی‌جواب",
                     "intent": "fallback", "answered": False})
        logs = list(SupportQuestionLog.objects.order_by("id"))
        self.assertEqual(len(logs), 2)
        self.assertNotIn("09123456789", logs[0].question)
        self.assertIn("0912***89", logs[0].question)
        self.assertFalse(logs[1].answered)

    def test_handoff_summary_stored_masked(self):
        from .models import SupportHandoff
        data = self.action({"action": "handoff",
                            "summary": "خلاصه\nموبایل: 09123456789"}).json()
        self.assertTrue(data["ok"])
        handoff = SupportHandoff.objects.get()
        self.assertNotIn("09123456789", handoff.summary)

    def test_report_staff_only_and_shows_unanswered(self):
        from django.contrib.auth.models import User
        from .models import SupportQuestionLog
        SupportQuestionLog.objects.create(question="بی‌جواب مانده",
                                          intent="fallback", answered=False)
        response = self.client.get(reverse("shop:support_report"))
        self.assertIn(response.status_code, (302, 403))  # login redirect
        User.objects.create_superuser("admin", "a@example.com", "pass12345x")
        self.client.force_login(User.objects.get(username="admin"))
        response = self.client.get(reverse("shop:support_report"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "بی‌جواب مانده")
        self.assertContains(response, "قاعده‌محور")

    def test_seed_demo_orders_trackable_and_idempotent(self):
        from django.core.management import call_command
        call_command("seed_demo", verbosity=0)
        call_command("seed_demo", verbosity=0)
        self.assertEqual(Order.objects.filter(phone="09120000000").count(), 2)
        data = self.action({"action": "track_order", "phone": "09120000000"}).json()
        self.assertEqual(len(data["orders"]), 2)


class SupportBotV4WidgetTests(TestCase):
    def test_widget_action_urls_and_honest_label(self):
        response = self.client.get(reverse("shop:list"))
        self.assertContains(response, 'data-action-url="/support/action/"')
        self.assertContains(response, 'data-report-url="/support/report/"')
        self.assertContains(response, "قاعده‌محور (بدون LLM)")

    def test_js_v4_features_present(self):
        from pathlib import Path
        js = (Path(__file__).parent / "static/shop/js/support-chat.js").read_text(
            encoding="utf-8")
        for marker in ("phoneticFold", "Damerau", "قارداش", "ساغ اول", "چاکریم",
                       "detectPreferences", "ava-support-preferences",
                       "stageChips", "trackByPhone", "09120000000",
                       "logQuestion", "reportAnswer", "executeAction",
                       "splitClauses", "syncTheme", "AVA15", "TABRIZ20",
                       "بدون هوش مصنوعی"):
            self.assertIn(marker, js)

    def test_static_index_shares_bot_and_bridge(self):
        from pathlib import Path
        root = Path(__file__).resolve().parents[2]
        html = (root / "index.html").read_text(encoding="utf-8")
        js = (Path(__file__).parent / "static/shop/js/support-chat.js").read_text(
            encoding="utf-8")
        css = (Path(__file__).parent / "static/shop/css/support-chat.css").read_text(
            encoding="utf-8")
        self.assertIn(js.strip(), html)   # shared verbatim
        self.assertIn(css.strip(), html)
        for marker in ("window.avaShop", "ava-demo-orders", "TABRIZ20",
                       "قاعده‌محور (بدون LLM)"):
            self.assertIn(marker, html)
