"""Django settings for unigerman backend.

Generated for UniGerman Education Platform adhering to Constitution Principles I-VII.
"""

import sys
from pathlib import Path

import environ

from config.secret_guard import (
    INSECURE_DEFAULT_SECRET_KEY,
    reject_incomplete_production_config,
    reject_insecure_production_secret,
    running_under_test_runner,
)

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Initialize environment parser
env = environ.Env()
# Read .env file if it exists
env_file = BASE_DIR.parent / ".env"
if env_file.exists():
    environ.Env.read_env(str(env_file))

# SECURITY WARNING: keep the secret key used in production secret!
SECRET_KEY = env("DJANGO_SECRET_KEY", default=INSECURE_DEFAULT_SECRET_KEY)

# SECURITY WARNING: don't run with debug turned on in production!
DEBUG = env.bool("DJANGO_DEBUG", default=False)
reject_insecure_production_secret(
    debug=DEBUG,
    secret_key=SECRET_KEY,
    testing=running_under_test_runner(sys.argv),
)

ALLOWED_HOSTS = env.list(
    "DJANGO_ALLOWED_HOSTS",
    default=["localhost", "127.0.0.1", "backend", "unigerman.education"],
)

# Application definition
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third party apps
    "rest_framework",
    "corsheaders",
    "django_otp",
    "django_otp.plugins.otp_totp",
    # Internal apps
    "common.apps.CommonConfig",
    "catalog.apps.CatalogConfig",
    "authentication.apps.AuthenticationConfig",
    "orders.apps.OrdersConfig",
    "inquiries.apps.InquiriesConfig",
]

AUTH_USER_MODEL = "authentication.User"
FILE_UPLOAD_MAX_MEMORY_SIZE = 6291456  # 6 MB to avoid disk spooling during 5 MB inspection

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "common.middleware.RequestCorrelationMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "common.middleware.StaffIPAllowlistMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django_otp.middleware.OTPMiddleware",
    "authentication.infrastructure.middleware.StaffSessionIdleTimeoutMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Database Configuration (PostgreSQL 16+ via PgBouncer on port 6432 in production)
# When running tests, connect directly to PostgreSQL on 5432 to allow test db creation
RUNNING_TESTS = "pytest" in sys.modules or (len(sys.argv) > 1 and sys.argv[1] == "test")

if RUNNING_TESTS:
    DB_HOST = env("POSTGRES_HOST", default="postgres")
    DB_PORT = env.int("POSTGRES_PORT", default=5432)
else:
    DB_HOST = env("PGBOUNCER_HOST", default=env("POSTGRES_HOST", default="localhost"))
    DB_PORT = env.int("PGBOUNCER_PORT", default=env.int("POSTGRES_PORT", default=6432))
DB_NAME = env("POSTGRES_DB", default="unigerman")
DB_USER = env("POSTGRES_USER", default="unigerman_app")
DB_PASSWORD = env("POSTGRES_PASSWORD", default="test_password")

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": DB_NAME,
        "USER": DB_USER,
        "PASSWORD": DB_PASSWORD,
        "HOST": DB_HOST,
        "PORT": DB_PORT,
        "CONN_MAX_AGE": 0,  # Transaction pooling in PgBouncer works best with 0 in Django
        "DISABLE_SERVER_SIDE_CURSORS": True,
        "OPTIONS": {
            "connect_timeout": 5,
            "prepare_threshold": None,
        },
    }
}

# Password validation & Hashing (Argon2 primary hasher per Principle III)
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2SHA1PasswordHasher",
    "django.contrib.auth.hashers.BCryptSHA256PasswordHasher",
]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 12},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Internationalization & Timezone (Africa/Cairo per Principle I)
LANGUAGE_CODE = "en-us"
TIME_ZONE = "Africa/Cairo"
USE_I18N = True
USE_TZ = True

# Static files (CSS, JavaScript, Images)
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# Sessions Configuration (Database-backed per Principle I & III)
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_ENGINE = "django.contrib.sessions.backends.db"
SESSION_COOKIE_AGE = 1209600  # 14 days
SESSION_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = env("SESSION_COOKIE_SAMESITE", default="Lax")
SESSION_COOKIE_DOMAIN = env("SESSION_COOKIE_DOMAIN", default=None)

# CSRF Configuration
CSRF_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_HTTPONLY = False
CSRF_COOKIE_SAMESITE = env("CSRF_COOKIE_SAMESITE", default="Lax")
CSRF_COOKIE_DOMAIN = env("CSRF_COOKIE_DOMAIN", default=None)
_DEFAULT_ORIGINS = (
    ["https://unigerman.education", "http://localhost:5173", "http://127.0.0.1:5173"]
    if DEBUG or RUNNING_TESTS
    else ["https://unigerman.education"]
)
CSRF_TRUSTED_ORIGINS = env.list(
    "CSRF_TRUSTED_ORIGINS",
    default=_DEFAULT_ORIGINS,
)

# CORS Configuration
CORS_ALLOWED_ORIGINS = env.list(
    "CORS_ALLOWED_ORIGINS",
    default=_DEFAULT_ORIGINS,
)
CORS_ALLOW_CREDENTIALS = True

# Security Headers (Principle III)
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_BROWSER_XSS_FILTER = True
SECURE_HSTS_SECONDS = 31536000 if not DEBUG else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = not DEBUG
SECURE_HSTS_PRELOAD = not DEBUG

