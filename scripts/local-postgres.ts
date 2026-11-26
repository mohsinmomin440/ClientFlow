import fs from "fs";
import path from "path";
import EmbeddedPostgres from "embedded-postgres";

const PORT = Number(process.env.PGPORT || 5432);
const DATA_DIR = path.resolve(process.cwd(), ".pgdata");

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: "postgres",
    password: "postgres",
    port: PORT,
    persistent: true,
  });

  const pgVersionFile = path.join(DATA_DIR, "PG_VERSION");
  if (!fs.existsSync(pgVersionFile)) {
    await pg.initialise();
  }

  await pg.start();

  for (const dbName of ["clientflow", "clientflow_test"]) {
    try {
      await pg.createDatabase(dbName);
      console.log(`Created database '${dbName}'.`);
    } catch {
      console.log(`Database '${dbName}' ready.`);
    }
  }

  console.log(
    `Local PostgreSQL running on postgresql://postgres:postgres@127.0.0.1:${PORT}/clientflow?schema=public`
  );

  const shutdown = async () => {
    console.log("Stopping local PostgreSQL...");
    await pg.stop();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await new Promise(() => {});
}

main().catch((err) => {
  console.error("Failed to start local PostgreSQL:", err);
  process.exit(1);
});
