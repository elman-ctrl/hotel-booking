# Casa Solé · Hotel booking

A fictional three-room island hotel built with Next.js, TypeScript, Tailwind CSS, Prisma and PostgreSQL. Guests can search by date and party size, create an account, reserve a room and cancel their own stays. Staff can pause new bookings without losing existing reservations.

![Desktop booking flow](template/previews/stay-1440.png)

[Mobile layout](template/previews/stay-390.png) · [Reservation API](frontend/app/api/stays/route.ts) · [Database schema](frontend/prisma/schema.prisma) · [Integration tests](frontend/tests.mjs)

## Run locally

Use Node 24, pnpm 10.28.2 and Docker Compose v2. Keep ports 5457 and 8185 available.

```sh
pnpm install --frozen-lockfile
pnpm run configure
docker compose up -d --wait
pnpm run setup
pnpm run build
pnpm start -p 8185 -H 127.0.0.1
```

The configuration step generates a private .env once. Keep it with the local database volume. For subsequent runs start Compose and the Next.js server. Stop PostgreSQL with `docker compose down`.

## Walkthrough

1. Open [the hotel](http://127.0.0.1:8185) and search for two guests over two nights. Palm Room totals $370 at $185 per night.
2. Select Reserve and create a fictional account using a unique test password. Confirm the demo booking.
3. Repeat the same search in another browser. The booked room disappears for overlapping dates. Cancel under My stays to restore availability.
4. Open Staff in the footer and enter the ADMIN_KEY generated in .env. Pause a room, inspect reservations and reopen it.

## Why overlapping requests cannot both win

Calendar days use UTC. The arrival day is occupied and the departure day is free. Each stay spans 1–30 nights. The server locks the selected room, checks capacity and availability status, computes the total in whole USD and inserts the stay and its nights in one transaction.

The Night table uses a composite primary key on room and day. A conflicting insert rolls back the entire stay and returns HTTP 409. Cancellation deletes the stay and cascades to its nights. The tests race two accounts and verify the winner, price, adjacent arrival, ownership checks and availability after cancellation.

Run `pnpm test` in another terminal against a fresh local demo. Tests create temporary-style guest accounts that persist in the demo database. CI uses a fresh PostgreSQL instance.

## Scope

Local portfolio demo only. No real bookings, payments or email. Passwords use salted scrypt. Only the digest of the current session token is stored. Each new login replaces the previous session. Before public deployment add rate limiting, session expiry, staff accounts, auditing and production migrations. Use fictional data only.

## Photography

Illustrative [Unsplash](https://unsplash.com/license) photographs of different properties. [Pool](https://images.unsplash.com/photo-1542314831-068cd1dbfeeb) · [Palm](https://images.unsplash.com/photo-1566665797739-1674de7a421a) · [Garden](https://images.unsplash.com/photo-1611892440504-42a792e24d32) · [Terrace](https://images.unsplash.com/photo-1582719478250-c89cae4dc85b)
