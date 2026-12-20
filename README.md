# Washdeck V1

A marketplace for laundry shops in Nigeria. Shops list their services and prices. Customers find a shop nearby, send an order request and follow it live until it's done.

Pickup, delivery and payment are arranged directly between the shop and the customer, outside the app.

**Live app:** https://washdeck-weld.vercel.app. You can also [run it locally](#run-it-locally).

## What it does

| Find a shop | Order |
|---|---|
| ![Map of shops near Yaba, with one shop's details open](screenshots/find-a-shop.png) | ![Order form with services, quantities and an estimated total](screenshots/order-form.png) |

| The shop gets an alert | The customer sees the answer live |
|---|---|
| ![The shop's order list with a new order alert](screenshots/shop-orders.png) | ![An accepted order showing the shop's phone number](screenshots/order-accepted.png) |

**Customers** can:

- browse all shops, or search by name, by area or by their own location, on a list or a map
- order from one shop and see an estimated total
- follow the order live, and cancel it until the shop starts work
- rate the shop once the order is completed

**Shop owners** can:

- set up one shop with a map pin, opening hours, services and prices
- get an alert with a sound when an order arrives
- accept or decline it, then move it through in progress, ready and completed
- pause new orders at any time

The shop and the customer see each other's phone number only after the shop accepts.

## Built with

| Part | Tools |
|---|---|
| Client | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router |
| Server | Node, Express, TypeScript, Zod |
| Database | Postgres with Drizzle ORM |
| Sign-in | Clerk |
| Live updates | Socket.IO |
| Maps | Leaflet with OpenStreetMap, and Nominatim for area search |
| Tests | Vitest |

## How it fits together

```mermaid
flowchart LR
  subgraph Browser
    UI[React client]
  end
  subgraph Server[One Node process]
    API[Express API]
    WS[Socket.IO]
  end
  Clerk[Clerk]
  DB[(Postgres)]
  OSM[OpenStreetMap and Nominatim]

  UI -->|REST with session token| API
  WS -->|order changed| UI
  UI -->|sign in| Clerk
  UI -->|map tiles, area search| OSM
  API -->|verify token, save role| Clerk
  WS -->|verify token| Clerk
  API --> DB
  API -->|notify| WS
```

- **The database is the source of truth.** Live messages carry only an order's id and status. The client then loads the details from the API, so a missed message can't leave it wrong for long. If the live connection drops, the client checks every 15 seconds and reconnects by itself.
- **The server decides.** It works out totals from its own prices and checks the user's role, then ownership, on every private route. Someone else's order returns 404, so ids can't be probed.
- **Prices are copied into each order.** Changing a price later doesn't change past orders.

### Order status

```mermaid
stateDiagram-v2
  [*] --> requested
  requested --> accepted: shop
  requested --> rejected: shop
  requested --> cancelled: customer
  accepted --> in_progress: shop
  accepted --> cancelled: customer
  in_progress --> ready: shop
  ready --> completed: shop
```

The expected status is part of each update (`UPDATE ... WHERE status = ...`). If the customer cancels at the moment the shop starts work, only one of them succeeds and the other is told why.

## Run it locally

You need Node 22.12 or newer, Postgres, and a free [Clerk](https://clerk.com) application.

1. Create an empty Postgres database called `laundry-pay`.
2. Install the packages:

   ```bash
   cd server && npm install
   cd ../client && npm install
   ```

3. In both `server/` and `client/`, copy `.env.example` to `.env`. Fill in your database password and the keys from your Clerk dashboard. If the password contains symbols such as `@` or `#`, URL-encode them.
4. Create the tables:

   ```bash
   cd server && npm run db:push
   ```

5. Start each part in its own terminal:

   ```bash
   cd server && npm run dev
   cd client && npm run dev
   ```

6. Open http://localhost:5173. To see both sides, sign up as a customer in one browser and as a shop owner in another.

### Tests

```bash
cd server && npm test
```

The tests are in `server/tests`. They use the database in `server/.env` and delete the rows they create. They cover roles and ownership, every possible order status change, simultaneous updates, and who receives live messages.

## Tradeoffs

- **Clerk handles sign-in.** It's an outside dependency, chosen to spend the time on ordering instead of login screens.
- **One server.** Live connections and request limits are kept in memory. Running several servers would need a shared store such as Redis.
- **No payments.** Totals are estimates, and the final price is agreed offline.
- **Distances use the Haversine formula, not PostGIS.** An indexed bounding box narrows the search first, which is enough at this scale.
- **Roles are permanent.** A user picks customer or shop owner once.
- **One shop per owner.** Several branches would need a way to switch between shops.
- **Live connections check the session only when they open.** Signing out closes the connection in that browser, but an expired session doesn't end one that is already open.
- **Area search uses the public Nominatim service.** It's free but meant for light use, so heavy traffic would need a paid or self-hosted one.
