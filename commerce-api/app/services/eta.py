import math


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Compute great-circle distance between two coordinates in kilometers."""
    radius_km = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return radius_km * c


def calculate_eta(
    *,
    rest_lat: float,
    rest_lng: float,
    user_lat: float,
    user_lng: float,
    prep_minutes: int,
    average_speed_kmph: float = 20.0,
    dispatch_overhead_minutes: int = 5,
    road_distance_factor: float = 1.3,
) -> dict[str, int | float]:
    """Calculate delivery ETA = prep_minutes + travel_time + dispatch_overhead."""
    straight_km = haversine_km(rest_lat, rest_lng, user_lat, user_lng)
    routed_km = straight_km * road_distance_factor
    travel_minutes = max(1, math.ceil((routed_km / average_speed_kmph) * 60.0))
    eta_minutes = prep_minutes + travel_minutes + dispatch_overhead_minutes
    return {
        "distance_km": round(straight_km, 2),
        "prep_minutes": prep_minutes,
        "travel_minutes": travel_minutes,
        "dispatch_overhead_minutes": dispatch_overhead_minutes,
        "eta_minutes": eta_minutes,
    }