# Staff Admin & Allowlist Path (Principle III)
ADMIN_URL_PATH = env("ADMIN_URL_PATH", default="secure-admin-portal/").strip("/") + "/"
_DEV_NETWORKS = ["127.0.0.1", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"]
STAFF_IP_ALLOWLIST = env.list(
    "STAFF_IP_ALLOWLIST",
    default=_DEV_NETWORKS if DEBUG or RUNNING_TESTS else [],
)
OTP_TOTP_THROTTLE_FACTOR = 0  # Rate limiting managed via StaffTOTPRateLimiter in Redis per FR-014.5

TRUSTED_PROXY_IPS = env.list(
    "TRUSTED_PROXY_IPS",
    default=(["127.0.0.1", "::1", *_DEV_NETWORKS] if DEBUG or RUNNING_TESTS else []),
)

# Django REST Framework Settings
REST_FRAMEWORK = {
    "NUM_PROXIES": 1,
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    "COERCE_DECIMAL_TO_STRING": True,  # Ensures exact monetary string representation
    "DEFAULT_THROTTLE_RATES": {
        "anon": "5/minute",
        "checkout_anon": "5/minute",
    },
}

# Redis & Celery Configuration (Principle I & IV)
REDIS_URL = env("REDIS_URL", default="redis://localhost:6379/0")
CELERY_BROKER_URL = env("CELERY_BROKER_URL", default="redis://localhost:6379/1")
CELERY_RESULT_BACKEND = env("CELERY_RESULT_BACKEND", default="redis://localhost:6379/2")
CELERY_TIMEZONE = TIME_ZONE

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": REDIS_URL,
    }
}

# Logging configuration (PostgreSQL in-database error logging per Principle V)
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "json": {
            "()": "common.logging.JSONFormatter",
        },
    },
    "handlers": {
        "console": {
            "level": "INFO",
            "class": "logging.StreamHandler",
            "formatter": "json",
        },
        "db_errors": {
            "level": "ERROR",
            "class": "common.logging.PostgreSQLLogHandler",
        },
    },
    "root": {
        "handlers": ["console", "db_errors"],
        "level": "INFO",
    },
    "loggers": {
        "django": {
            "handlers": ["console", "db_errors"],
            "level": "INFO",
            "propagate": True,
        },
        "django.request": {
            "handlers": ["console", "db_errors"],
            "level": "ERROR",
            "propagate": False,
        },
        "unigerman": {
            "handlers": ["console", "db_errors"],
            "level": "INFO",
            "propagate": True,
        },
    },
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Email Configuration (Principle III & IV)
EMAIL_BACKEND = env(
    "DJANGO_EMAIL_BACKEND", default="django.core.mail.backends.console.EmailBackend"
)
EMAIL_HOST = env("EMAIL_HOST", default="localhost")
EMAIL_PORT = env.int("EMAIL_PORT", default=587)
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS", default=True)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="UniGerman <noreply@unigerman.com>")
FRONTEND_URL = env("FRONTEND_URL", default="http://localhost:5173")
BACKEND_URL = env("BACKEND_URL", default="http://localhost:8000").rstrip("/")
if not DEBUG and (not BACKEND_URL or not BACKEND_URL.startswith("https://")):
    from django.core.exceptions import ImproperlyConfigured

    raise ImproperlyConfigured(
        "BACKEND_URL must be explicitly configured with an https:// URL when DEBUG is False."
    )

# Paymob Payment Gateway Configuration (Principle IV)
PAYMOB_API_KEY = env("PAYMOB_API_KEY", default="")
PAYMOB_PUBLIC_KEY = env("PAYMOB_PUBLIC_KEY", default="")
PAYMOB_SECRET_KEY = env("PAYMOB_SECRET_KEY", default="")
PAYMOB_HMAC_SECRET = env("PAYMOB_HMAC_SECRET", default="")
PAYMOB_INTEGRATION_ID = env("PAYMOB_INTEGRATION_ID", default="")
PAYMOB_API_BASE_URL = env("PAYMOB_API_BASE_URL", default="https://accept.paymob.com")

reject_incomplete_production_config(
    debug=DEBUG,
    testing=RUNNING_TESTS,
    database_password=DB_PASSWORD,
    staff_ip_allowlist=STAFF_IP_ALLOWLIST,
    trusted_proxy_ips=TRUSTED_PROXY_IPS,
    email_backend=EMAIL_BACKEND,
    paymob={
        "PAYMOB_API_KEY": PAYMOB_API_KEY,
        "PAYMOB_PUBLIC_KEY": PAYMOB_PUBLIC_KEY,
        "PAYMOB_SECRET_KEY": PAYMOB_SECRET_KEY,
        "PAYMOB_HMAC_SECRET": PAYMOB_HMAC_SECRET,
        "PAYMOB_INTEGRATION_ID": PAYMOB_INTEGRATION_ID,
    },
)

# Staff Notification Email (Principle IV)
STAFF_NOTIFICATION_EMAIL = env("STAFF_NOTIFICATION_EMAIL", default="admissions@unigerman.com")
INQUIRY_EMAIL_NEW_CAIRO = env("INQUIRY_EMAIL_NEW_CAIRO", default="newcairo@unigerman.education")
INQUIRY_EMAIL_MAADI = env("INQUIRY_EMAIL_MAADI", default="maadi@unigerman.education")

# Celery Beat Schedule (Principle IV, TRK-002)
CELERY_BEAT_SCHEDULE = {
    "reconcile-pending-orders-every-15-mins": {
        "task": "orders.reconcile_pending_orders",
        "schedule": 900.0,  # 15 minutes in seconds
    },
    "cleanup-expired-sessions-daily": {
        "task": "authentication.infrastructure.tasks.cleanup_expired_sessions_task",
        "schedule": 86400.0,  # Daily (24 hours)
    },
    "expire-stale-refund-attempts-every-minute": {
        "task": "orders.expire_stale_refund_attempts",
        "schedule": 60.0,  # Every 1 minute
    },
}
