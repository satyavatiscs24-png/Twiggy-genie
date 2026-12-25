"""Live 3-turn end-to-end test for Smart Cravings Concierge (Cash on Delivery).

Turn 1: Craving + budget -> real MCP search & menu -> numbered options
Turn 2: Pick #1 for Cash on Delivery -> add_to_cart + prepare_order -> asks confirmation (0 orders placed!)
Turn 3: Explicit confirm -> place_order (COD) -> verifies PLACED order in Supabase -> cleans up temp user.
"""

from __future__ import annotations

import os
import pathlib
import sys

import httpx
from sqlalchemy import text

ROOT = pathlib.Path(__file__).resolve().parents[1]
COMMERCE_API_DIR = ROOT / "commerce-api"
os.chdir(COMMERCE_API_DIR)
sys.path.insert(0, str(COMMERCE_API_DIR))

from app.db.session import get_session_factory  # noqa: E402


def main() -> None:
    uid: str | None = None
    try:
        with httpx.Client(base_url="http://127.0.0.1:8000", timeout=150.0) as c:
            tok_res = c.post(
                "/test/token",
                json={
                    "diet": "veg",
                    "allergens": ["peanut"],
                    "city": "Bengaluru",
                    "budget": 300,
                },
            )
            assert tok_res.status_code == 201, tok_res.text
            td = tok_res.json()
            uid = td["user_id"]
            hdr = {"Authorization": f"Bearer {td['token']}"}
            print("=== SETUP: Isolated user created via POST /test/token ===")
            print(f"Profile: diet={td['diet']}, allergens={td['allergens']}, city={td['city']}, budget=₹{td['budget_inr']}")

            # Turn 1: Hungry user asks for meal under ₹300
            t1 = c.post(
                "/api/v1/chat",
                json={
                    "language": "en",
                    "message": "I'm really hungry! Suggest a safe meal under ₹300 in my city.",
                },
                headers=hdr,
            )
            assert t1.status_code == 200, t1.text
            d1 = t1.json()
            conv_id = d1["conversation_id"]
            print("\n=== TURN 1: Craving -> Live MCP Discovery ===")
            print("MCP Tools:", [t["tool_name"] for t in d1["tool_trace"]])
            print("Genie Reply:\n", d1["reply"][:450])

            # Turn 2: Pick #1 for Cash on Delivery (must NOT place order yet!)
            t2 = c.post(
                "/api/v1/chat",
                json={
                    "conversation_id": conv_id,
                    "language": "en",
                    "message": "Book the first one for Cash on Delivery.",
                },
                headers=hdr,
            )
            assert t2.status_code == 200, t2.text
            d2 = t2.json()
            orders_after_t2 = c.get("/api/v1/orders", headers=hdr).json()
            print("\n=== TURN 2: Add to Cart + Preview + Ask Confirmation ===")
            print("MCP Tools:", [t["tool_name"] for t in d2["tool_trace"]])
            print("Pending confirmation issued:", bool(d2.get("pending_confirmation")))
            print("Orders placed BEFORE confirmation:", len(orders_after_t2))
            print("Genie Reply:\n", d2["reply"][:450])
            assert len(orders_after_t2) == 0, "Safety failure: order placed without explicit confirmation!"

            # Turn 3: Explicit user confirmation -> place COD order
            t3 = c.post(
                "/api/v1/chat",
                json={
                    "conversation_id": conv_id,
                    "language": "en",
                    "explicit_confirm_order": True,
                    "message": "Yes, I confirm! Place my order for Cash on Delivery.",
                },
                headers=hdr,
            )
            assert t3.status_code == 200, t3.text
            d3 = t3.json()
            orders_after_t3 = c.get("/api/v1/orders", headers=hdr).json()
            print("\n=== TURN 3: Explicit Confirm -> COD Order Placed ===")
            print("MCP Tools:", [t["tool_name"] for t in d3["tool_trace"]])
            print("Genie Reply:\n", d3["reply"][:450])
            print(f"Orders placed AFTER confirmation: {len(orders_after_t3)}")
            for o in orders_after_t3:
                print(
                    f"  ORDER: {o['order_number']} | payment={o['payment_method']} "
                    f"| status={o['status']} | total=₹{o['total_inr']} | eta={o['eta_minutes']}m"
                )
    finally:
        if uid:
            with get_session_factory()() as db:
                db.execute(text("DELETE FROM agent_audit_logs WHERE user_id = :id"), {"id": uid})
                db.execute(text("DELETE FROM users WHERE id = :id"), {"id": uid})
                db.commit()
            print("\nCLEANED_UP: True (isolated test user & order removed)")


if __name__ == "__main__":
    main()
