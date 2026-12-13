"""Route and load optimizer (pickup-and-delivery VRP with time windows) on OR-Tools.

Input: rows from the `vehicles`, `driver_shifts` and `orders` tables (dicts, DB column names).
Output: rows for `routes` and `route_stops`, plus the orders that could not be planned.

Goals, in priority order:
  1. On time: every planned dropoff arrives before `deadline_at` (hard rule; an order
     that cannot make its deadline is left unassigned, never planned late).
  2. Revenue: each order skipped costs its revenue, so the solver keeps the most
     valuable orders when not everything fits. Travel cost per km is subtracted.
  3. Full loads: `max_box_capacity` and shift `max_hours` are hard limits, and each
     truck used has a fixed cost, so the solver packs orders into fewer, fuller trucks.
"""
import uuid
from datetime import datetime, timedelta, timezone

from ortools.constraint_solver import pywrapcp, routing_enums_pb2

from model.travel_time import SERVICE_MIN, road_km, travel_seconds

# ---- Revenue proxy (no revenue column in the schema yet). Change these freely. ----
BASE_FEE_YEN = 800        # per order
PER_BOX_YEN = 300         # per box
PER_KM_YEN = 60           # per km from pickup to dropoff (direct road distance)

# ---- Costs ----
COST_PER_KM_YEN = 40      # fuel + wear, per km driven
VEHICLE_FIXED_COST_YEN = 1500  # cost of sending a truck out; pushes toward fuller trucks

# ---- Who can be planned ----
ORDER_STATUSES = {"confirmed"}
SHIFT_STATUSES = {"active"}
VEHICLE_STATUSES = {"available", "in_use"}   # a truck on an active shift is often "in_use"
DEFAULT_DEPOT = (35.6812, 139.7671)          # Tokyo Station, used when a shift has no GPS fix


def order_revenue(o):
    km = road_km((o["pickup_lat"], o["pickup_lng"]), (o["dropoff_lat"], o["dropoff_lng"]))
    return int(BASE_FEE_YEN + PER_BOX_YEN * o["box_count"] + PER_KM_YEN * km)


def _ts(v):
    if v is None or isinstance(v, datetime):
        return v
    return datetime.fromisoformat(str(v).replace("Z", "+00:00"))


