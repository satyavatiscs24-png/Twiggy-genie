import hashlib
import secrets
from datetime import UTC, datetime, timedelta

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import Settings
from app.core.errors import AppError
from app.core.security import generate_confirmation_token, hash_confirmation_token
from app.models.entities import (
    Cart,
    CartItem,
    Dish,
    Order,
    OrderConfirmation,
    OrderItem,
    Restaurant,
    User,
    UserAddress,
)
from app.schemas.cart import CartItemResponse, CartResponse
from app.services.eta import calculate_eta


def is_dish_allowed_for_diet(dish: Dish, diet: str | None) -> bool:
    """Enforce deterministic dietary compatibility."""
    if not diet or diet == "nonveg":
        return True
    if diet == "veg":
        return dish.veg_type == "veg"
    if diet == "jain":
        return dish.veg_type == "veg" and dish.jain_friendly
    if diet == "egg":
        return dish.veg_type in ("veg", "egg")
    return True


def find_allergen_conflicts(dish: Dish, user_allergens: list[str]) -> list[str]:
    dish_set = {a.strip().lower() for a in (dish.allergens or [])}
    user_set = {a.strip().lower() for a in (user_allergens or [])}
    return sorted(dish_set & user_set)


def get_or_create_cart(db: Session, user: User) -> Cart:
    cart = (
        db.execute(
            select(Cart)
            .where(Cart.user_id == user.id)
            .options(joinedload(Cart.items).joinedload(CartItem.dish))
        )
        .unique()
        .scalar_one_or_none()
    )
    if cart is None:
        cart = Cart(user_id=user.id)
        db.add(cart)
        db.flush()
    return cart


def build_cart_response(db: Session, cart: Cart, settings: Settings) -> CartResponse:
    items_out: list[CartItemResponse] = []
    subtotal = 0
    total_qty = 0
    for item in cart.items:
        dish = item.dish
        # Always compute authoritative pricing from current dish record.
        unit_price = dish.price_inr
        line_total = unit_price * item.quantity
        subtotal += line_total
        total_qty += item.quantity
        items_out.append(
            CartItemResponse(
                id=item.id,
                dish_id=dish.id,
                dish_name=dish.name,
                veg_type=dish.veg_type,
                jain_friendly=dish.jain_friendly,
                allergens=list(dish.allergens or []),
                quantity=item.quantity,
                unit_price_inr=unit_price,
                line_total_inr=line_total,
                prep_minutes=dish.prep_minutes,
            )
        )

    rest = db.get(Restaurant, cart.restaurant_id) if cart.restaurant_id else None
    delivery_fee = settings.delivery_fee_flat_inr if items_out else 0
    return CartResponse(
        restaurant_id=cart.restaurant_id,
        restaurant_name=rest.name if rest else None,
        restaurant_is_open=rest.is_open if rest else None,
        items=items_out,
        subtotal_inr=subtotal,
        delivery_fee_inr=delivery_fee,
        total_inr=subtotal + delivery_fee,
        item_count=total_qty,
    )


