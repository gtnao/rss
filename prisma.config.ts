import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  // The schema engine refuses to start without a URL, even for
  // `migrate diff` between an empty database and the schema, which connects
  // to nothing. D1 itself is reached through wrangler, never through this.
  datasource: { url: "file:./prisma/unused.db" },
});
