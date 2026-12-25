from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import Settings, get_settings
from app.core.deps import get_current_user, verify_mcp_service_token_if_present
from app.core.errors import AppError
from app.db.session import get_db
from app.models.entities import Order, User
from app.schemas.orders import (
    OrderConfirmRequest,
    OrderItemResponse,
    OrderPrepareRequest,
    OrderPrepareResponse,
    OrderResponse,
)
from app.services.commerce import confirm_and_place_order, prepare_order

router = APIRouter(
    prefix="/api/v1/orders",
    tags=["orders"],
    dependencies=[Depends(verify_mcp_service_token_if_present)],
)


LIFECYCLE_STAGES = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]
_DB_STATUS_FLOOR = {
    "confirmed": 0,
    "preparing": 2,
    "out_for_delivery": 3,
    "delivered": 4,
}


def _compute_simulated_status(order: Order) -> str:
    """Compute honest time-based simulated 5-stage lifecycle status."""
    if order.status == "cancelled":
        return "CANCELLED"
    created = order.created_at
    if created.tzinfo is None:
        created = created.replace(tzinfo=UTC)
    elapsed = max(0.0, (datetime.now(UTC) - created).total_seconds())
    if elapsed < 15:
        time_idx = 0  # PLACED
    elif elapsed < 45:
        time_idx = 1  # ACCEPTED
    elif elapsed < 90:
        time_idx = 2  # PREPARING
    elif elapsed < 150:
        time_idx = 3  # OUT_FOR_DELIVERY
    else:
        time_idx = 4  # DELIVERED
    db_floor = _DB_STATUS_FLOOR.get(order.status, 0)
    return LIFECYCLE_STAGES[max(time_idx, db_floor)]


def _to_order_response(order: Order) -> OrderResponse:
    return OrderResponse(
        id=order.id,
        order_number=order.order_number,
        restaurant_id=order.restaurant_id,
        restaurant_name=order.restaurant.name if order.restaurant else None,
        payment_method=order.payment_method,
        status=_compute_simulated_status(order),
        status_simulated=True,
        lifecycle_stages=LIFECYCLE_STAGES,
        subtotal_inr=order.subtotal_inr,
        delivery_fee_inr=order.delivery_fee_inr,
        total_inr=order.total_inr,
        eta_minutes=order.eta_minutes,
        created_at=order.created_at,
        items=[
            OrderItemResponse(
                dish_id=item.dish_id,
                dish_name=item.dish_name_snapshot,
                quantity=item.quantity,
                unit_price_inr=item.unit_price_inr,
                line_total_inr=item.line_total_inr,
            )
            for item in order.items
        ],
    )


@router.post("/prepare", response_model=OrderPrepareResponse)
def prepare_order_endpoint(
    payload: OrderPrepareRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> OrderPrepareResponse:
    confirmation, raw_token, restaurant, item_count = prepare_order(
        db,
        user=user,
        address_id=payload.address_id,
        user_lat=payload.user_lat,
        user_lng=payload.user_lng,
        max_budget_inr=payload.max_budget_inr,
        settings=settings,
    )
    msg = (
        f"Please explicitly confirm your order of ₹{confirmation.total_inr} from "
        f"{restaurant.name}. "
    )
    if confirmation.requires_second_confirmation:
        msg += (
            f"Because the total exceeds ₹{settings.high_value_order_confirm_threshold_inr}, "
            "a second confirmation is required before placement."
        )
    return OrderPrepareResponse(
        confirmation_token=raw_token,
        expires_at=confirmation.expires_at,
        restaurant_id=restaurant.id,
        restaurant_name=restaurant.name,
        subtotal_inr=confirmation.subtotal_inr,
        delivery_fee_inr=confirmation.delivery_fee_inr,
        total_inr=confirmation.total_inr,
        eta_minutes=confirmation.eta_minutes,
        requires_second_confirmation=confirmation.requires_second_confirmation,
        high_value_threshold_inr=settings.high_value_order_confirm_threshold_inr,
        item_count=item_count,
        message=msg.strip(),
    )


@router.post("/confirm", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def confirm_order_endpoint(
    payload: OrderConfirmRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> OrderResponse:
    order = confirm_and_place_order(
        db,
        user=user,
        raw_token=payload.confirmation_token,
        explicit_user_confirmation=payload.explicit_user_confirmation,
        high_value_second_confirmation=payload.high_value_second_confirmation,
        payment_method=payload.payment_method,
        settings=settings,
    )
    return _to_order_response(order)


@router.get("", response_model=list[OrderResponse])
def list_orders(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[OrderResponse]:
    orders = (
        db.execute(
            select(Order)
            .where(Order.user_id == user.id)
            .options(joinedload(Order.items), joinedload(Order.restaurant))
            .order_by(Order.created_at.desc())
        )
        .unique()
        .scalars()
        .all()
    )
    return [_to_order_response(o) for o in orders]


@router.get("/{order_id}", response_model=OrderResponse)
def get_order(
    order_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderResponse:
    order = (
        db.execute(
            select(Order)
            .where(Order.id == order_id)
            .options(joinedload(Order.items), joinedload(Order.restaurant))
        )
        .unique()
        .scalar_one_or_none()
    )
    if order is None or order.user_id != user.id:
        raise AppError(
            code="NOT_FOUND",
            message="Order not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return _to_order_response(order)


@router.post("/{order_id}/advance", response_model=OrderResponse)
def advance_simulated_order(
    order_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderResponse:
    """Advance an order's simulated lifecycle one step forward for live demos."""
    order = (
        db.execute(
            select(Order)
            .where(Order.id == order_id)
            .options(joinedload(Order.items), joinedload(Order.restaurant))
        )
        .unique()
        .scalar_one_or_none()
    )
    if order is None or order.user_id != user.id:
        raise AppError(
            code="NOT_FOUND",
            message="Order not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    progression = ["confirmed", "preparing", "out_for_delivery", "delivered"]
    if order.status in progression:
        idx = progression.index(order.status)
        if idx < len(progression) - 1:
            order.status = progression[idx + 1]
            db.commit()
            db.refresh(order)
    return _to_order_response(order)
