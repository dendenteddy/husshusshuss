"""Test the optimizer and check that the plan breaks no rules.

    python test_model.py                        # random data, new every run
    python test_model.py --seed 7 --orders 60   # repeatable random data
    python test_model.py data/my_input.json     # your own data
"""
import argparse
import json
import random
from datetime import datetime, timedelta, timezone

from model.optimizer import optimize


def parse(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def random_data(n_orders, n_trucks, seed):
    rng = random.Random(seed)
    now = datetime.now(timezone.utc).replace(microsecond=0)
    point = lambda: (35.68 + rng.uniform(-0.08, 0.08), 139.72 + rng.uniform(-0.12, 0.12))
    vehicles, shifts, orders = [], [], []
    for i in range(n_trucks):
        vehicles.append({"id": f"v{i}", "plate_number": f"TRUCK-{i + 1}",
                         "max_box_capacity": rng.choice([30, 40, 50]), "status": "available"})
        lat, lng = point()
        shifts.append({"id": f"s{i}", "driver_id": f"d{i}", "vehicle_id": f"v{i}", "status": "active",
                       "clock_in_at": now.isoformat(), "max_hours": 8.0, "current_lat": lat, "current_lng": lng})
    for i in range(n_orders):
        (plat, plng), (dlat, dlng) = point(), point()
        orders.append({"id": f"o{i}", "tracking_code": f"TT-{1000 + i}", "status": "confirmed",
                       "pickup_lat": plat, "pickup_lng": plng, "dropoff_lat": dlat, "dropoff_lng": dlng,
                       "box_count": rng.randint(1, 12),
                       "deadline_at": (now + timedelta(minutes=rng.randint(60, 480))).isoformat()})
    return {"now": now.isoformat(), "vehicles": vehicles, "driver_shifts": shifts, "orders": orders}


def check(data, plan):
    """Return a list of broken rules (empty means the plan is valid)."""
    now = parse(data["now"]) if data.get("now") else datetime.now(timezone.utc)
    orders = {o["id"]: o for o in data["orders"]}
    trucks = {v["id"]: v for v in data["vehicles"]}
    shifts = {s["id"]: s for s in data["driver_shifts"]}
    problems, seen_orders = [], set()
    for r in plan["routes"]:
        stops = sorted((s for s in plan["route_stops"] if s["route_id"] == r["id"]),
                       key=lambda s: s["sequence_number"])
        shift = shifts[r["shift_id"]]
        clock_in = parse(shift["clock_in_at"]) if shift.get("clock_in_at") else now
        shift_end = clock_in + timedelta(hours=float(shift.get("max_hours") or 8))
        load, on_board = 0, set()
        for s in stops:
            o = orders[s["order_id"]]
            code = o.get("tracking_code", o["id"])
            arrive = parse(s["planned_arrival_at"])
            if s["stop_type"] == "pickup":
                if o["id"] in seen_orders:
                    problems.append(f"{code}: planned twice")
                seen_orders.add(o["id"])
                on_board.add(o["id"])
                load += o["box_count"]
            else:
                if o["id"] not in on_board:
                    problems.append(f"{code}: dropoff before pickup")
                on_board.discard(o["id"])
                load -= o["box_count"]
                if arrive > parse(o["deadline_at"]):
                    problems.append(f"{code}: late")
            if load > trucks[r["vehicle_id"]]["max_box_capacity"]:
                problems.append(f"{code}: truck over capacity")
            if arrive > shift_end:
                problems.append(f"{code}: after shift end")
        if on_board:
            problems.append(f"route {r['id']}: {len(on_board)} orders never dropped off")
    return problems


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input", nargs="?", help="JSON file; leave out for random data")
    ap.add_argument("--orders", type=int, default=30)
    ap.add_argument("--trucks", type=int, default=3)
    ap.add_argument("--seed", type=int, default=None)
    args = ap.parse_args()

    if args.input:
        with open(args.input) as f:
            data = json.load(f)
        data.setdefault("now", datetime.now(timezone.utc).isoformat())
    else:
        seed = args.seed if args.seed is not None else random.randrange(10000)
        print(f"Random data: {args.orders} orders, {args.trucks} trucks, seed {seed}")
        data = random_data(args.orders, args.trucks, seed)

    plan = optimize(data["vehicles"], data["driver_shifts"], data["orders"],
                    now=data["now"], depot=data.get("depot"))
    s = plan["summary"]
    print(f"Planned {s['orders_planned']} orders on {s['trucks_used']} trucks, "
          f"{s['orders_unassigned']} unassigned, revenue ¥{s['revenue_yen']:,}")
    problems = check(data, plan)
    print("PASS: no rules broken" if not problems else "FAIL:\n  " + "\n  ".join(problems))
    raise SystemExit(1 if problems else 0)


if __name__ == "__main__":
    main()
