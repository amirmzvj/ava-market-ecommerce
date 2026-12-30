from django.urls import path

from . import views

app_name = "shop"

urlpatterns = [
    path("", views.product_list, name="list"),
    path("product/<slug:slug>/", views.product_detail, name="detail"),
    path("wishlist/", views.wishlist_view, name="wishlist"),
    path("wishlist/toggle/<int:product_id>/", views.wishlist_toggle, name="wishlist_toggle"),
    path("special-offers/", views.special_offers, name="special_offers"),
    path("cart/", views.cart_view, name="cart"),
    path("cart/add/<int:product_id>/", views.cart_add, name="cart_add"),
    path("cart/remove/<int:product_id>/", views.cart_remove, name="cart_remove"),
    path("cart/update/<int:product_id>/", views.cart_update, name="cart_update"),
    path("checkout/", views.checkout, name="checkout"),
    path("order/<int:order_id>/success/", views.checkout_success, name="success"),
    path("support/feedback/", views.support_feedback, name="support_feedback"),
    path("support/action/", views.support_action, name="support_action"),
    path("support/report/", views.support_report, name="support_report"),
]
