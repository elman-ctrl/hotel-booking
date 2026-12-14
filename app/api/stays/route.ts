import { PrismaClient, Prisma } from "../../../generated/db";
import { cookies } from "next/headers";
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
const db = new PrismaClient();
const send = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error: string, status = 400) => send({ error }, status);
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const iso = (n: number) => new Date(n).toISOString().slice(0, 10);
function valid(s: string) {
  return (
    typeof s === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    iso(Date.parse(s)) === s
  );
}
export async function POST(req: Request) {
  if (req.headers.get("content-type") !== "application/json")
    return fail("JSON required");
  const b = await req.json().catch(() => null);
  if (!b) return fail("Invalid request");
  const { action, handle, password, arrival, departure, guests, roomId, id } =
    b;
  const jar = await cookies();
  const guest = await db.guest.findUnique({
    where: { session: digest(jar.get("stay")?.value || "") },
  });
  const staff =
    !!process.env.ADMIN_KEY &&
    req.headers.get("x-key") === process.env.ADMIN_KEY;
  try {
    if (action === "join" || action === "login") {
      if (
        typeof handle !== "string" ||
        !/^[a-z0-9_-]{3,32}$/.test(handle) ||
        typeof password !== "string" ||
        password.length < 8 ||
        password.length > 100
      )
        return fail(
          "Use 3–32 lowercase letters, digits, _ or - and an 8–100 character password.",
        );
      const current = await db.guest.findUnique({ where: { handle } });
      const salt =
        current?.hash.split(".")[0] || randomBytes(16).toString("hex");
      const bytes = (await derive(password, salt, 64)) as Buffer;
      const token = randomBytes(32).toString("hex"),
        session = digest(token);
      if (action === "join") {
        await db.guest.create({
          data: { handle, hash: salt + "." + bytes.toString("hex"), session },
        });
      } else {
        if (
          !current ||
          !timingSafeEqual(
            bytes,
            Buffer.from(current.hash.split(".")[1], "hex"),
          )
        )
          return fail("Invalid login", 401);
        await db.guest.update({ where: { handle }, data: { session } });
      }
      jar.set("stay", token, {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
        secure: new URL(req.url).protocol === "https:",
      });
      return send({ handle });
    }
    if (action === "logout") {
      if (guest)
        await db.guest.updateMany({
          where: { session: guest.session },
          data: { session: null },
        });
      jar.delete("stay");
      return send({});
    }
    if (action === "admin" || action === "toggle") {
      if (!staff) return fail("Invalid staff key", 403);
      if (action === "toggle") {
        if (typeof roomId !== "string" || typeof b.active !== "boolean")
          return fail("Invalid room");
        await db.room.update({
          where: { id: roomId },
          data: { active: b.active },
        });
      }
      return send({
        rooms: await db.room.findMany(),
        stays: await db.stay.findMany({
          include: { guest: { select: { handle: true } } },
          orderBy: { arrival: "asc" },
        }),
      });
    }
    if (action === "mine")
      return send({
        handle: guest?.handle,
        stays: guest
          ? await db.stay.findMany({
              where: { guestId: guest.id },
              orderBy: { arrival: "asc" },
            })
          : [],
      });
    if (action === "cancel" && typeof id === "string") {
      if (!guest && !staff) return fail("Sign in first", 401);
      const result = await db.stay.deleteMany({
        where: { id, ...(staff ? {} : { guestId: guest!.id }) },
      });
      return result.count ? send({}) : fail("Booking unavailable", 404);
    }
    if (
      !valid(arrival) ||
      !valid(departure) ||
      arrival < iso(Date.now()) ||
      !Number.isInteger(guests) ||
      guests < 1 ||
      guests > 4
    )
      return fail("Check your dates and guests.");
    const length = (Date.parse(departure) - Date.parse(arrival)) / 86400000;
    if (length < 1 || length > 30) return fail("Choose 1 to 30 nights.");
    if (action === "search")
      return send(
        await db.room.findMany({
          where: {
            active: true,
            capacity: { gte: guests },
            stays: {
              none: { arrival: { lt: departure }, departure: { gt: arrival } },
            },
          },
          orderBy: { rate: "asc" },
        }),
      );
    if (action !== "reserve" || typeof roomId !== "string")
      return fail("Invalid request");
    if (!guest) return fail("Sign in first", 401);
    const result = await db.$transaction(async (tx) => {
      const [room] = await tx.$queryRaw<
        { rate: number }[]
      >`SELECT rate FROM "Room" WHERE id=${roomId} AND active AND capacity>=${guests} FOR UPDATE`;
      if (!room) return null;
      return tx.stay.create({
        data: {
          guestId: guest.id,
          roomId,
          arrival,
          departure,
          guests,
          total: length * room.rate,
          nights: {
            create: Array.from({ length }, (_, i) => ({
              roomId,
              day: iso(Date.parse(arrival) + i * 86400000),
            })),
          },
        },
      });
    });
    return result
      ? send(result, 201)
      : fail("Unavailable for this party.", 409);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return fail(
        action === "join"
          ? "Username taken"
          : "Dates just booked. Check availability again.",
        409,
      );
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025")
      return fail("Room unavailable", 404);
    throw e;
  }
}
