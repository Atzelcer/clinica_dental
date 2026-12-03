// lib/db.ts — Conexion al Oracle 19c (local Docker o Autonomous Always Free)
// Local: DB_CONNECT_STRING=//oracle:1521/FREEPDB1
// Nube:  DB_CONNECT_STRING=cjdb1_high + WALLET_LOCATION + WALLET_PASSWORD (+ configDir)
// Docs: node-oracledb Thin mode + Autonomous (mTLS con wallet).
import oracledb from "oracledb";

// Pool singleton perezoso: no conecta en el build, solo al primer request.
let pool: oracledb.Pool | null = null;

export async function getPool(): Promise<oracledb.Pool> {
  if (!pool) {
    pool = await oracledb.createPool({
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      connectString: process.env.DB_CONNECT_STRING,
      // Solo en nube (wallet ZIP: tnsnames.ora + ewallet.pem). En local quedan undefined.
      configDir: process.env.WALLET_LOCATION || undefined,
      walletLocation: process.env.WALLET_LOCATION || undefined,
      walletPassword: process.env.WALLET_PASSWORD || undefined,
    });
  }
  return pool;
}

export async function getConnection() {
  return (await getPool()).getConnection();
}

export async function query<T = Record<string, any>>(
  sql: string,
  binds: oracledb.BindParameters = []
): Promise<T[]> {
  let conn: oracledb.Connection | undefined;
  try {
    conn = await getConnection();
    const res = await conn.execute<T>(sql, binds, {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    });
    return (res.rows ?? []) as T[];
  } finally {
    if (conn) await conn.close();
  }
}

export { oracledb };
