from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import StrictModel


class CartItemAddRequest(StrictModel):
    dish_id: str = Field(min_length=2, max_length=16, pattern=r"^D\d{4}$")
    quantity: int = Field(default=1, ge=1, le=25)
    override_allergen_warning: bool = False
    replace_existing_restaurant: bool = False


class CartItemUpdateRequest(StrictModel):
    quantity: int = Field(ge=1, le=25)


class CartItemResponse(BaseModel):
    id: UUID
    dish_id: str
    dish_name: str
    veg_type: str
    jain_friendly: bool
    allergens: list[str]
    quantity: int
    unit_price_inr: int
    line_total_inr: int
    prep_minutes: int


class CartResponse(BaseModel):
    restaurant_id: str | None
    restaurant_name: str | None
    restaurant_is_open: bool | None
    items: list[CartItemResponse]
    subtotal_inr: int
    delivery_fee_inr: int
    total_inr: int
    item_count: int
