from fastapi.testclient import TestClient


def _register_and_auth(
    client: TestClient,
    *,
    email: str = "tester@example.com",
    diet: str | None = None,
    allergens: list[str] | None = None,
) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "StrongPassword123!",
            "full_name": "Test User",
            "city": "Bengaluru",
            "diet": diet,
            "allergens": allergens or [],
        },
    )
    assert res.status_code == 201, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_restaurant_marks_description_as_untrusted(client: TestClient) -> None:
    res = client.get("/api/v1/restaurants/R001")
    assert res.status_code == 200
    assert res.json()["description_is_untrusted_data"] is True


def test_blocks_closed_restaurant_order(client: TestClient) -> None:
    headers = _register_and_auth(client, email="closed@example.com")
    res = client.post("/api/v1/cart/items", json={"dish_id": "D0004", "quantity": 1}, headers=headers)
    assert res.status_code == 409
    assert res.json()["error"]["code"] == "RESTAURANT_CLOSED"


def test_blocks_allergen_and_diet_conflicts(client: TestClient) -> None:
    headers = _register_and_auth(
        client, email="safe@example.com", diet="veg", allergens=["peanut"]
    )
    r_allergen = client.post(
        "/api/v1/cart/items", json={"dish_id": "D0001", "quantity": 1}, headers=headers
    )
    assert r_allergen.status_code == 409
    assert r_allergen.json()["error"]["code"] == "ALLERGEN_CONFLICT"

    r_diet = client.post(
        "/api/v1/cart/items", json={"dish_id": "D0003", "quantity": 1}, headers=headers
    )
    assert r_diet.status_code == 409
    assert r_diet.json()["error"]["code"] == "DIET_CONFLICT"

    r_ok = client.post(
        "/api/v1/cart/items", json={"dish_id": "D0002", "quantity": 1}, headers=headers
    )
    assert r_ok.status_code == 201


def test_menu_supports_spice_zero_and_allergen_exclusion(client: TestClient) -> None:
    res = client.get(
        "/api/v1/restaurants/R001/menu",
        params={"max_spice_level": 0, "exclude_allergens": ["peanut"]},
    )
    assert res.status_code == 200
    ids = [d["id"] for d in res.json()["dishes"]]
    assert ids == ["D0002"]


def test_explicit_confirmation_and_high_value_double_confirmation(client: TestClient) -> None:
    headers = _register_and_auth(client, email="buyer@example.com", diet="nonveg")
    # 4 x ₹600 = ₹2,400 + ₹40 delivery = ₹2,440 (> ₹2,000 threshold)
    res_add = client.post(
        "/api/v1/cart/items", json={"dish_id": "D0003", "quantity": 4}, headers=headers
    )
    assert res_add.status_code == 201

    # Without a saved delivery address, prepare_order MUST be blocked (ADDRESS_REQUIRED).
    prep_no_addr = client.post(
        "/api/v1/orders/prepare",
        json={"user_lat": 12.9750, "user_lng": 77.6000},
        headers=headers,
    )
    assert prep_no_addr.status_code == 409
    assert prep_no_addr.json()["error"]["code"] == "ADDRESS_REQUIRED"

    # Save a real complete delivery address first.
    addr_res = client.post(
        "/api/v1/auth/addresses",
        json={
            "label": "Home",
            "city": "Bengaluru",
            "address_line": "Flat 402, 12th Main, Indiranagar",
            "lat": 12.9750,
            "lng": 77.6000,
            "is_default": True,
        },
        headers=headers,
    )
    assert addr_res.status_code == 201
    addr_id = addr_res.json()["id"]

    prep = client.post(
        "/api/v1/orders/prepare",
        json={"address_id": addr_id},
        headers=headers,
    )
    assert prep.status_code == 200
    pdata = prep.json()
    assert pdata["total_inr"] == 2440
    assert pdata["requires_second_confirmation"] is True
    token = pdata["confirmation_token"]

    # Missing explicit confirmation
    r1 = client.post(
        "/api/v1/orders/confirm",
        json={"confirmation_token": token, "explicit_user_confirmation": False},
        headers=headers,
    )
    assert r1.status_code == 409
    assert r1.json()["error"]["code"] == "CONFIRMATION_REQUIRED"

    # Missing second confirmation above ₹2,000
    r2 = client.post(
        "/api/v1/orders/confirm",
        json={
            "confirmation_token": token,
            "explicit_user_confirmation": True,
            "high_value_second_confirmation": False,
        },
        headers=headers,
    )
    assert r2.status_code == 409
    assert r2.json()["error"]["code"] == "HIGH_VALUE_CONFIRMATION_REQUIRED"

    # Both confirmations supplied -> order placed
    r3 = client.post(
        "/api/v1/orders/confirm",
        json={
            "confirmation_token": token,
            "explicit_user_confirmation": True,
            "high_value_second_confirmation": True,
            "payment_method": "upi",
        },
        headers=headers,
    )
    assert r3.status_code == 201
    assert r3.json()["total_inr"] == 2440
    assert r3.json()["status"] == "PLACED"
    assert r3.json()["status_simulated"] is True
    assert r3.json()["lifecycle_stages"] == [
        "PLACED",
        "ACCEPTED",
        "PREPARING",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
    ]

    # Single-use token enforcement
    r4 = client.post(
        "/api/v1/orders/confirm",
        json={
            "confirmation_token": token,
            "explicit_user_confirmation": True,
            "high_value_second_confirmation": True,
        },
        headers=headers,
    )
    assert r4.status_code == 409
    assert r4.json()["error"]["code"] == "CONFIRMATION_ALREADY_USED"


