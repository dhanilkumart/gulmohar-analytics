import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import argon2 from "argon2";
import { PrismaClient } from "@prisma/client";
import { restaurantConfig } from "../src/config/restaurant";

async function main() {
  if (existsSync(".env")) {
    for (const [key, value] of Object.entries(parseEnv(readFileSync(".env", "utf8")))) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }

  const username = (process.env.SUPERUSER_USERNAME ?? process.env.SUPERUSER_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.SUPERUSER_PASSWORD ?? "";
  const displayName = (process.env.SUPERUSER_NAME ?? "Superuser").trim();

  if (!username || password.length < 8) {
    console.error("SUPERUSER_USERNAME (or SUPERUSER_EMAIL) and SUPERUSER_PASSWORD (min 8 chars) are required.");
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient();
  try {
    const outlet = await prisma.outlet.findUnique({
      where: { code: restaurantConfig.outletCode },
      select: { organizationId: true },
    });
    if (!outlet) {
      console.error("Active outlet not found.");
      process.exitCode = 1;
      return;
    }

    const existing = await prisma.userAccount.findFirst({
      where: { organizationId: outlet.organizationId, username },
      select: { id: true, role: true },
    });

    if (existing) {
      if (existing.role === "SUPERUSER") {
        console.log("Superuser account already exists. No changes made.");
        return;
      }
      console.error("Account already exists with a non-SUPERUSER role. Refusing to silently promote or overwrite.");
      process.exitCode = 1;
      return;
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.userAccount.create({
      data: {
        organizationId: outlet.organizationId,
        username,
        displayName,
        passwordHash,
        role: "SUPERUSER",
        isActive: true,
      },
    });
    console.log("Initial Superuser account created.");
  } finally {
    await prisma.$disconnect();
  }
}

void main();
