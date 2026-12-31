import { Pool, neon } from "@neondatabase/serverless";

// Récupération de l'URL de connexion Neon depuis les variables d'environnement
const connectionString = process.env.DATABASE_URL || "";

export const isDatabaseConfigured = Boolean(connectionString);

function sanitizeDbError(error: any): string {
  return error?.message
    ? String(error.message).replace(/postgresql:\/\/[^@]+@/, "postgresql://***:***@")
    : "Erreur SQL";
}

/**
 * Client SQL pour exécuter des requêtes paramétrées sur Neon PostgreSQL
 */
export async function queryNeon(sqlQuery: string, params: any[] = []) {
  if (!connectionString) {
    console.warn("DATABASE_URL non configuré. Mode mémoire / mock actif.");
    return { rows: [] };
  }

  try {
    const sql = neon(connectionString);
    const rows = await (sql as any)(sqlQuery, params);
    return { rows };
  } catch (error: any) {
    const safeMsg = sanitizeDbError(error);
    console.error("Erreur d'exécution Neon SQL:", safeMsg);
    throw new Error(safeMsg);
  }
}

let sharedPool: Pool | null = null;

function getSharedPool(): Pool {
  if (!sharedPool) {
    sharedPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 8000,
    });
  }
  return sharedPool;
}

/**
 * Exécute un bloc d'opérations dans une transaction PostgreSQL atomique (BEGIN ... COMMIT / ROLLBACK)
 * Conforme à la règle permanente R-SEC-02. Réutilise un pool singleton pour économiser les connexions Neon.
 */
export async function withTransaction<T>(
  fn: (query: (sqlQuery: string, params?: any[]) => Promise<{ rows: any[] }>) => Promise<T>
): Promise<T> {
  if (!connectionString) {
    throw new Error("Base de données non configurée pour les transactions atomiques.");
  }

  const pool = getSharedPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const result = await fn(async (sqlQuery: string, params: any[] = []) => {
      const res = await client.query(sqlQuery, params);
      return { rows: res.rows };
    });
    await client.query("COMMIT");
    return result;
  } catch (error: any) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore rollback error
    }
    const safeMsg = sanitizeDbError(error);
    console.error("Transaction SQL annulée (ROLLBACK):", safeMsg);
    throw error;
  } finally {
    client.release();
  }
}