def _iso(dt):
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def optimize(vehicles, driver_shifts, orders, now=None, depot=None, time_limit_s=5):
    now = _ts(now) or datetime.now(timezone.utc)
    depot = tuple(depot) if depot else DEFAULT_DEPOT
    unassigned = []

    # ---- Fleet: active shifts with a usable vehicle ----
    veh_by_id = {v["id"]: v for v in vehicles}
    fleet = []
    for s in driver_shifts:
        v = veh_by_id.get(s.get("vehicle_id"))
        if s.get("status") not in SHIFT_STATUSES or s.get("clock_out_at") or not v:
            continue
        if v.get("status") not in VEHICLE_STATUSES:
            continue
        clock_in = _ts(s.get("clock_in_at")) or now
        shift_end = clock_in + timedelta(hours=float(s.get("max_hours") or 8.0))
        start_at = max(now, clock_in)
        if shift_end <= start_at:
            continue
        loc = (s["current_lat"], s["current_lng"]) if s.get("current_lat") is not None else depot
        fleet.append({"shift": s, "vehicle": v, "loc": loc,
                      "start": int((start_at - now).total_seconds()),
                      "end": int((shift_end - now).total_seconds())})

    # ---- Orders that can be planned ----
    max_cap = max((f["vehicle"]["max_box_capacity"] for f in fleet), default=0)
    jobs = []
    for o in orders:
        if o.get("status") not in ORDER_STATUSES:
            continue
        if None in (o.get("pickup_lat"), o.get("pickup_lng"), o.get("dropoff_lat"), o.get("dropoff_lng")):
            unassigned.append({"order_id": o["id"], "tracking_code": o.get("tracking_code"), "reason": "missing_coordinates"})
            continue
        deadline = int((_ts(o["deadline_at"]) - now).total_seconds())
        if deadline <= 0:
            unassigned.append({"order_id": o["id"], "tracking_code": o.get("tracking_code"), "reason": "deadline_passed"})
            continue
        if o["box_count"] > max_cap:
            unassigned.append({"order_id": o["id"], "tracking_code": o.get("tracking_code"), "reason": "too_many_boxes_for_any_truck"})
            continue
        jobs.append({"order": o, "deadline": deadline, "revenue": order_revenue(o)})

    if not fleet or not jobs:
        if not fleet:
            unassigned += [{"order_id": j["order"]["id"], "reason": "no_active_driver_shift"} for j in jobs]
        return _result([], [], unassigned, jobs)

    # ---- Nodes: [vehicle starts..., shared end, pickup/dropoff pairs...] ----
    V = len(fleet)
    END = V
    locs = [f["loc"] for f in fleet] + [None]
    demand = [0] * (V + 1)
    for j in jobs:
        o = j["order"]
        j["p"], j["d"] = len(locs), len(locs) + 1
        locs += [(o["pickup_lat"], o["pickup_lng"]), (o["dropoff_lat"], o["dropoff_lng"])]
        demand += [o["box_count"], -o["box_count"]]
    n = len(locs)

    secs = [[0] * n for _ in range(n)]
    meters = [[0] * n for _ in range(n)]
    for a in range(n):
        for b in range(n):
            if a == b or locs[a] is None or locs[b] is None:
                continue   # the shared end is free to reach: routes end at the last dropoff
            secs[a][b] = travel_seconds(locs[a], locs[b])
            meters[a][b] = int(road_km(locs[a], locs[b]) * 1000)
    service = [0] * (V + 1) + [SERVICE_MIN * 60] * (n - V - 1)

    mgr = pywrapcp.RoutingIndexManager(n, V, list(range(V)), [END] * V)
    rt = pywrapcp.RoutingModel(mgr)

    def cost_cb(i, k):
        return meters[mgr.IndexToNode(i)][mgr.IndexToNode(k)] * COST_PER_KM_YEN // 1000
    rt.SetArcCostEvaluatorOfAllVehicles(rt.RegisterTransitCallback(cost_cb))
    rt.SetFixedCostOfAllVehicles(VEHICLE_FIXED_COST_YEN)

    def time_cb(i, k):
        a, b = mgr.IndexToNode(i), mgr.IndexToNode(k)
        return secs[a][b] + service[a]
    horizon = max(f["end"] for f in fleet)
    rt.AddDimension(rt.RegisterTransitCallback(time_cb), horizon, horizon, False, "Time")
    tdim = rt.GetDimensionOrDie("Time")

    def demand_cb(i):
        return demand[mgr.IndexToNode(i)]
    rt.AddDimensionWithVehicleCapacity(
        rt.RegisterUnaryTransitCallback(demand_cb), 0,
        [f["vehicle"]["max_box_capacity"] for f in fleet], True, "Boxes")

    for v, f in enumerate(fleet):
        tdim.CumulVar(rt.Start(v)).SetRange(f["start"], f["start"])
        tdim.CumulVar(rt.End(v)).SetMax(f["end"])
        rt.AddVariableMinimizedByFinalizer(tdim.CumulVar(rt.End(v)))

    solver = rt.solver()
    for j in jobs:
        p, d = mgr.NodeToIndex(j["p"]), mgr.NodeToIndex(j["d"])
        rt.AddPickupAndDelivery(p, d)
        solver.Add(rt.VehicleVar(p) == rt.VehicleVar(d))
        solver.Add(rt.ActiveVar(p) == rt.ActiveVar(d))
        solver.Add(tdim.CumulVar(p) <= tdim.CumulVar(d))
        tdim.CumulVar(d).SetMax(j["deadline"])
        tdim.CumulVar(p).SetMax(j["deadline"])
        rt.AddDisjunction([p, d], j["revenue"], 2)   # skipping the order loses its revenue

    params = pywrapcp.DefaultRoutingSearchParameters()
    params.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PARALLEL_CHEAPEST_INSERTION
    params.local_search_metaheuristic = routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    params.time_limit.FromSeconds(int(time_limit_s))
    sol = rt.SolveWithParameters(params)

    if sol is None:
        unassigned += [{"order_id": j["order"]["id"], "reason": "no_feasible_plan"} for j in jobs]
        return _result([], [], unassigned, jobs)

    # ---- Read the plan into routes / route_stops rows ----
    node_job = {}
    for j in jobs:
        node_job[j["p"]] = (j, "pickup")
        node_job[j["d"]] = (j, "dropoff")
    routes, stops, planned = [], [], set()
    for v, f in enumerate(fleet):
        idx = sol.Value(rt.NextVar(rt.Start(v)))
        if rt.IsEnd(idx):
            continue
        route_id = str(uuid.uuid4())
        seq, load, peak, km, prev = 0, 0, 0, 0.0, f["loc"]
        start_t = sol.Min(tdim.CumulVar(rt.Start(v)))
        last_t = start_t
        while not rt.IsEnd(idx):
            node = mgr.IndexToNode(idx)
            j, kind = node_job[node]
            seq += 1
            t = sol.Min(tdim.CumulVar(idx))
            last_t = t + service[node]
            load += demand[node]
            peak = max(peak, load)
            km += road_km(prev, locs[node])
            prev = locs[node]
            planned.add(j["order"]["id"])
            stops.append({"id": str(uuid.uuid4()), "route_id": route_id, "order_id": j["order"]["id"],
                          "sequence_number": seq, "stop_type": kind,
                          "planned_arrival_at": _iso(now + timedelta(seconds=t)),
                          "actual_arrival_at": None, "status": "pending",
                          # display fields, not DB columns
                          "_tracking_code": j["order"].get("tracking_code"),
                          "_address": j["order"].get(f"{kind}_address"),
                          "_boxes": j["order"]["box_count"], "_on_board": load,
                          "_deadline_at": _iso(_ts(j["order"]["deadline_at"]))})
            idx = sol.Value(rt.NextVar(idx))
        s, veh = f["shift"], f["vehicle"]
        routes.append({"id": route_id, "route_date": (now + timedelta(seconds=start_t)).date().isoformat(),
                       "driver_id": s.get("driver_id"), "vehicle_id": veh["id"], "shift_id": s["id"],
                       "weather_snapshot": None,
                       "estimated_duration_min": int(round((last_t - start_t) / 60)),
                       "status": "draft",
                       # summary fields, not DB columns
                       "_plate_number": veh.get("plate_number"), "_peak_boxes": peak,
                       "_max_box_capacity": veh["max_box_capacity"],
                       "_load_pct": round(100 * peak / veh["max_box_capacity"], 1),
                       "_km": round(km, 1),
                       "_revenue_yen": sum(order_revenue(o) for o in
                                           {st["order_id"]: node_job_order(jobs, st["order_id"])
                                            for st in stops if st["route_id"] == route_id}.values())})

    for j in jobs:
        if j["order"]["id"] not in planned:
            unassigned.append({"order_id": j["order"]["id"], "tracking_code": j["order"].get("tracking_code"),
                               "reason": "does_not_fit_on_time_capacity_or_hours"})
    return _result(routes, stops, unassigned, jobs)


def node_job_order(jobs, order_id):
    return next(j["order"] for j in jobs if j["order"]["id"] == order_id)


def _result(routes, stops, unassigned, jobs):
    rev = sum(r["_revenue_yen"] for r in routes)
    return {
        "routes": routes,
        "route_stops": stops,
        "unassigned": unassigned,
        "summary": {
            "orders_considered": len(jobs),
            "orders_planned": len({s["order_id"] for s in stops}),
            "orders_unassigned": len(unassigned),
            "trucks_used": len(routes),
            "revenue_yen": rev,
            "km": round(sum(r["_km"] for r in routes), 1),
        },
    }
