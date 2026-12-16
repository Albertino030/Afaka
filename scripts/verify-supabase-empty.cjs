const { Client } = require("pg");
const fs = require("fs");

if (fs.existsSync(".env")) process.loadEnvFile(".env");

async function verify() {
  const pgUrl = process.env.SUPABASE_DATABASE_URL || process.env.DIRECT_URL;
  const url = new URL(pgUrl);

  for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) {
    url.searchParams.delete(key);
  }

  const client = new Client({
    connectionString: url.toString(),
    ssl: {
      ca: fs.readFileSync("./certs/prod-ca-2021.crt", "utf8"),
      rejectUnauthorized: true
    }
  });

  try {
    await client.connect();

    const tables = await client.query(`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = 'public'
      ORDER BY tablename
    `);

    let total = 0;
    const nonEmpty = [];

    for (const row of tables.rows) {
      const name = row.tablename.replace(/"/g, '""');
      const result = await client.query(
        `SELECT COUNT(*)::bigint AS total FROM public."${name}"`
      );
      const count = Number(result.rows[0].total);
      total += count;

      console.log(`${row.tablename} : ${count}`);

      if (count > 0) nonEmpty.push(row.tablename);
    }

    console.log("\nNombre de tables :", tables.rows.length);
    console.log("Total des enregistrements :", total);
    console.log("Tables non vides :", nonEmpty.length
      ? nonEmpty.join(", ")
      : "Aucune");
  } finally {
    await client.end();
  }
}

verify().catch(error => {
  console.error("Erreur :", error.message);
  process.exitCode = 1;
});
