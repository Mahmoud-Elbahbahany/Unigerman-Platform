from django.urls import path

from inquiries.infrastructure.api import ContactView

urlpatterns = [
    path("contact/", ContactView.as_view(), name="contact"),
]
