// Monthly backup: the first daily run of each month writes every table to one Excel file in the private "backups" bucket.
import { BACKUP_TABLES, backupFileName, backupsToPrune, workbook } from "./backup";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];
const TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Write this month's backup unless it exists (force: overwrite it). Keeps the newest 24 months. */
export async function monthlyBackup(
  admin: Admin,
  today: string,
  force = false,
): Promise<"saved" | "exists"> {
  const ym = today.slice(0, 7);
  const fileName = backupFileName(ym);
  const { data: files, error: listError } = await admin.storage
    .from("backups")
    .list("", { limit: 1000 });
  if (listError) throw new Error(listError.message);
  if (!force && files?.some((f) => f.name === fileName)) return "exists";
  const sheets = [];
  for (const [name, table, order] of BACKUP_TABLES) {
    const rows: Record<string, unknown>[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin
        .from(table)
        .select("*")
        .order(order)
        .range(from, from + 999);
      if (error) throw new Error(error.message);
      rows.push(...(data as Record<string, unknown>[]));
      if (data.length < 1000) break;
    }
    sheets.push({ name, rows });
  }
  const bytes = workbook(sheets);
  const { error } = await admin.storage
    .from("backups")
    .upload(fileName, bytes, { contentType: TYPE, upsert: force });
  if (error) throw new Error(error.message);
  const old = backupsToPrune([...(files ?? []).map((f) => f.name), fileName]);
  if (old.length) await admin.storage.from("backups").remove(old);
  return "saved";
}
