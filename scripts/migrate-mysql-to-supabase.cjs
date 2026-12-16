const mysql = require("mysql2/promise");
const { Client } = require("pg");
const fs = require("fs");

if (fs.existsSync(".env")) {
  process.loadEnvFile(".env");
}

const mysqlUrl = process.env.DATABASE_URL;
const pgUrl = process.env.SUPABASE_DATABASE_URL || process.env.DIRECT_URL;

if (!mysqlUrl || !pgUrl) {
  throw new Error("DATABASE_URL ou SUPABASE_DATABASE_URL absent du fichier .env");
}

function quotePg(name) {
  return '"' + name.replace(/"/g, '""') + '"';
}

function quoteMy(name) {
  return '`' + name.replace(/`/g, '``') + '`';
}

function parseMysqlUrl(value) {
  const u = new URL(value);
  return {
    host: u.hostname,
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.replace(/^\//, ""),
    dateStrings: true,
    supportBigNumbers: true,
    bigNumberStrings: true
  };
}

function convertValue(value, type) {
  if (value === null || value === undefined) return null;

  if (type === "boolean") {
    if (Buffer.isBuffer(value)) return value[0] !== 0;
    if (value === 1 || value === "1" || value === true || value === "true") return true;
    if (value === 0 || value === "0" || value === false || value === "false") return false;
  }

  return value;
}

async function main() {
  let source;
  let target;
  let transactionStarted = false;

  try {
    console.log("\n===== CONNEXION AUX BASES =====");

    source = await mysql.createConnection(parseMysqlUrl(mysqlUrl));
    console.log("MySQL : connecté");

    const pgConnectionUrl = new URL(pgUrl);

    for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) {
      pgConnectionUrl.searchParams.delete(key);
    }

    target = new Client({
      connectionString: pgConnectionUrl.toString(),
      ssl: {
        ca: fs.readFileSync("./certs/prod-ca-2021.crt", "utf8"),
        rejectUnauthorized: true
      }
    });

    await target.connect();
    console.log("Supabase PostgreSQL : connecté");

    const [mysqlTables] = await source.query(
      "SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'"
    );

    const sourceNames = mysqlTables.map(row => Object.values(row)[0]);

    const pgTablesResult = await target.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    const tables = pgTablesResult.rows.map(row => row.table_name);

    console.log("\nTables PostgreSQL :", tables.length);
    console.log("Tables MySQL :", sourceNames.length);

    if (tables.length !== 32) {
      throw new Error("Le nombre de tables PostgreSQL est différent de 32. Arrêt.");
    }

    const missing = tables.filter(name => !sourceNames.includes(name));

    if (missing.length) {
      throw new Error("Tables absentes de MySQL : " + missing.join(", "));
    }

    const sourceData = new Map();

    console.log("\n===== VERIFICATION DES TABLES ET DES COLONNES =====");

    for (const table of tables) {
      const [sourceColumns] = await source.query(
        `SHOW COLUMNS FROM ${quoteMy(table)}`
      );

      const targetColumns = await target.query(
        `SELECT column_name, data_type, is_nullable,
                column_default, is_generated
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1
         ORDER BY ordinal_position`,
        [table]
      );

      const sourceColumnNames = sourceColumns.map(c => c.Field);
      const targetColumnNames = targetColumns.rows.map(c => c.column_name);

      const extra = sourceColumnNames.filter(
        name => !targetColumnNames.includes(name)
      );

      if (extra.length) {
        throw new Error(
          `Colonnes MySQL absentes de PostgreSQL dans ${table} : ${extra.join(", ")}`
        );
      }

      for (const column of targetColumns.rows) {
        if (
          !sourceColumnNames.includes(column.column_name) &&
          column.is_nullable === "NO" &&
          column.column_default === null &&
          column.is_generated === "NEVER"
        ) {
          throw new Error(
            `Colonne obligatoire absente : ${table}.${column.column_name}`
          );
        }
      }

      const [rows] = await source.query(
        `SELECT * FROM ${quoteMy(table)}`
      );

      sourceData.set(table, {
        rows,
        columns: targetColumns.rows.filter(
          c => sourceColumnNames.includes(c.column_name) &&
               c.is_generated !== "ALWAYS"
        )
      });

      console.log(`${table} : ${rows.length} ligne(s) vérifiée(s)`);
    }

    console.log("\n===== VERIFICATION DE SUPABASE =====");

    for (const table of tables) {
      const result = await target.query(
        `SELECT COUNT(*)::bigint AS total
         FROM "public".${quotePg(table)}`
      );

      if (BigInt(result.rows[0].total) !== 0n) {
        throw new Error(
          `La table PostgreSQL ${table} contient déjà des données. Arrêt pour éviter les doublons.`
        );
      }
    }

    console.log("Les 32 tables PostgreSQL sont vides.");

    const foreignKeys = await target.query(`
      SELECT
        n.nspname AS schema_name,
        t.relname AS table_name,
        c.conname AS constraint_name
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND c.contype = 'f'
    `);

    console.log("\nClés étrangères :", foreignKeys.rows.length);

    console.log("\n===== DEBUT DU TRANSFERT =====");

    await target.query("BEGIN");
    transactionStarted = true;

    for (const fk of foreignKeys.rows) {
      await target.query(
        `ALTER TABLE ${quotePg(fk.schema_name)}.${quotePg(fk.table_name)}
         ALTER CONSTRAINT ${quotePg(fk.constraint_name)}
         DEFERRABLE INITIALLY DEFERRED`
      );
    }

    await target.query("SET CONSTRAINTS ALL DEFERRED");

    const transferred = [];

    for (const table of tables) {
      const { rows, columns } = sourceData.get(table);

      if (rows.length === 0) {
        transferred.push({ table, count: 0 });
        console.log(`${table} : 0 ligne`);
        continue;
      }

      if (columns.length === 0) {
        throw new Error(`Aucune colonne transférable dans ${table}`);
      }

      const columnNames = columns.map(c => c.column_name);
      const columnSql = columnNames.map(quotePg).join(", ");

      const batchSize = Math.max(
        1,
        Math.floor(50000 / columnNames.length)
      );

      for (let start = 0; start < rows.length; start += batchSize) {
        const batch = rows.slice(start, start + batchSize);
        const values = [];
        const groups = [];

        for (const row of batch) {
          const placeholders = [];

          for (const column of columns) {
            values.push(convertValue(
              row[column.column_name],
              column.data_type
            ));

            placeholders.push(`$${values.length}`);
          }

          groups.push(`(${placeholders.join(", ")})`);
        }

        const sql = `
          INSERT INTO "public".${quotePg(table)}
          (${columnSql})
          VALUES ${groups.join(", ")}
        `;

        await target.query(sql, values);
      }

      transferred.push({ table, count: rows.length });
      console.log(`${table} : ${rows.length} ligne(s) transférée(s)`);
    }

    console.log("\n===== VERIFICATION FINALE =====");

    await target.query("SET CONSTRAINTS ALL IMMEDIATE");

    for (const fk of foreignKeys.rows) {
      await target.query(
        `ALTER TABLE ${quotePg(fk.schema_name)}.${quotePg(fk.table_name)}
         ALTER CONSTRAINT ${quotePg(fk.constraint_name)}
         NOT DEFERRABLE`
      );
    }

    for (const item of transferred) {
      const result = await target.query(
        `SELECT COUNT(*)::bigint AS total
         FROM "public".${quotePg(item.table)}`
      );

      const actual = BigInt(result.rows[0].total);

      if (actual !== BigInt(item.count)) {
        throw new Error(
          `Écart dans ${item.table} : source ${item.count}, destination ${actual}`
        );
      }
    }

    await target.query("COMMIT");
    transactionStarted = false;

    console.log("\n====================================");
    console.log("MIGRATION TERMINEE AVEC SUCCES");
    console.log("32 tables contrôlées.");
    console.log("Toutes les lignes ont été vérifiées.");
    console.log("MySQL est resté intact.");
    console.log("====================================");

  } catch (error) {
    if (target && transactionStarted) {
      try {
        await target.query("ROLLBACK");
        console.log("\nTransaction annulée : aucune copie partielle conservée.");
      } catch (rollbackError) {
        console.error("Erreur pendant le rollback :", rollbackError.message);
      }
    }

    console.error("\nERREUR DE MIGRATION :", error.message);
    process.exitCode = 1;

  } finally {
    if (source) await source.end();
    if (target) await target.end();
  }
}

main();
