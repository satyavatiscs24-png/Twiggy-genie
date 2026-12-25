from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded strictly from environment variables / `.env`."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Service metadata
    app_name: str = "Twiggy Genie Commerce API"
    app_version: str = "0.1.0"
    app_env: Literal["development", "staging", "production", "test"] = "development"
    debug: bool = False
    log_level: str = "INFO"
    api_host: str = "0.0.0.0"
    api_port: int = 8000

    # CORS (comma-separated allowed origins)
    cors_allowed_origins: str = "http://localhost:3000"

    # PostgreSQL / Supabase-compatible database
    database_url: SecretStr = SecretStr(
        "postgresql+psycopg://postgres:REPLACE_WITH_PASSWORD@localhost:5432/twiggy_genie"
    )
    db_pool_size: int = Field(default=10, ge=1, le=50)
    db_max_overflow: int = Field(default=20, ge=0, le=100)
    db_echo: bool = False

    # Supabase (optional public URL, publishable key, and JWT secret for verification)
    supabase_url: str = ""
    supabase_publishable_key: SecretStr = SecretStr("")
    supabase_jwt_secret: SecretStr = SecretStr("")

    # Authentication & Authorization
    jwt_secret_key: SecretStr = SecretStr("dev-only-insecure-change-me-in-env-file")
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = Field(default=30, ge=5, le=1440)
    jwt_refresh_token_expire_days: int = Field(default=7, ge=1, le=90)

    # Service-to-service token accepted from MCP Server
    mcp_service_token: SecretStr = SecretStr("")
    mcp_server_url: str = "http://localhost:3001/mcp"
    mcp_client_api_key: SecretStr = SecretStr("")
    mcp_request_timeout_seconds: float = Field(default=15.0, ge=1.0, le=60.0)

    # AI Provider Configuration (Gemini only)
    ai_provider: Literal["gemini"] = "gemini"
    ai_timeout_seconds: float = Field(default=45.0, ge=5.0, le=120.0)
    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = "gemini-3.5-flash-lite"

    # Business & Safety Rules
    currency: str = "INR"
    high_value_order_confirm_threshold_inr: int = Field(default=2000, ge=1)
    require_explicit_confirmation: bool = True
    order_confirmation_ttl_seconds: int = Field(default=300, ge=30, le=1800)
    delivery_fee_flat_inr: int = Field(default=40, ge=0)
    average_delivery_speed_kmph: float = Field(default=20.0, gt=1.0, le=100.0)
    delivery_dispatch_overhead_minutes: int = Field(default=5, ge=0, le=60)
    road_distance_factor: float = Field(default=1.3, ge=1.0, le=3.0)

    # Dataset path (for CLI scripts)
    dataset_dir: str = "../datasets/raw/twiggy_genie_v1"

    @field_validator("cors_allowed_origins")
    @classmethod
    def normalize_origins(cls, value: str) -> str:
        return ",".join(o.strip() for o in value.split(",") if o.strip())

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_allowed_origins.split(",") if o.strip()]

    @property
    def is_gemini_configured(self) -> bool:
        val = self.gemini_api_key.get_secret_value().strip()
        return bool(val) and "REPLACE_WITH" not in val.upper()

    @property
    def is_database_configured(self) -> bool:
        val = self.database_url.get_secret_value().strip()
        return (
            bool(val)
            and "REPLACE_WITH" not in val.upper()
            and "PASSWORD@" not in val.upper()
        )

    @property
    def is_mcp_service_token_configured(self) -> bool:
        val = self.mcp_service_token.get_secret_value().strip()
        return bool(val) and "REPLACE_WITH" not in val.upper()

    @property
    def active_ai_key_configured(self) -> bool:
        return self.is_gemini_configured

    @property
    def active_ai_model(self) -> str:
        return self.gemini_model


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings singleton."""
    return Settings()
