const mysql = require("mysql2/promise");
const { Client } = require("pg");
const fs = require("fs");

if (fs.existsSync(".env")) process.loadEnvFile(".env");

function parseMysqlUrl(value) {
  const u = new URL(value);
  return {
    host: u.hostname,
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.replace(/^\//, ""))
  };
}

function compatible(mysqlType, columnType, pgType) {
  const mt = mysqlType.toLowerCase();
  const ct = columnType.toLowerCase();
  const pt = pgType.toLowerCase();

  if (mt === "tinyint" && ct.startsWith("tinyint(1)")) return pt === "boolean";
  if (mt === "enum") return pt === "user-defined";
  if (["varchar"].includes(mt)) return pt === "character varying" || pt === "text";
  if (mt === "char") return pt === "character" || pt === "text";
  if (["text", "mediumtext", "longtext", "tinytext"].includes(mt)) return pt === "text";
  if (["int", "integer", "mediumint"].includes(mt)) return pt === "integer";
  if (mt === "bigint") return pt === "bigint";
  if (mt === "smallint") return pt === "smallint";
  if (mt === "tinyint") return pt === "smallint" || pt === "integer";
  if (["decimal", "numeric"].includes(mt)) return pt === "numeric";
  if (mt === "double") return pt === "double precision";
  if (mt === "float") return pt === "real";
  if (["datetime", "timestamp"].includes(mt)) {
    return pt === "timestamp without time zone" || pt === "timestamp with time zone";
  }
  if (mt === "date") return pt === "date";
  if (mt === "time") return pt === "time without time zone";
  if (mt === "json") return pt === "json" || pt === "jsonb";
  if (["binary", "varbinary", "blob", "mediumblob", "longblob", "tinyblob"].includes(mt)) {
    return pt === "bytea";
  }
  if (mt === "year") return pt === "smallint" || pt === "integer";

  return mt === pt;
}

async function main() {
  let source;
  let target;

  try {
    source = await mysql.createConnection(parseMysqlUrl(process.env.DATABASE_URL));

    const pgUrl = process.env.SUPABASE_DATABASE_URL || process.env.DIRECT_URL;
    const url = new URL(pgUrl);

    for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) {
      url.searchParams.delete(key);
    }

    target = new Client({
      connectionString: url.toString(),
      ssl: {
        ca: fs.readFileSync("./certs/prod-ca-2021.crt", "utf8"),
        rejectUnauthorized: true
      }
    });

    await target.connect();

    const [mysqlColumns] = await source.query(`
      SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, COLUMN_TYPE, IS_NULLABLE
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME <> '_prisma_migrations'
      ORDER BY TABLE_NAME, ORDINAL_POSITION
    `);

    const pgColumns = await target.query(`
      SELECT table_name, column_name, data_type, udt_name, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
      ORDER BY table_name, ordinal_position
    `);

    const pgMap = new Map(
      pgColumns.rows.map(c => [`${c.table_name}.${c.column_name}`, c])
    );

    const problems = [];
    let checked = 0;

    for (const m of mysqlColumns) {
      const key = `${m.TABLE_NAME}.${m.COLUMN_NAME}`;
      const p = pgMap.get(key);

      if (!p) {
        problems.push(`${key} : colonne absente de PostgreSQL`);
        continue;
      }

      checked++;

      if (!compatible(m.DATA_TYPE, m.COLUMN_TYPE, p.data_type)) {
        problems.push(
          `${key} : MySQL=${m.COLUMN_TYPE} (${m.DATA_TYPE}) | PostgreSQL=${p.data_type} (${p.udt_name})`
        );
      }

      if (m.IS_NULLABLE !== p.is_nullable) {
        problems.push(
          `${key} : nullabilité différente (MySQL=${m.IS_NULLABLE}, PostgreSQL=${p.is_nullable})`
        );
      }

      if (m.COLUMN_TYPE.toLowerCase().includes("unsigned") &&
          ["integer", "bigint", "smallint"].includes(p.data_type)) {
        problems.push(
          `${key} : ATTENTION, type MySQL UNSIGNED vers type PostgreSQL signé (${p.data_type})`
        );
      }
    }

    console.log("\n===== AUDIT DES TYPES =====");
    console.log("Colonnes MySQL :", mysqlColumns.length);
    console.log("Colonnes PostgreSQL :", pgColumns.rows.length);
    console.log("Colonnes comparées :", checked);
    console.log("Anomalies détectées :", problems.length);

    if (problems.length) {
      console.log("\n===== POINTS À EXAMINER =====");
      for (const p of problems) console.log("- " + p);
    } else {
      console.log("Aucune différence détectée par les règles de compatibilité.");
    }
  } finally {
    if (source) await source.end();
    if (target) await target.end();
  }
}

main().catch(error => {
  console.error("Erreur pendant l'audit :", error.message);
  process.exitCode = 1;
});
