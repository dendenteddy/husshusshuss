"""Travel time and distance between two lat/lng points.

Straight-line (haversine) distance times a road factor, at an average city speed.
Swap `travel_seconds` for a real routing API (Google, Mapbox, OSRM) later; nothing
else in the model needs to change.
"""
import math

ROAD_FACTOR = 1.3      # roads are ~30% longer than a straight line
AVG_SPEED_KMH = 25.0   # average truck speed in the city, incl. traffic
SERVICE_MIN = 8        # minutes spent at each pickup or dropoff stop


def haversine_km(a, b):
    lat1, lng1 = a
    lat2, lng2 = b
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def road_km(a, b):
    return haversine_km(a, b) * ROAD_FACTOR


def travel_seconds(a, b):
    return int(round(road_km(a, b) / AVG_SPEED_KMH * 3600))
