import { Hono } from "hono";
import { createRequestHandler } from "react-router";
import { createPrisma } from "../app/prisma.server";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

const app = new Hono<{ Bindings: Env }>();

app.get("/api/health", async (c) => {
  const prisma = createPrisma();
  await prisma.$queryRaw`SELECT 1`;
  await c.env.BUCKET.head("health");
  return c.json({ ok: true });
});
app.all("*", (c) => requestHandler(c.req.raw));

export default app;
