import type { AppSettingKey, SQLiteExecutor } from '../types';

interface AppSettingRow {
  key: string;
  value: string;
}

export async function getSetting(
  db: SQLiteExecutor,
  key: AppSettingKey,
): Promise<string | null> {
  const row = await db.getFirstAsync<AppSettingRow>(
    'SELECT key, value FROM app_settings WHERE key = ?',
    key,
  );
  return row?.value ?? null;
}

export async function setSetting(
  db: SQLiteExecutor,
  key: AppSettingKey,
  value: string,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO app_settings (key, value)
     VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    value,
  );
}

export async function getAllSettings(
  db: SQLiteExecutor,
): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<AppSettingRow>(
    'SELECT key, value FROM app_settings ORDER BY key ASC',
  );
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}

export async function deleteSetting(
  db: SQLiteExecutor,
  key: AppSettingKey,
): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM app_settings WHERE key = ?', key);
  return result.changes > 0;
}
