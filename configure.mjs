import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const password = randomBytes(24).toString("hex");
writeFileSync(
  ".env",
  [
    "POSTGRES_PASSWORD=" + password,
    "DATABASE_URL=postgresql://postgres:" +
      password +
      "@127.0.0.1:5457/postgres",
    "ADMIN_KEY=" + randomBytes(24).toString("hex"),
    "",
  ].join("\n"),
  { flag: "wx", mode: 0o600 },
);
