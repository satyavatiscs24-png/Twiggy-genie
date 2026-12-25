from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.deps import get_current_user, verify_mcp_service_token_if_present
from app.core.errors import AppError
from app.db.session import get_db
from app.models.entities import CartItem, User
from app.schemas.cart import CartItemAddRequest, CartItemUpdateRequest, CartResponse
from app.services.commerce import add_item_to_cart, build_cart_response, get_or_create_cart

router = APIRouter(
    prefix="/api/v1/cart",
    tags=["cart"],
    dependencies=[Depends(verify_mcp_service_token_if_present)],
)


@router.get("", response_model=CartResponse)
def get_cart(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> CartResponse:
    cart = get_or_create_cart(db, user)
    return build_cart_response(db, cart, settings)


@router.post("/items", response_model=CartResponse, status_code=status.HTTP_201_CREATED)
def add_cart_item(
    payload: CartItemAddRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> CartResponse:
    return add_item_to_cart(
        db,
        user=user,
        dish_id=payload.dish_id,
        quantity=payload.quantity,
        override_allergen_warning=payload.override_allergen_warning,
        replace_existing_restaurant=payload.replace_existing_restaurant,
        settings=settings,
    )


@router.patch("/items/{item_id}", response_model=CartResponse)
def update_cart_item(
    item_id: UUID,
    payload: CartItemUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> CartResponse:
    cart = get_or_create_cart(db, user)
    item = db.get(CartItem, item_id)
    if item is None or item.cart_id != cart.id:
        raise AppError(
            code="NOT_FOUND",
            message="Cart item not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    item.quantity = payload.quantity
    db.commit()
    cart = get_or_create_cart(db, user)
    return build_cart_response(db, cart, settings)


@router.delete("/items/{item_id}", response_model=CartResponse)
def remove_cart_item(
    item_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> CartResponse:
    cart = get_or_create_cart(db, user)
    item = db.get(CartItem, item_id)
    if item is None or item.cart_id != cart.id:
        raise AppError(
            code="NOT_FOUND",
            message="Cart item not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    db.delete(item)
    db.flush()
    cart = get_or_create_cart(db, user)
    if not cart.items:
        cart.restaurant_id = None
    db.commit()
    return build_cart_response(db, cart, settings)


@router.delete("", response_model=CartResponse)
def clear_cart(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> CartResponse:
    cart = get_or_create_cart(db, user)
    cart.items.clear()
    cart.restaurant_id = None
    db.commit()
    return build_cart_response(db, cart, settings)
