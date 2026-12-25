"""Initial Twiggy Genie PostgreSQL / Supabase-compatible schema.

Revision ID: 0001_initial_schema
Revises: None
Create Date: 2026-12-25
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _string_array() -> sa.JSON:
    return sa.JSON().with_variant(postgresql.ARRAY(sa.Text()), "postgresql")


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("supabase_user_id", sa.Uuid(), nullable=True, unique=True),
        sa.Column("email", sa.Text(), nullable=False, unique=True),
        sa.Column("password_hash", sa.Text(), nullable=True),
        sa.Column("full_name", sa.Text(), nullable=False),
        sa.Column("city", sa.Text(), nullable=True),
        sa.Column("diet", sa.Text(), nullable=True),
        sa.Column("allergens", _string_array(), nullable=False),
        sa.Column("favorite_cuisines", _string_array(), nullable=False),
        sa.Column("preferred_spice_level", sa.SmallInteger(), nullable=True),
        sa.Column("budget_inr", sa.Integer(), nullable=True),
        sa.Column("role", sa.Text(), nullable=False, server_default="customer"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "diet IS NULL OR diet IN ('veg','egg','nonveg','jain')",
            name="ck_users_diet",
        ),
        sa.CheckConstraint("budget_inr IS NULL OR budget_inr > 0", name="ck_users_budget_pos"),
        sa.CheckConstraint("role IN ('customer','admin')", name="ck_users_role"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "user_addresses",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("label", sa.Text(), nullable=False),
        sa.Column("city", sa.Text(), nullable=False),
        sa.Column("address_line", sa.Text(), nullable=False),
        sa.Column("lat", sa.Float(), nullable=False),
        sa.Column("lng", sa.Float(), nullable=False),
        sa.Column("is_default", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("lat BETWEEN -90 AND 90", name="ck_addresses_lat"),
        sa.CheckConstraint("lng BETWEEN -180 AND 180", name="ck_addresses_lng"),
    )
    op.create_index("ix_user_addresses_user_id", "user_addresses", ["user_id"])

    op.create_table(
        "restaurants",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("city", sa.Text(), nullable=False),
        sa.Column("cuisine", sa.Text(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("lat", sa.Float(), nullable=False),
        sa.Column("lng", sa.Float(), nullable=False),
        sa.Column("rating", sa.Numeric(2, 1), nullable=False),
        sa.Column("open_hours", sa.Text(), nullable=False),
        sa.Column("is_open", sa.Boolean(), nullable=False),
        sa.Column("price_band", sa.SmallInteger(), nullable=False),
        sa.Column("dataset_version", sa.Text(), nullable=False, server_default="twiggy_genie_v1"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("lat BETWEEN -90 AND 90", name="ck_restaurants_lat"),
        sa.CheckConstraint("lng BETWEEN -180 AND 180", name="ck_restaurants_lng"),
        sa.CheckConstraint("rating BETWEEN 0 AND 5", name="ck_restaurants_rating"),
        sa.CheckConstraint("price_band BETWEEN 1 AND 4", name="ck_restaurants_price_band"),
    )
    op.create_index("idx_restaurants_city_open", "restaurants", ["city", "is_open"])
    op.create_index("idx_restaurants_cuisine", "restaurants", ["cuisine"])
    op.create_index("idx_restaurants_city_rating", "restaurants", ["city", "rating"])

    op.create_table(
        "dishes",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column(
            "restaurant_id",
            sa.String(16),
            sa.ForeignKey("restaurants.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("veg_type", sa.Text(), nullable=False),
        sa.Column("jain_friendly", sa.Boolean(), nullable=False),
        sa.Column("spice_level", sa.SmallInteger(), nullable=False),
        sa.Column("allergens", _string_array(), nullable=False),
        sa.Column("price_inr", sa.Integer(), nullable=False),
        sa.Column("prep_minutes", sa.SmallInteger(), nullable=False),
        sa.Column("rating", sa.Numeric(2, 1), nullable=False),
        sa.Column("dataset_version", sa.Text(), nullable=False, server_default="twiggy_genie_v1"),
        sa.CheckConstraint("veg_type IN ('veg','egg','nonveg')", name="ck_dishes_veg_type"),
        # Actual verified dataset range is 0..5.
        sa.CheckConstraint("spice_level BETWEEN 0 AND 5", name="ck_dishes_spice_level"),
        sa.CheckConstraint("price_inr > 0", name="ck_dishes_price_pos"),
        sa.CheckConstraint("prep_minutes > 0", name="ck_dishes_prep_pos"),
        sa.CheckConstraint("rating BETWEEN 0 AND 5", name="ck_dishes_rating"),
    )
    op.create_index("idx_dishes_restaurant", "dishes", ["restaurant_id"])
    op.create_index("idx_dishes_diet", "dishes", ["veg_type", "jain_friendly"])
    op.create_index("idx_dishes_price", "dishes", ["price_inr"])
    op.create_index("idx_dishes_spice", "dishes", ["spice_level"])

    if op.get_bind().dialect.name == "postgresql":
        op.execute(
            "CREATE INDEX idx_dishes_allergens_gin ON dishes USING GIN (allergens)"
        )

    op.create_table(
        "carts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column(
            "restaurant_id",
            sa.String(16),
            sa.ForeignKey("restaurants.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "cart_items",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("cart_id", sa.Uuid(), sa.ForeignKey("carts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("dish_id", sa.String(16), sa.ForeignKey("dishes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_price_snapshot_inr", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("cart_id", "dish_id", name="uq_cart_dish"),
        sa.CheckConstraint("quantity BETWEEN 1 AND 25", name="ck_cart_items_qty"),
        sa.CheckConstraint("unit_price_snapshot_inr > 0", name="ck_cart_items_price_pos"),
    )
    op.create_index("ix_cart_items_cart_id", "cart_items", ["cart_id"])

    op.create_table(
        "order_confirmations",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("token_hash", sa.Text(), nullable=False, unique=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("restaurant_id", sa.String(16), sa.ForeignKey("restaurants.id"), nullable=False),
        sa.Column(
            "address_id",
            sa.Uuid(),
            sa.ForeignKey("user_addresses.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("cart_hash", sa.Text(), nullable=False),
        sa.Column("subtotal_inr", sa.Integer(), nullable=False),
        sa.Column("delivery_fee_inr", sa.Integer(), nullable=False),
        sa.Column("total_inr", sa.Integer(), nullable=False),
        sa.Column("eta_minutes", sa.Integer(), nullable=False),
        sa.Column("requires_second_confirmation", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("second_confirmation_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_order_confirmations_token_hash", "order_confirmations", ["token_hash"], unique=True)
    op.create_index("ix_order_confirmations_user_id", "order_confirmations", ["user_id"])

    op.create_table(
        "orders",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("order_number", sa.String(32), nullable=False, unique=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("restaurant_id", sa.String(16), sa.ForeignKey("restaurants.id"), nullable=False),
        sa.Column(
            "address_id",
            sa.Uuid(),
            sa.ForeignKey("user_addresses.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("payment_method", sa.String(32), nullable=False, server_default="upi"),
        sa.Column("status", sa.Text(), nullable=False, server_default="confirmed"),
        sa.Column("subtotal_inr", sa.Integer(), nullable=False),
        sa.Column("delivery_fee_inr", sa.Integer(), nullable=False),
        sa.Column("total_inr", sa.Integer(), nullable=False),
        sa.Column("eta_minutes", sa.Integer(), nullable=False),
        sa.Column(
            "confirmation_id",
            sa.Uuid(),
            sa.ForeignKey("order_confirmations.id"),
            nullable=False,
            unique=True,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('confirmed','preparing','out_for_delivery','delivered','cancelled')",
            name="ck_orders_status",
        ),
    )
    op.create_index("ix_orders_order_number", "orders", ["order_number"], unique=True)
    op.create_index("idx_orders_user_created", "orders", ["user_id", "created_at"])

    op.create_table(
        "order_items",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("order_id", sa.Uuid(), sa.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("dish_id", sa.String(16), sa.ForeignKey("dishes.id"), nullable=False),
        sa.Column("dish_name_snapshot", sa.Text(), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_price_inr", sa.Integer(), nullable=False),
        sa.Column("line_total_inr", sa.Integer(), nullable=False),
        sa.CheckConstraint("quantity > 0", name="ck_order_items_qty_pos"),
        sa.CheckConstraint("unit_price_inr > 0", name="ck_order_items_price_pos"),
    )
    op.create_index("ix_order_items_order_id", "order_items", ["order_id"])

    op.create_table(
        "agent_audit_logs",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("request_id", sa.String(64), nullable=False),
        sa.Column(
            "user_id",
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("tool_name", sa.String(64), nullable=False),
        sa.Column("decision", sa.String(16), nullable=False),
        sa.Column("block_reason", sa.Text(), nullable=True),
        sa.Column("latency_ms", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_agent_audit_logs_request_id", "agent_audit_logs", ["request_id"])


def downgrade() -> None:
    op.drop_table("agent_audit_logs")
    op.drop_table("order_items")
    op.drop_table("orders")
    op.drop_table("order_confirmations")
    op.drop_table("cart_items")
    op.drop_table("carts")
    if op.get_bind().dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS idx_dishes_allergens_gin")
    op.drop_table("dishes")
    op.drop_table("restaurants")
    op.drop_table("user_addresses")
    op.drop_table("users")