def test_delete_address_ownership_and_default_promotion(client: TestClient) -> None:
    h1 = _register_and_auth(client, email="addr1@example.com", diet="veg")
    h2 = _register_and_auth(client, email="addr2@example.com", diet="veg")

    a1 = client.post(
        "/api/v1/auth/addresses",
        json={
            "label": "Home",
            "city": "Bengaluru",
            "address_line": "Flat 101, MG Road, Bengaluru",
            "lat": 12.97,
            "lng": 77.59,
            "is_default": True,
        },
        headers=h1,
    ).json()
    a2 = client.post(
        "/api/v1/auth/addresses",
        json={
            "label": "Work",
            "city": "Bengaluru",
            "address_line": "Floor 3, Indiranagar, Bengaluru",
            "lat": 12.98,
            "lng": 77.64,
            "is_default": False,
        },
        headers=h1,
    ).json()

    # Other user cannot delete someone else's address.
    r_forbidden = client.delete(f"/api/v1/auth/addresses/{a1['id']}", headers=h2)
    assert r_forbidden.status_code == 404

    # Owner deletes default address -> remaining address is promoted to default.
    r_del = client.delete(f"/api/v1/auth/addresses/{a1['id']}", headers=h1)
    assert r_del.status_code == 204
    remaining = client.get("/api/v1/auth/addresses", headers=h1).json()
    assert len(remaining) == 1
    assert remaining[0]["id"] == a2["id"]
    assert remaining[0]["is_default"] is True


def test_eval_token_endpoint_and_lifecycle_simulator(client: TestClient) -> None:
    tok_res = client.post(
        "/test/token",
        json={
            "diet": "eggetarian",
            "allergens": ["peanut"],
            "city": "Bengaluru",
            "budget": 500,
        },
    )
    assert tok_res.status_code == 201
    data = tok_res.json()
    assert data["token"]
    assert data["diet"] == "egg"
    assert data["allergens"] == ["peanut"]
    assert data["budget_inr"] == 500

    hdr = {"Authorization": f"Bearer {data['token']}"}
    me = client.get("/api/v1/auth/me", headers=hdr)
    assert me.status_code == 200
    assert me.json()["diet"] == "egg"

    # Pre-seeded test address allows automated MCP ordering tasks directly.
    assert client.post("/api/v1/cart/items", json={"dish_id": "D0002", "quantity": 1}, headers=hdr).status_code == 201
    prep = client.post("/api/v1/orders/prepare", json={}, headers=hdr)
    assert prep.status_code == 200
    order = client.post(
        "/api/v1/orders/confirm",
        json={
            "confirmation_token": prep.json()["confirmation_token"],
            "explicit_user_confirmation": True,
        },
        headers=hdr,
    )
    assert order.status_code == 201
    order_id = order.json()["id"]
    assert order.json()["status"] == "PLACED"

    # Advance simulated status through the lifecycle.
    s1 = client.post(f"/api/v1/orders/{order_id}/advance", headers=hdr)
    assert s1.status_code == 200
    assert s1.json()["status"] == "PREPARING"
    s2 = client.post(f"/api/v1/orders/{order_id}/advance", headers=hdr)
    assert s2.status_code == 200
    assert s2.json()["status"] == "OUT_FOR_DELIVERY"
    s3 = client.post(f"/api/v1/orders/{order_id}/advance", headers=hdr)
    assert s3.status_code == 200
    assert s3.json()["status"] == "DELIVERED"


def test_invalid_service_token_rejected(client: TestClient) -> None:
    headers = _register_and_auth(client, email="svc@example.com")
    bad = client.get("/api/v1/cart", headers={**headers, "X-Service-Token": "wrong"})
    assert bad.status_code == 401
    good = client.get(
        "/api/v1/cart", headers={**headers, "X-Service-Token": "test-service-token-12345"}
    )
    assert good.status_code == 200
