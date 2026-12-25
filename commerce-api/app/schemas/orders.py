from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import StrictModel


class OrderPrepareRequest(StrictModel):
    address_id: UUID | None = None
    user_lat: float | None = Field(default=None, ge=-90, le=90)
    user_lng: float | None = Field(default=None, ge=-180, le=180)
    max_budget_inr: int | None = Field(default=None, gt=0)


class OrderPrepareResponse(BaseModel):
    confirmation_token: str
    expires_at: datetime
    restaurant_id: str
    restaurant_name: str
    subtotal_inr: int
    delivery_fee_inr: int
    total_inr: int
    eta_minutes: int
    requires_explicit_confirmation: bool = True
    requires_second_confirmation: bool
    high_value_threshold_inr: int
    item_count: int
    message: str


class OrderConfirmRequest(StrictModel):
    confirmation_token: str = Field(min_length=10, max_length=128)
    explicit_user_confirmation: bool
    high_value_second_confirmation: bool = False
    payment_method: Literal["upi", "card", "wallet", "cod"] = "upi"


class OrderItemResponse(BaseModel):
    dish_id: str
    dish_name: str
    quantity: int
    unit_price_inr: int
    line_total_inr: int


class OrderResponse(BaseModel):
    id: UUID
    order_number: str
    restaurant_id: str
    restaurant_name: str | None = None
    payment_method: str
    status: str
    status_simulated: bool = True
    lifecycle_stages: list[str] = Field(
        default_factory=lambda: [
            "PLACED",
            "ACCEPTED",
            "PREPARING",
            "OUT_FOR_DELIVERY",
            "DELIVERED",
        ]
    )
    subtotal_inr: int
    delivery_fee_inr: int
    total_inr: int
    eta_minutes: int
    created_at: datetime
    items: list[OrderItemResponse]