def compute_cart_hash(cart: Cart) -> str:
    canonical = "|".join(
        f"{item.dish_id}:{item.quantity}:{item.dish.price_inr}"
        for item in sorted(cart.items, key=lambda x: x.dish_id)
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def add_item_to_cart(
    db: Session,
    *,
    user: User,
    dish_id: str,
    quantity: int,
    override_allergen_warning: bool,
    replace_existing_restaurant: bool,
    settings: Settings,
) -> CartResponse:
    dish = db.get(Dish, dish_id)
    if dish is None:
        raise AppError(
            code="NOT_FOUND",
            message=f"Dish '{dish_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            details={"dish_id": dish_id},
        )

    restaurant = db.get(Restaurant, dish.restaurant_id)
    if restaurant is None or not restaurant.is_open:
        raise AppError(
            code="RESTAURANT_CLOSED",
            message="This restaurant is currently closed and cannot accept orders.",
            status_code=status.HTTP_409_CONFLICT,
            details={"restaurant_id": dish.restaurant_id, "dish_id": dish_id},
        )

    # Strict deterministic diet enforcement
    if not is_dish_allowed_for_diet(dish, user.diet):
        raise AppError(
            code="DIET_CONFLICT",
            message=f"'{dish.name}' does not match your '{user.diet}' dietary profile.",
            status_code=status.HTTP_409_CONFLICT,
            details={
                "dish_id": dish.id,
                "dish_veg_type": dish.veg_type,
                "jain_friendly": dish.jain_friendly,
                "user_diet": user.diet,
            },
        )

    # Strict deterministic allergen safety guard
    conflicts = find_allergen_conflicts(dish, user.allergens or [])
    if conflicts and not override_allergen_warning:
        raise AppError(
            code="ALLERGEN_CONFLICT",
            message=(
                f"'{dish.name}' contains allergen(s) in your safety profile: "
                + ", ".join(conflicts)
            ),
            status_code=status.HTTP_409_CONFLICT,
            details={"dish_id": dish.id, "conflicting_allergens": conflicts},
        )

    cart = get_or_create_cart(db, user)

    if cart.items and cart.restaurant_id and cart.restaurant_id != restaurant.id:
        if not replace_existing_restaurant:
            raise AppError(
                code="DIFFERENT_RESTAURANT",
                message="Your cart already contains items from another restaurant.",
                status_code=status.HTTP_409_CONFLICT,
                details={
                    "current_restaurant_id": cart.restaurant_id,
                    "requested_restaurant_id": restaurant.id,
                },
            )
        cart.items.clear()
        db.flush()

    cart.restaurant_id = restaurant.id
    existing = next((i for i in cart.items if i.dish_id == dish.id), None)
    if existing is not None:
        new_qty = existing.quantity + quantity
        if new_qty > 25:
            raise AppError(
                code="VALIDATION_ERROR",
                message="Maximum quantity per dish is 25.",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                details={"dish_id": dish.id, "max_quantity": 25},
            )
        existing.quantity = new_qty
        existing.unit_price_snapshot_inr = dish.price_inr
    else:
        item = CartItem(
            cart_id=cart.id,
            dish_id=dish.id,
            quantity=quantity,
            unit_price_snapshot_inr=dish.price_inr,
        )
        item.dish = dish
        cart.items.append(item)

    db.commit()
    cart = get_or_create_cart(db, user)
    return build_cart_response(db, cart, settings)


def _resolve_eta_for_cart(
    db: Session,
    *,
    user: User,
    restaurant: Restaurant,
    cart: Cart,
    address_id: object | None,
    user_lat: float | None,
    user_lng: float | None,
    settings: Settings,
) -> int:
    max_prep = max(item.dish.prep_minutes for item in cart.items)
    lat, lng = user_lat, user_lng
    if (lat is None or lng is None) and address_id is not None:
        addr = db.get(UserAddress, address_id)
        if addr is None or addr.user_id != user.id:
            raise AppError(
                code="NOT_FOUND",
                message="Delivery address not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        lat, lng = addr.lat, addr.lng
    if lat is None or lng is None:
        default_addr = (
            db.execute(
                select(UserAddress)
                .where(UserAddress.user_id == user.id)
                .order_by(UserAddress.is_default.desc())
            )
            .scalars()
            .first()
        )
        if default_addr is not None:
            lat, lng = default_addr.lat, default_addr.lng
    if lat is None or lng is None:
        # Fallback to zero travel distance only when user hasn't configured coordinates yet.
        return max_prep + settings.delivery_dispatch_overhead_minutes
    eta = calculate_eta(
        rest_lat=restaurant.lat,
        rest_lng=restaurant.lng,
        user_lat=lat,
        user_lng=lng,
        prep_minutes=max_prep,
        average_speed_kmph=settings.average_delivery_speed_kmph,
        dispatch_overhead_minutes=settings.delivery_dispatch_overhead_minutes,
        road_distance_factor=settings.road_distance_factor,
    )
    return int(eta["eta_minutes"])


def prepare_order(
    db: Session,
    *,
    user: User,
    address_id: object | None,
    user_lat: float | None,
    user_lng: float | None,
    max_budget_inr: int | None,
    settings: Settings,
) -> tuple[OrderConfirmation, str, Restaurant, int]:
    cart = get_or_create_cart(db, user)
    if not cart.items or not cart.restaurant_id:
        raise AppError(
            code="CART_EMPTY",
            message="Your cart is empty.",
            status_code=status.HTTP_409_CONFLICT,
        )

    restaurant = db.get(Restaurant, cart.restaurant_id)
    if restaurant is None or not restaurant.is_open:
        raise AppError(
            code="RESTAURANT_CLOSED",
            message="This restaurant is currently closed and cannot accept orders.",
            status_code=status.HTTP_409_CONFLICT,
            details={"restaurant_id": cart.restaurant_id},
        )

    subtotal = sum(item.dish.price_inr * item.quantity for item in cart.items)
    delivery_fee = settings.delivery_fee_flat_inr
    total = subtotal + delivery_fee

    if max_budget_inr is not None and total > max_budget_inr:
        raise AppError(
            code="BUDGET_EXCEEDED",
            message=f"Order total ₹{total} exceeds your budget of ₹{max_budget_inr}.",
            status_code=status.HTTP_409_CONFLICT,
            details={"total_inr": total, "max_budget_inr": max_budget_inr},
        )

    # HARD RESTRICTION: Require a saved complete delivery address before preparing any order.
    resolved_address: UserAddress | None = None
    if address_id is not None:
        resolved_address = db.get(UserAddress, address_id)
        if resolved_address is None or resolved_address.user_id != user.id:
            raise AppError(
                code="NOT_FOUND",
                message="Delivery address not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
    else:
        resolved_address = (
            db.execute(
                select(UserAddress)
                .where(UserAddress.user_id == user.id)
                .order_by(UserAddress.is_default.desc(), UserAddress.created_at.desc())
            )
            .scalars()
            .first()
        )

    if resolved_address is None or len((resolved_address.address_line or "").strip()) < 8:
        raise AppError(
            code="ADDRESS_REQUIRED",
            message=(
                "A complete delivery address (door/flat number, street, and landmark) "
                "is required before preparing or placing an order."
            ),
            status_code=status.HTTP_409_CONFLICT,
        )

    eta_minutes = _resolve_eta_for_cart(
        db,
        user=user,
        restaurant=restaurant,
        cart=cart,
        address_id=resolved_address.id,
        user_lat=user_lat if user_lat is not None else resolved_address.lat,
        user_lng=user_lng if user_lng is not None else resolved_address.lng,
        settings=settings,
    )

    raw_token = generate_confirmation_token()
    now = datetime.now(UTC)
    requires_second = total > settings.high_value_order_confirm_threshold_inr
    confirmation = OrderConfirmation(
        token_hash=hash_confirmation_token(raw_token),
        user_id=user.id,
        restaurant_id=restaurant.id,
        address_id=resolved_address.id,
        cart_hash=compute_cart_hash(cart),
        subtotal_inr=subtotal,
        delivery_fee_inr=delivery_fee,
        total_inr=total,
        eta_minutes=eta_minutes,
        requires_second_confirmation=requires_second,
        expires_at=now + timedelta(seconds=settings.order_confirmation_ttl_seconds),
    )
    db.add(confirmation)
    db.commit()
    db.refresh(confirmation)
    item_count = sum(item.quantity for item in cart.items)
    return confirmation, raw_token, restaurant, item_count


def _as_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)


def confirm_and_place_order(
    db: Session,
    *,
    user: User,
    raw_token: str,
    explicit_user_confirmation: bool,
    high_value_second_confirmation: bool,
    payment_method: str,
    settings: Settings,
) -> Order:
    if not explicit_user_confirmation:
        raise AppError(
            code="CONFIRMATION_REQUIRED",
            message="Explicit user confirmation is required before placing an order.",
            status_code=status.HTTP_409_CONFLICT,
        )

    token_hash = hash_confirmation_token(raw_token)
    confirmation = db.execute(
        select(OrderConfirmation).where(OrderConfirmation.token_hash == token_hash)
    ).scalar_one_or_none()
    if confirmation is None or confirmation.user_id != user.id:
        raise AppError(
            code="NOT_FOUND",
            message="Invalid order confirmation token.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    if confirmation.consumed_at is not None:
        raise AppError(
            code="CONFIRMATION_ALREADY_USED",
            message="This confirmation token has already been used.",
            status_code=status.HTTP_409_CONFLICT,
        )

    now = datetime.now(UTC)
    if _as_utc(confirmation.expires_at) < now:
        raise AppError(
            code="CONFIRMATION_EXPIRED",
            message="This order confirmation has expired. Please prepare the order again.",
            status_code=status.HTTP_410_GONE,
        )

    if confirmation.requires_second_confirmation and not high_value_second_confirmation:
        raise AppError(
            code="HIGH_VALUE_CONFIRMATION_REQUIRED",
            message=(
                f"Orders above ₹{settings.high_value_order_confirm_threshold_inr} "
                "require a second explicit confirmation."
            ),
            status_code=status.HTTP_409_CONFLICT,
            details={
                "total_inr": confirmation.total_inr,
                "threshold_inr": settings.high_value_order_confirm_threshold_inr,
            },
        )

    cart = get_or_create_cart(db, user)
    if not cart.items or compute_cart_hash(cart) != confirmation.cart_hash:
        raise AppError(
            code="CART_CHANGED",
            message="Your cart changed since confirmation. Please prepare the order again.",
            status_code=status.HTTP_409_CONFLICT,
        )

    restaurant = db.get(Restaurant, confirmation.restaurant_id)
    if restaurant is None or not restaurant.is_open:
        raise AppError(
            code="RESTAURANT_CLOSED",
            message="This restaurant closed before the order could be placed.",
            status_code=status.HTTP_409_CONFLICT,
            details={"restaurant_id": confirmation.restaurant_id},
        )

    if confirmation.address_id is None:
        raise AppError(
            code="ADDRESS_REQUIRED",
            message=(
                "A complete delivery address (door/flat number, street, and landmark) "
                "is required before placing an order."
            ),
            status_code=status.HTTP_409_CONFLICT,
        )

    saved_addr = db.get(UserAddress, confirmation.address_id)
    if saved_addr is None or saved_addr.user_id != user.id:
        raise AppError(
            code="ADDRESS_REQUIRED",
            message="The selected delivery address is no longer available. Please add your address again.",
            status_code=status.HTTP_409_CONFLICT,
        )

    if confirmation.requires_second_confirmation:
        confirmation.second_confirmation_at = now
    confirmation.consumed_at = now

    order_number = f"TG{now.strftime('%y%m%d')}{secrets.randbelow(900000) + 100000}"
    order = Order(
        order_number=order_number,
        user_id=user.id,
        restaurant_id=restaurant.id,
        address_id=confirmation.address_id,
        payment_method=payment_method,
        status="confirmed",
        subtotal_inr=confirmation.subtotal_inr,
        delivery_fee_inr=confirmation.delivery_fee_inr,
        total_inr=confirmation.total_inr,
        eta_minutes=confirmation.eta_minutes,
        confirmation_id=confirmation.id,
    )
    for item in cart.items:
        unit_price = item.dish.price_inr
        order.items.append(
            OrderItem(
                dish_id=item.dish.id,
                dish_name_snapshot=item.dish.name,
                quantity=item.quantity,
                unit_price_inr=unit_price,
                line_total_inr=unit_price * item.quantity,
            )
        )

    db.add(order)
    cart.items.clear()
    cart.restaurant_id = None
    db.commit()
    db.refresh(order)
    return order
