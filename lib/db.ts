import { PrismaClient } from "@prisma/client";
const shared=globalThis as typeof globalThis & {auroraDb?:PrismaClient};
export const db=shared.auroraDb??new PrismaClient();
shared.auroraDb=db;
