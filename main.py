"""Run the route and load optimizer.

    python main.py                                   # uses data/sample_data.json
    python main.py data/my_input.json --out output/plan.json --time-limit 10

Input JSON: {"now": optional ISO time, "depot": optional [lat, lng],
             "vehicles": [...], "driver_shifts": [...], "orders": [...]}  (DB column names)
Output JSON: {"routes": [...], "route_stops": [...], "unassigned": [...], "summary": {...}}
Fields starting with "_" in routes are summary info, not DB columns.
"""
import argparse
import json
import os

from model.optimizer import optimize


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input", nargs="?", default="data/sample_data.json")
    ap.add_argument("--out", default="output/plan.json")
    ap.add_argument("--time-limit", type=int, default=5, help="solver seconds")
    args = ap.parse_args()

    with open(args.input) as f:
        data = json.load(f)
    plan = optimize(data["vehicles"], data["driver_shifts"], data["orders"],
                    now=data.get("now"), depot=data.get("depot"), time_limit_s=args.time_limit)

    names = {u["id"]: u.get("name") for u in data.get("users", [])}
    for r in plan["routes"]:
        r["_driver_name"] = names.get(r["driver_id"]) or r["driver_id"]

    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    with open(args.out, "w") as f:
        json.dump(plan, f, indent=2, ensure_ascii=False)

    s = plan["summary"]
    print(f"Planned {s['orders_planned']}/{s['orders_considered']} orders on {s['trucks_used']} trucks, "
          f"revenue ¥{s['revenue_yen']:,}, {s['km']} km")
    for r in plan["routes"]:
        n = sum(1 for st in plan["route_stops"] if st["route_id"] == r["id"]) // 2
        print(f"  {r['_plate_number']}: {n} orders, peak {r['_peak_boxes']}/{r['_max_box_capacity']} boxes "
              f"({r['_load_pct']}%), {r['estimated_duration_min']} min, {r['_km']} km, ¥{r['_revenue_yen']:,}")
    for u in plan["unassigned"]:
        print(f"  unassigned {u.get('tracking_code') or u['order_id']}: {u['reason']}")
    print(f"Wrote {args.out}")


if __name__ == "__main__":
    main()
