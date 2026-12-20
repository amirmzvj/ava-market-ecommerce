"""Seed fictional demo data. Idempotent: safe to re-run.

Usage: python manage.py seed_demo
"""
from django.core.management.base import BaseCommand

from shop.models import Product

PRODUCTS = [
    ("home", "قوری چینی دست‌ساز لاجوردی", "lajevardi-teapot", 1_450_000, 1_900_000, "4.9", 14, "🫖", True,
     "قوری چینی با نقش لاجوردی، مناسب چای عصرانهٔ خانوادگی."),
    ("home", "ست لیوان بلور شش‌تایی", "crystal-glasses", 890_000, None, "4.6", 30, "🥃", False,
     "لیوان‌های بلور شفاف با تراش کلاسیک برای مهمانی."),
    ("home", "شمع معطر دارچین و پرتقال", "cinnamon-candle", 320_000, 420_000, "4.8", 50, "🕯️", True,
     "شمع دست‌ساز با رایحهٔ گرم دارچین و پوست پرتقال."),
    ("beauty", "روغن آرگان خالص مراکشی", "argan-oil", 760_000, 980_000, "4.7", 25, "🧴", True,
     "روغن آرگان سردفشرده برای مو و پوست، ۱۰۰ میلی‌لیتر."),
    ("beauty", "صابون دست‌ساز گل محمدی", "rose-soap", 145_000, None, "4.5", 80, "🧼", False,
     "صابون گیاهی با عصارهٔ گل محمدی کاشان."),
    ("beauty", "کرم مرطوب‌کنندهٔ آلوئه‌ورا", "aloe-cream", 410_000, 520_000, "4.4", 40, "🌿", False,
     "کرم سبک روزانه با آلوئه‌ورا و ویتامین E."),
    ("digital", "هدفون بی‌سیم نویزگیر", "wireless-headphones", 3_850_000, 4_600_000, "4.8", 18, "🎧", True,
     "هدفون بلوتوثی با حذف نویز فعال و ۳۰ ساعت شارژدهی."),
    ("digital", "ساعت هوشمند ورزشی", "smart-watch", 2_990_000, None, "4.3", 22, "⌚", False,
     "پایش ضربان قلب، خواب و تمرین؛ مقاوم در برابر آب."),
    ("digital", "پاوربانک ۲۰٬۰۰۰ میلی‌آمپر", "powerbank-20000", 1_180_000, 1_450_000, "4.6", 35, "🔋", False,
     "شارژ سریع دو دستگاه هم‌زمان با نمایشگر درصد باتری."),
    ("food", "عسل طبیعی کوهستان ۹۰۰ گرمی", "mountain-honey", 980_000, 1_200_000, "4.9", 28, "🍯", True,
     "عسل خام برداشت‌شده از کندوهای کوهستانی، بدون افزودنی."),
    ("food", "قهوهٔ عربیکا تازه‌برشت ۲۵۰ گرمی", "arabica-coffee", 540_000, None, "4.7", 60, "☕", False,
     "دانهٔ عربیکا با رُست متوسط، آسیاب‌شده یا دانه‌ای."),
    ("food", "زعفران سرگل یک مثقالی", "saffron-1mesghal", 1_650_000, 1_950_000, "5.0", 12, "🌸", True,
     "زعفران سرگل قائنات با عطر و رنگ‌دهی بالا."),
    ("food", "خرمای پیارم درجه‌یک یک کیلویی", "piyarom-dates", 460_000, None, "4.5", 45, "🌴", False,
     "خرمای پیارم شیرین و گوشتی، بسته‌بندی وکیوم."),
    ("fashion", "شال نخی دست‌بافت سنتی", "handwoven-scarf", 690_000, 890_000, "4.6", 16, "🧣", False,
     "شال نخی سبک با بافت سنتی و رنگ‌های طبیعی."),
    ("fashion", "کیف چرم طبیعی دست‌دوز", "leather-bag", 2_750_000, 3_400_000, "4.8", 9, "👜", True,
     "کیف دوشی چرم گاوی دست‌دوز با آستر پارچه‌ای."),
]



class Command(BaseCommand):
    help = "Seed fictional demo data. Idempotent."

    def handle(self, *args, **options):
        for category, name, slug, price, old_price, rating, stock, icon, featured, desc in PRODUCTS:
            Product.objects.update_or_create(slug=slug, defaults={
                "category": category, "name": name, "price": price, "old_price": old_price,
                "rating": rating, "stock": stock, "icon": icon, "featured": featured,
                "description": desc,
            })
        self.stdout.write(self.style.SUCCESS(f"Seeded {len(PRODUCTS)} products."))
