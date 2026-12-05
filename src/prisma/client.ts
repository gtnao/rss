import { env } from "cloudflare:workers";
import { PrismaD1 } from "@prisma/adapter-d1";
import { PrismaClient } from "./generated/client";

export type Database = PrismaClient;

export function getPrisma(): Database {
  client ??= new PrismaClient({ adapter: new PrismaD1(env.DB) });
  return client;
}

let client: PrismaClient | undefined;
