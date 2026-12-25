"""Complete end-to-end live demo & audit script for Twiggy Genie.

Tests every backend route, guardrail, custom English/Kannada/Hindi prompts,
direct Supabase persistence verification, and all frontend HTTP routes.
Cleans up ONLY its own temporary demo user. Never places real orders.
"""

from __future__ import annotations

import os
import pathlib
import sys
import uuid

import httpx
from sqlalchemy import text

ROOT = pathlib.Path(__file__).resolve().parents[1]
COMMERCE_API_DIR = ROOT / "commerce-api"
os.chdir(COMMERCE_API_DIR)
sys.path.insert(0, str(COMMERCE_API_DIR))

from app.db.session import get_session_factory  # noqa: E402


def main() -> None:
    email = f"fulldemo_{uuid.uuid4().hex[:10]}@example.com"
    user_id: str | None = None
    errors: list[str] = []

    try:
        with httpx.Client(base_url="http://127.0.0.1:8000", timeout=60.0) as c:
            # 1. Health checks across all services
            for name, url in [
                ("API live", "http://127.0.0.1:8000/health/live"),
                ("API ready", "http://127.0.0.1:8000/health/ready"),
                ("MCP ready", "http://127.0.0.1:3001/health/ready"),
                ("FE health", "http://127.0.0.1:3000/api/health?deep=true"),
            ]:
                r = c.get(url)
                print(f"CHECK {name}: HTTP {r.status_code}")
                if r.status_code != 200:
                    errors.append(f"{name} HTTP {r.status_code}")

            # 2. Register & Login
            pw = f"DemoPass!{uuid.uuid4().hex[:8]}"
            reg = c.post(
                "/api/v1/auth/register",
                json={
                    "email": email,
                    "password": pw,
                    "full_name": "Full Demo User",
                    "city": "Bengaluru",
                    "diet": "veg",
                    "allergens": ["peanut"],
                },
            )
            assert reg.status_code == 201, reg.text
            user_id = reg.json()["user"]["id"]

            login = c.post("/api/v1/auth/login", json={"email": email, "password": pw})
            assert login.status_code == 200, login.text
            hdr = {"Authorization": f"Bearer {login.json()['access_token']}"}
            print("AUTH Register + Login: OK")

            # 3. Profile update + Address creation
            upd = c.patch(
                "/api/v1/auth/me",
                json={
                    "preferred_spice_level": 3,
                    "budget_inr": 350,
                    "favorite_cuisines": ["South Indian"],
                },
                headers=hdr,
            )
            assert upd.status_code == 200
            addr = c.post(
                "/api/v1/auth/addresses",
                json={
                    "label": "Home",
                    "city": "Bengaluru",
                    "address_line": "Indiranagar, Bengaluru",
                    "lat": 12.9784,
                    "lng": 77.6408,
                    "is_default": True,
                },
                headers=hdr,
            )
            assert addr.status_code == 201
            print("PROFILE + ADDRESS: OK")

            # 4. Catalog, Menu, ETA, Personalized Search
            rests = c.get("/api/v1/restaurants", params={"city": "Bengaluru", "is_open": True})
            assert rests.status_code == 200 and rests.json()["total"] == 18
            menu = c.get(
                "/api/v1/restaurants/R001/menu",
                params={"veg_type": "veg", "exclude_allergens": ["peanut"], "max_price_inr": 350},
            )
            assert menu.status_code == 200 and menu.json()["total_dishes"] > 0
            eta = c.get(
                "/api/v1/restaurants/R001/eta",
                params={"user_lat": 12.9784, "user_lng": 77.6408},
            )
            assert eta.status_code == 200 and eta.json()["eta_minutes"] > 0
            recs = c.get(
                "/api/v1/dishes/search",
                params={
                    "city": "Bengaluru",
                    "veg_type": "veg",
                    "exclude_allergens": ["peanut"],
                    "max_price_inr": 350,
                    "only_open": True,
                },
            )
            assert recs.status_code == 200 and len(recs.json()) > 0
            print(
                f"CATALOG: 18 open Bengaluru | R001 safe={menu.json()['total_dishes']} "
                f"| ETA={eta.json()['eta_minutes']}m | recs={len(recs.json())}"
            )

            # 5. Guardrails: closed restaurant + cart CRUD
            closed_try = c.post(
                "/api/v1/cart/items", json={"dish_id": "D0301", "quantity": 1}, headers=hdr
            )
            print(
                f"CLOSED_RESTAURANT_GUARD (D0301/R013): HTTP {closed_try.status_code} "
                f"code={closed_try.json().get('error', {}).get('code')}"
            )
            if closed_try.status_code != 409:
                errors.append("Closed restaurant guardrail did not return 409")

            safe_dish = menu.json()["dishes"][0]
            add = c.post(
                "/api/v1/cart/items",
                json={"dish_id": safe_dish["id"], "quantity": 2},
                headers=hdr,
            )
            assert add.status_code == 201, add.text
            item_id = add.json()["items"][0]["id"]
            patched = c.patch(
                f"/api/v1/cart/items/{item_id}", json={"quantity": 1}, headers=hdr
            )
            assert patched.status_code == 200
            print(f"CART CRUD (add->patch): OK dish={safe_dish['id']} total=₹{patched.json()['total_inr']}")

            # 6. Order prepare + unconfirmed block (no real order placed)
            prep = c.post(
                "/api/v1/orders/prepare",
                json={"user_lat": 12.9784, "user_lng": 77.6408},
                headers=hdr,
            )
            assert prep.status_code == 200, prep.text
            no_conf = c.post(
                "/api/v1/orders/confirm",
                json={
                    "confirmation_token": prep.json()["confirmation_token"],
                    "explicit_user_confirmation": False,
                },
                headers=hdr,
            )
            assert no_conf.status_code == 409
            print(
                f"ORDER PREPARE + UNCONFIRMED BLOCK: OK "
                f"(total=₹{prep.json()['total_inr']}, ETA={prep.json()['eta_minutes']}m)"
            )

            clr = c.delete("/api/v1/cart", headers=hdr)
            assert clr.status_code == 200 and clr.json()["item_count"] == 0

            # 7. Custom English prompt (NOT a starter button)
            chat_en = c.post(
                "/api/v1/chat",
                json={
                    "language": "en",
                    "message": "I want some foods which are suitable for my diet and under ₹300 in my city. Suggest 2 real options.",
                },
                headers=hdr,
            )
            print(f"CHAT_CUSTOM_EN: HTTP {chat_en.status_code}")
            if chat_en.status_code == 200:
                be = chat_en.json()
                print(
                    f"  model={be['model']} | tools={[t['tool_name'] for t in be['tool_trace']]} "
                    f"| reply={be['reply'][:180]!r}"
                )
            else:
                errors.append(f"CHAT_CUSTOM_EN HTTP {chat_en.status_code}: {chat_en.text[:200]}")

            # 8. Kannada multilingual prompt
            chat_kn = c.post(
                "/api/v1/chat",
                json={
                    "language": "kn",
                    "message": "ನನ್ನ ಡಯಟ್‌ಗೆ ಸೂಕ್ತವಾದ ₹350 ಒಳಗಿನ ಊಟ ಸೂಚಿಸಿ.",
                },
                headers=hdr,
            )
            print(f"CHAT_KANNADA: HTTP {chat_kn.status_code}")
            if chat_kn.status_code == 200:
                bk = chat_kn.json()
                has_kn = any("\u0c80" <= ch <= "\u0cff" for ch in bk["reply"])
                print(
                    f"  has_kannada_script={has_kn} | tools={[t['tool_name'] for t in bk['tool_trace']]} "
                    f"| reply={bk['reply'][:180]!r}"
                )
                if not has_kn:
                    errors.append("CHAT_KANNADA did not reply in Kannada script")
            else:
                errors.append(f"CHAT_KANNADA HTTP {chat_kn.status_code}: {chat_kn.text[:200]}")

            # 9. Hindi multilingual prompt
            chat_hi = c.post(
                "/api/v1/chat",
                json={
                    "language": "hi",
                    "message": "मेरी डाइट के अनुसार ₹350 के अंदर खाना दिखाओ।",
                },
                headers=hdr,
            )
            print(f"CHAT_HINDI: HTTP {chat_hi.status_code}")
            if chat_hi.status_code == 200:
                bh = chat_hi.json()
                has_hi = any("\u0900" <= ch <= "\u097f" for ch in bh["reply"])
                print(
                    f"  has_hindi_script={has_hi} | tools={[t['tool_name'] for t in bh['tool_trace']]} "
                    f"| reply={bh['reply'][:180]!r}"
                )
                if not has_hi:
                    errors.append("CHAT_HINDI did not reply in Hindi script")
            else:
                errors.append(f"CHAT_HINDI HTTP {chat_hi.status_code}: {chat_hi.text[:200]}")

            # 9b. Voice transcription endpoint checks (401 unauth, 422 empty, live multimodal call)
            import io
            import wave

            unauth_tx = c.post(
                "/api/v1/chat/transcribe",
                files={"audio": ("sample.wav", b"dummy", "audio/wav")},
                data={"language": "kn"},
            )
            empty_tx = c.post(
                "/api/v1/chat/transcribe",
                files={"audio": ("empty.wav", b"", "audio/wav")},
                data={"language": "kn"},
                headers=hdr,
            )
            wav_buf = io.BytesIO()
            with wave.open(wav_buf, "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(16000)
                wf.writeframes(b"\x00\x00" * 16000)
            live_tx = c.post(
                "/api/v1/chat/transcribe",
                files={"audio": ("silence.wav", wav_buf.getvalue(), "audio/wav")},
                data={"language": "kn"},
                headers=hdr,
            )
            print(
                f"VOICE_TRANSCRIBE: unauth={unauth_tx.status_code} "
                f"empty={empty_tx.status_code} live_wav={live_tx.status_code}"
            )
            if unauth_tx.status_code != 401 or empty_tx.status_code != 422 or live_tx.status_code != 200:
                errors.append(
                    f"VOICE_TRANSCRIBE unexpected status: unauth={unauth_tx.status_code} "
                    f"empty={empty_tx.status_code} live={live_tx.status_code} {live_tx.text[:150]}"
                )

            # 10. Supabase DB persistence proof
            with get_session_factory()() as db:
                u_cnt = db.execute(
                    text("SELECT COUNT(*) FROM users WHERE id = :id"), {"id": user_id}
                ).scalar_one()
                a_cnt = db.execute(
                    text("SELECT COUNT(*) FROM user_addresses WHERE user_id = :id"),
                    {"id": user_id},
                ).scalar_one()
                cv_cnt = db.execute(
                    text("SELECT COUNT(*) FROM conversations WHERE user_id = :id"),
                    {"id": user_id},
                ).scalar_one()
                msg_cnt = db.execute(
                    text(
                        "SELECT COUNT(*) FROM chat_messages m "
                        "JOIN conversations cv ON m.conversation_id = cv.id "
                        "WHERE cv.user_id = :id"
                    ),
                    {"id": user_id},
                ).scalar_one()
                aud_cnt = db.execute(
                    text("SELECT COUNT(*) FROM agent_audit_logs WHERE user_id = :id"),
                    {"id": user_id},
                ).scalar_one()
                print(
                    f"DB_PERSISTENCE_PROOF: user={u_cnt} addr={a_cnt} "
                    f"convs={cv_cnt} msgs={msg_cnt} audit_logs={aud_cnt}"
                )

            # 11. All 12 Frontend routes HTTP 200
            for p in [
                "/",
                "/home",
                "/auth",
                "/onboarding",
                "/restaurants",
                "/restaurants/R001",
                "/recommendations",
                "/chat",
                "/cart",
                "/checkout",
                "/orders",
                "/profile",
            ]:
                rf = c.get(f"http://127.0.0.1:3000{p}")
                if rf.status_code != 200:
                    errors.append(f"FE {p} returned HTTP {rf.status_code}")
            print(
                "FE_ALL_12_ROUTES: OK"
                if not any("FE " in e for e in errors)
                else "FE_ROUTE_ISSUES"
            )
    finally:
        if user_id:
            with get_session_factory()() as db:
                db.execute(
                    text("DELETE FROM agent_audit_logs WHERE user_id = :id"), {"id": user_id}
                )
                db.execute(text("DELETE FROM users WHERE id = :id"), {"id": user_id})
                db.commit()
            print("DEMO_USER_CLEANED_UP: True")

    print("ERRORS_FOUND:", errors)


if __name__ == "__main__":
    main()
