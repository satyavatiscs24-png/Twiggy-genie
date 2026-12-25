from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.db.session import get_db
from app.models.entities import Dish, Restaurant
from app.schemas.catalog import (
    DishResponse,
    EtaResponse,
    MenuResponse,
    RestaurantListResponse,
    RestaurantResponse,
)
from app.services.eta import calculate_eta

router = APIRouter(prefix="/api/v1", tags=["catalog"])


def _filter_dishes_by_allergens(dishes: list[Dish], exclude: list[str]) -> list[Dish]:
    if not exclude:
        return dishes
    excluded = {a.strip().lower() for a in exclude if a.strip()}
    return [
        d for d in dishes if not ({x.strip().lower() for x in (d.allergens or [])} & excluded)
    ]


@router.get("/restaurants", response_model=RestaurantListResponse)
def list_restaurants(
    city: str | None = Query(default=None, max_length=64),
    cuisine: str | None = Query(default=None, max_length=64),
    price_band: int | None = Query(default=None, ge=1, le=4),
    is_open: bool | None = Query(default=None),
    q: str | None = Query(default=None, max_length=120),
    min_rating: float | None = Query(default=None, ge=0, le=5),
    limit: int = Query(default=50, ge=1, le=120),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> RestaurantListResponse:
    stmt = select(Restaurant)
    if city:
        stmt = stmt.where(func.lower(Restaurant.city) == city.strip().lower())
    if cuisine:
        stmt = stmt.where(func.lower(Restaurant.cuisine) == cuisine.strip().lower())
    if price_band is not None:
        stmt = stmt.where(Restaurant.price_band == price_band)
    if is_open is not None:
        stmt = stmt.where(Restaurant.is_open == is_open)
    if min_rating is not None:
        stmt = stmt.where(Restaurant.rating >= min_rating)
    if q:
        needle = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            func.lower(Restaurant.name).like(needle)
            | func.lower(Restaurant.cuisine).like(needle)
            | func.lower(Restaurant.city).like(needle)
        )

    all_matching = db.execute(stmt.order_by(Restaurant.rating.desc(), Restaurant.id)).scalars().all()
    page = all_matching[offset : offset + limit]
    return RestaurantListResponse(
        total=len(all_matching),
        items=[RestaurantResponse.model_validate(r) for r in page],
    )


@router.get("/restaurants/{restaurant_id}", response_model=RestaurantResponse)
def get_restaurant(restaurant_id: str, db: Session = Depends(get_db)) -> RestaurantResponse:
    rest = db.get(Restaurant, restaurant_id)
    if rest is None:
        raise AppError(
            code="NOT_FOUND",
            message=f"Restaurant '{restaurant_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return RestaurantResponse.model_validate(rest)


@router.get("/restaurants/{restaurant_id}/menu", response_model=MenuResponse)
def get_menu(
    restaurant_id: str,
    veg_type: str | None = Query(default=None, pattern=r"^(veg|egg|nonveg)$"),
    jain_friendly: bool | None = Query(default=None),
    max_spice_level: int | None = Query(default=None, ge=0, le=5),
    max_price_inr: int | None = Query(default=None, gt=0),
    exclude_allergens: list[str] = Query(default=[]),
    q: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
) -> MenuResponse:
    rest = db.get(Restaurant, restaurant_id)
    if rest is None:
        raise AppError(
            code="NOT_FOUND",
            message=f"Restaurant '{restaurant_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    stmt = select(Dish).where(Dish.restaurant_id == restaurant_id)
    if veg_type:
        stmt = stmt.where(Dish.veg_type == veg_type)
    if jain_friendly is not None:
        stmt = stmt.where(Dish.jain_friendly == jain_friendly)
    if max_spice_level is not None:
        stmt = stmt.where(Dish.spice_level <= max_spice_level)
    if max_price_inr is not None:
        stmt = stmt.where(Dish.price_inr <= max_price_inr)
    if q:
        stmt = stmt.where(func.lower(Dish.name).like(f"%{q.strip().lower()}%"))

    dishes = list(db.execute(stmt.order_by(Dish.rating.desc(), Dish.id)).scalars().all())
    dishes = _filter_dishes_by_allergens(dishes, exclude_allergens)
    return MenuResponse(
        restaurant=RestaurantResponse.model_validate(rest),
        total_dishes=len(dishes),
        dishes=[DishResponse.model_validate(d) for d in dishes],
    )


@router.get("/restaurants/{restaurant_id}/eta", response_model=EtaResponse)
def get_eta(
    restaurant_id: str,
    user_lat: float = Query(ge=-90, le=90),
    user_lng: float = Query(ge=-180, le=180),
    prep_minutes: int | None = Query(default=None, ge=1, le=180),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> EtaResponse:
    rest = db.get(Restaurant, restaurant_id)
    if rest is None:
        raise AppError(
            code="NOT_FOUND",
            message=f"Restaurant '{restaurant_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    if prep_minutes is None:
        avg_prep = db.execute(
            select(func.avg(Dish.prep_minutes)).where(Dish.restaurant_id == restaurant_id)
        ).scalar_one()
        prep = int(round(avg_prep)) if avg_prep is not None else 20
    else:
        prep = prep_minutes

    result = calculate_eta(
        rest_lat=rest.lat,
        rest_lng=rest.lng,
        user_lat=user_lat,
        user_lng=user_lng,
        prep_minutes=prep,
        average_speed_kmph=settings.average_delivery_speed_kmph,
        dispatch_overhead_minutes=settings.delivery_dispatch_overhead_minutes,
        road_distance_factor=settings.road_distance_factor,
    )
    return EtaResponse(restaurant_id=restaurant_id, **result)  # type: ignore[arg-type]


@router.get("/dishes/search", response_model=list[DishResponse])
def search_dishes(
    city: str | None = Query(default=None, max_length=64),
    veg_type: str | None = Query(default=None, pattern=r"^(veg|egg|nonveg)$"),
    jain_friendly: bool | None = Query(default=None),
    max_spice_level: int | None = Query(default=None, ge=0, le=5),
    max_price_inr: int | None = Query(default=None, gt=0),
    only_open: bool = Query(default=True),
    exclude_allergens: list[str] = Query(default=[]),
    q: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[DishResponse]:
    stmt = select(Dish).join(Restaurant, Dish.restaurant_id == Restaurant.id)
    if only_open:
        stmt = stmt.where(Restaurant.is_open.is_(True))
    if city:
        stmt = stmt.where(func.lower(Restaurant.city) == city.strip().lower())
    if veg_type:
        stmt = stmt.where(Dish.veg_type == veg_type)
    if jain_friendly is not None:
        stmt = stmt.where(Dish.jain_friendly == jain_friendly)
    if max_spice_level is not None:
        stmt = stmt.where(Dish.spice_level <= max_spice_level)
    if max_price_inr is not None:
        stmt = stmt.where(Dish.price_inr <= max_price_inr)
    if q:
        stmt = stmt.where(func.lower(Dish.name).like(f"%{q.strip().lower()}%"))

    dishes = list(db.execute(stmt.order_by(Dish.rating.desc(), Dish.id)).scalars().all())
    dishes = _filter_dishes_by_allergens(dishes, exclude_allergens)[:limit]
    return [DishResponse.model_validate(d) for d in dishes]
