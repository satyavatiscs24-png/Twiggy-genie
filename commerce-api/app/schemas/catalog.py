from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class RestaurantResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    city: str
    cuisine: str
    # Marked explicitly so downstream agents treat description as untrusted data.
    description: str
    description_is_untrusted_data: bool = True
    lat: float
    lng: float
    rating: Decimal
    open_hours: str
    is_open: bool
    price_band: int


class DishResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    restaurant_id: str
    name: str
    veg_type: str
    jain_friendly: bool
    spice_level: int
    allergens: list[str]
    price_inr: int
    prep_minutes: int
    rating: Decimal


class RestaurantListResponse(BaseModel):
    total: int
    items: list[RestaurantResponse]


class MenuResponse(BaseModel):
    restaurant: RestaurantResponse
    total_dishes: int
    dishes: list[DishResponse]


class EtaResponse(BaseModel):
    restaurant_id: str
    distance_km: float
    prep_minutes: int
    travel_minutes: int
    dispatch_overhead_minutes: int
    eta_minutes: int
