import { PrismaClient } from "./generated/db";
const db = new PrismaClient();
const rooms: [string, string, number, number, string][] = [
  ["palm", "Palm Room", 185, 2, "1566665797739-1674de7a421a"],
  ["garden", "Garden Suite", 270, 3, "1611892440504-42a792e24d32"],
  ["villa", "Terrace Villa", 395, 4, "1582719478250-c89cae4dc85b"],
];
async function seed() {
  for (const [id, name, rate, capacity, image] of rooms)
    await db.room.upsert({
      where: { id },
      update: {},
      create: { id, name, rate, capacity, image },
    });
}
seed().finally(() => db.$disconnect());
