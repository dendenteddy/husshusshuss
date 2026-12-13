# TruckTrack

Dispatch and delivery tracking for regional carriers. One Next.js app with three surfaces, styled from the TruckTrack design system (cobalt + signal lime, Archivo / IBM Plex).

| Surface | Path | Device |
| --- | --- | --- |
| Customer landing: Order on LINE, order through website, call | `/` | Mobile |
| Order chat (LINE-style): photo, type, call, form, voice | `/order` | Mobile |
| Order confirmed + live tracking | `/order/confirmed?id=TT-…` | Mobile |
| HQ login | `/hq/login` | Laptop |
| HQ dashboard: KPIs, live route map, drivers, route editor, orders table | `/hq` | Laptop |
| Driver login | `/driver/login` | Mobile |
| Driver overview: clock in/out, progress, weather, map with Navigate on every stop, next stop | `/driver` | Mobile |
| Update status: live camera, QR scan, proof photo, delivered / couldn't deliver | `/driver/scan` | Mobile |
| LINE chatbot (real LINE Official Account) | `/api/line/webhook` | LINE app |

Demo logins: HQ `dispatch@trucktrack.jp` / `demo1234` · Drivers `D-101`, `D-102`, `D-103`, PIN `1234`.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

## Deploy to Vercel

Push this folder to a GitHub repo, then in Vercel: **Add New → Project → import the repo**. Vercel detects Next.js. The demo runs with no settings; the real LINE chatbot needs the setup below. (Or run `npx vercel` in this folder.)

## Real LINE chatbot

"Order on LINE" opens the TruckTrack LINE Official Account (`NEXT_PUBLIC_LINE_URL`, default `https://lin.ee/91dYNvY`). The chatbot asks the same questions as the demo chat, then the order appears in HQ with a **LINE** label. HQ gives it a TT- number and the customer gets it on LINE; delivered, couldn't-deliver and HQ's LINE messages reach the customer on LINE too.

1. Vercel → Storage → add **Upstash Redis** (holds chat progress and LINE orders until HQ picks them up).
2. LINE Official Account Manager → Settings → Messaging API → Enable. In the LINE Developers console, copy the **Channel secret** and issue a **Channel access token**.
3. Vercel → Settings → Environment Variables: `LINE_CHANNEL_SECRET`, `LINE_CHANNEL_ACCESS_TOKEN` (and `NEXT_PUBLIC_LINE_URL` to change the button's link). Redeploy.
4. LINE Developers console → Messaging API → Webhook URL `https://YOUR-SITE/api/line/webhook`, turn on **Use webhook**, press **Verify**.
5. Official Account Manager → Response settings: turn off auto-reply and greeting messages.

HQ picks up LINE orders while someone is signed in to `/hq` (it checks every 10 seconds). Because the demo keeps its data in the browser, LINE orders land in that HQ browser; they move to the shared database once `lib/store.tsx` is connected to Supabase.

## How the demo works

All data lives in `lib/store.tsx` and is saved in the browser (localStorage), synced across tabs. Open the customer chat, HQ and driver app in three tabs and an order flows through all of them: placed → appears in HQ → assigned → on the driver's route → scanned as delivered → the customer's tracking page updates. HQ has **Reset demo data** in the side nav.

## Where your backend plugs in

Every spot is marked `TODO` in the code.

| Action task | Where |
| --- | --- |
| LINE chatbot: done (`app/api/line/webhook`); LINE Login / LIFF still open | `app/api/line`, `lib/line-orders.ts` |
| Customer input (slip fields, Yamato-style 送り状) | `components/OrderForm.tsx` |
| Photo OCR of the slip | `onPhoto` in `app/order/OrderChat.tsx` |
| Voice API | `toggleRecord` in `app/order/OrderChat.tsx` |
| Order database | `createOrder`, `updateOrder` in `lib/store.tsx` |
| Authentication | `app/hq/login/page.tsx`, `app/driver/login/page.tsx` |
| Routing algorithm | `optimizeRoute` in `lib/store.tsx` (placeholder: by delivery window, then nearest stop) |
| Schedule & Route database, send route to driver | `sendRoute`, `routes` in `lib/store.tsx` |
| Driver status, clock in/out, delivered / returned | `clockIn`, `clockOut`, `markDelivered`, `markFailed` in `lib/store.tsx` |
| Notify customer: LINE done for chatbot orders (`sendLine` in `lib/store.tsx`); SMS still open | `notify` in `lib/store.tsx` |
| Real map + GPS | `components/RouteMap.tsx` (swap for Google Maps / Mapbox); `placeFor` in `lib/data.ts` stands in for geocoding |
| Weather | `Weather` in `app/driver/page.tsx` (Open-Meteo, free, no key) |

## Design tokens

Colours, type sizes, spacing (4px grid only) and radii are in `tailwind.config.ts` and `app/globals.css`, copied from the design system's `tokens.json`. Use those classes rather than new values so spacing stays consistent.
