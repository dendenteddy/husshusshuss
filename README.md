# TruckTrack

Dispatch and delivery tracking for regional carriers. One Next.js app with three surfaces, styled from the TruckTrack design system (cobalt + signal lime, Archivo / IBM Plex).

| Surface | Path | Device |
| --- | --- | --- |
| Customer landing | `/` | Mobile |
| Order chat (LINE-style): photo, type, call, form, voice | `/order` | Mobile |
| Order confirmed + live tracking | `/order/confirmed?id=TT-…` | Mobile |
| HQ login | `/hq/login` | Laptop |
| HQ dashboard: KPIs, live route map, drivers, route editor, orders table | `/hq` | Laptop |
| Driver login | `/driver/login` | Mobile |
| Driver overview: clock in/out, progress, weather, map, next stop | `/driver` | Mobile |
| Scan parcel: QR camera or code, delivered / couldn't deliver | `/driver/scan` | Mobile |

Demo logins: HQ `dispatch@trucktrack.jp` / `demo1234` · Drivers `D-101`, `D-102`, `D-103`, PIN `1234`.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

## Deploy to Vercel

Push this folder to a GitHub repo, then in Vercel: **Add New → Project → import the repo**. Vercel detects Next.js; no settings or environment variables are needed. (Or run `npx vercel` in this folder.)

## How the demo works

All data lives in `lib/store.tsx` and is saved in the browser (localStorage), synced across tabs. Open the customer chat, HQ and driver app in three tabs and an order flows through all of them: placed → appears in HQ → assigned → on the driver's route → scanned as delivered → the customer's tracking page updates. HQ has **Reset demo data** in the side nav.

## Where your backend plugs in

Every spot is marked `TODO` in the code.

| Action task | Where |
| --- | --- |
| LINE Login + chatbot (Messaging API / LIFF) | `app/page.tsx`, `app/order/OrderChat.tsx` |
| Customer input (slip fields, Yamato-style 送り状) | `components/OrderForm.tsx` |
| Photo OCR of the slip | `onPhoto` in `app/order/OrderChat.tsx` |
| Voice API | `toggleRecord` in `app/order/OrderChat.tsx` |
| Order database | `createOrder`, `updateOrder` in `lib/store.tsx` |
| Authentication | `app/hq/login/page.tsx`, `app/driver/login/page.tsx` |
| Routing algorithm | `optimizeRoute` in `lib/store.tsx` (placeholder: by delivery window, then nearest stop) |
| Schedule & Route database, send route to driver | `sendRoute`, `routes` in `lib/store.tsx` |
| Driver status, clock in/out, delivered / returned | `clockIn`, `clockOut`, `markDelivered`, `markFailed` in `lib/store.tsx` |
| Notify customer (LINE / SMS) | `notify` in `lib/store.tsx` |
| Real map + GPS | `components/RouteMap.tsx` (swap for Google Maps / Mapbox); `placeFor` in `lib/data.ts` stands in for geocoding |
| Weather | `Weather` in `app/driver/page.tsx` (Open-Meteo, free, no key) |

## Design tokens

Colours, type sizes, spacing (4px grid only) and radii are in `tailwind.config.ts` and `app/globals.css`, copied from the design system's `tokens.json`. Use those classes rather than new values so spacing stays consistent.
