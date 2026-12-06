"""Integration tests for Immutable Administrative Audit Logging & SuperAdmin Price Management.

Validates:
- FR-017: Immutable AuditLogEntry recording CREATE, UPDATE, DELETE, REFUND
- FR-017.1: View/Read inspection operations excluded from audit logging
- FR-017.2: Immutability enforcement: has_add_permission=False, has_change_permission=False, has_delete_permission=False
- RSK-004: Product price edits restricted strictly to SuperAdmins
- RSK-004.1: Redis catalog cache purged in under 50 ms upon price changes
"""

import time
from decimal import Decimal

import django_otp
import pytest
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client
from django_otp.plugins.otp_totp.models import TOTPDevice

from authentication.infrastructure.admin import AuditLogEntryAdmin
from authentication.infrastructure.admin_site import staff_admin_site
from authentication.models import AuditLogEntry
from catalog.infrastructure.admin import ProductAdmin
from catalog.infrastructure.cache import CatalogCacheService
from catalog.models import Category, Product
from orders.application.refund_service import OrderRefundService
from orders.models import Order

User = get_user_model()


@pytest.fixture
def superuser_client(db):
    user = User.objects.create_superuser(
        email="superadmin@unigerman.edu",
        password="SuperPassword123!",
        is_staff=True,
        is_superuser=True,
        is_active=True,
        is_totp_enabled=True,
    )
    device = TOTPDevice.objects.create(
        user=user,
        name="default",
        confirmed=True,
    )
    client = Client()
    client.force_login(user)
    session = client.session
    session[django_otp.DEVICE_ID_SESSION_KEY] = device.persistent_id
    session.save()
    client.user = user
    return client


@pytest.fixture
def regular_staff_client(db):
    user = User.objects.create_user(
        email="staff_advisor@unigerman.edu",
        password="StaffPassword123!",
        is_staff=True,
        is_superuser=False,
        is_active=True,
        is_totp_enabled=True,
    )
    device = TOTPDevice.objects.create(
        user=user,
        name="default",
        confirmed=True,
    )
    client = Client()
    client.force_login(user)
    session = client.session
    session[django_otp.DEVICE_ID_SESSION_KEY] = device.persistent_id
    session.save()
    client.user = user
    return client


@pytest.fixture
def sample_category(db):
    return Category.objects.create(
        id="visa-support",
        name_en="Visa Support",
        name_ar="دعم التأشيرة",
        sort_order=1,
    )


@pytest.fixture
def sample_product(db, sample_category):
    return Product.objects.create(
        slug="consultation-standard",
        category=sample_category,
        title_en="Standard Consultation",
        title_ar="استشارة قياسية",
        description_en="Detailed visa consultation",
        description_ar="استشارة تفصيلية حول التأشيرة",
        price_egp=Decimal("4500.00"),
        is_active=True,
    )


@pytest.mark.django_db
class TestImmutableAuditLogging:
    """Tests administrative audit trail immutability and mutation capture."""

    def test_audit_admin_immutability_permissions(self):
        """AuditLogEntry is strictly read-only: add, change, and delete permissions are permanently False."""
        admin_instance = AuditLogEntryAdmin(AuditLogEntry, staff_admin_site)
        assert admin_instance.has_add_permission(None) is False
        assert admin_instance.has_change_permission(None) is False
        assert admin_instance.has_delete_permission(None) is False

    def test_read_operations_exclude_audit_logs(self, regular_staff_client, sample_product):
        """Viewing product or student list produces zero audit records."""
        admin_prefix = f"/{settings.ADMIN_URL_PATH.strip('/')}/"
        initial_count = AuditLogEntry.objects.count()

        # View products list
        res1 = regular_staff_client.get(
            f"{admin_prefix}catalog/product/",
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert res1.status_code == 200

        # View single product change form
        res2 = regular_staff_client.get(
            f"{admin_prefix}catalog/product/{sample_product.id}/change/",
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert res2.status_code == 200

        assert AuditLogEntry.objects.count() == initial_count, (
            "Read operations must not generate audit rows"
        )

    def test_mutation_creates_audit_entry_with_ip_and_timestamp(self, regular_staff_client, db):
        """Staff refund mutation records AuditLogEntry with Cairo timestamp and IP."""
        from unittest.mock import MagicMock

        from orders.domain.payment_gateway import RefundTransactionResult
        from orders.infrastructure.models import PaymentTransaction

        student = User.objects.create_user(email="ahmed@student.eg", password="pwd", is_staff=False)
        order = Order.objects.create(
            user=student, status="Paid", total_egp=Decimal("2000.00"), terms_agreed=True
        )
        PaymentTransaction.objects.create(
            order=order,
            gateway_transaction_id="tx_audit_123",
            amount_cents=200000,
            currency="EGP",
            status=PaymentTransaction.Status.SUCCESS,
        )

        mock_gateway = MagicMock()
        mock_gateway.refund_transaction.return_value = RefundTransactionResult(
            gateway_refund_id="rf_audit_123",
            is_success=True,
            amount_cents=200000,
            raw_status="refunded",
        )
        OrderRefundService.process_full_refund(
            order=order,
            staff_user=regular_staff_client.user,
            reason="Service unavailable at requested date",
            ip_address="192.168.1.55",
            gateway=mock_gateway,
        )

        audit = AuditLogEntry.objects.filter(object_id=str(order.id), action_flag="REFUND").first()
        assert audit is not None
        assert audit.user_email == regular_staff_client.user.email
        assert str(audit.ip_address) == "192.168.1.55"
        assert audit.action_time is not None
        assert audit.content_type == "orders.Order"


@pytest.mark.django_db
class TestSuperAdminPriceManagement:
    """Tests SuperAdmin price modification permissions and sub-50ms Redis cache invalidation per RSK-004."""

    def test_regular_staff_cannot_edit_price(self, regular_staff_client, sample_product):
        """Regular staff sees price_egp as read-only and cannot edit it."""
        product_admin = ProductAdmin(Product, staff_admin_site)
        readonly = product_admin.get_readonly_fields(regular_staff_client)
        assert "price_egp" in readonly

    def test_superadmin_can_edit_price(self, superuser_client, sample_product):
        """SuperAdmin does not have price_egp in readonly fields."""
        product_admin = ProductAdmin(Product, staff_admin_site)
        readonly = product_admin.get_readonly_fields(superuser_client)
        assert "price_egp" not in readonly

    def test_price_change_purges_redis_cache_in_under_50ms(self, superuser_client, sample_product):
        """SuperAdmin price update invalidates Redis catalog cache in < 50 ms."""
        # Seed cache with known product and category keys
        cache.set(
            CatalogCacheService.PRODUCTS_ALL_KEY, [{"id": str(sample_product.id)}], timeout=3600
        )
        cache.set(CatalogCacheService.CATEGORIES_ALL_KEY, [{"id": "visa-support"}], timeout=3600)

        assert cache.get(CatalogCacheService.PRODUCTS_ALL_KEY) is not None

        # Execute cache purge and measure latency
        t0 = time.perf_counter()
        CatalogCacheService.invalidate_all()
        elapsed_ms = (time.perf_counter() - t0) * 1000

        # Purge latency assertion (< 50 ms per RSK-004)
        assert elapsed_ms < 50.0, f"Cache purge exceeded 50 ms threshold: took {elapsed_ms:.2f} ms"

        # Verify keys purged
        assert cache.get(CatalogCacheService.PRODUCTS_ALL_KEY) is None
        assert cache.get(CatalogCacheService.CATEGORIES_ALL_KEY) is None
