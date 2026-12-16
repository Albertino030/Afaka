const { Client } = require("pg");
const fs = require("fs");

if (fs.existsSync(".env")) {
  process.loadEnvFile(".env");
}

async function test() {
  const pgUrl = process.env.SUPABASE_DATABASE_URL || process.env.DIRECT_URL;

  if (!pgUrl) {
    throw new Error("URL PostgreSQL introuvable dans .env");
  }

  const connectionUrl = new URL(pgUrl);

  for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) {
    connectionUrl.searchParams.delete(key);
  }

  const client = new Client({
    connectionString: connectionUrl.toString(),
    ssl: {
      ca: fs.readFileSync("./certs/prod-ca-2021.crt", "utf8"),
      rejectUnauthorized: true
    }
  });

  try {
    await client.connect();
    console.log("Connexion SSL Supabase : REUSSIE");

    const result = await client.query(
      "SELECT current_database() AS database, current_user AS utilisateur"
    );

    console.log("Base :", result.rows[0].database);
    console.log("Utilisateur :", result.rows[0].utilisateur);
  } finally {
    await client.end();
  }
}

test().catch(error => {
  console.error("Echec du test :", error.message);
  process.exitCode = 1;
});
