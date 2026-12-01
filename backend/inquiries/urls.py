from django.urls import path

from inquiries.infrastructure.api import ContactView, LeadsView

urlpatterns = [
    path("contact/", ContactView.as_view(), name="contact"),
    path("leads/", LeadsView.as_view(), name="leads"),
]
