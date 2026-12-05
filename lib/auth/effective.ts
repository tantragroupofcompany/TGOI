import "server-only";
import { getDb } from "@/lib/db";
import {
  MODULES_FOR_ROLE,
  type CorporateRole,
  type CorporateModule,
} from "./permissions";
export async function allowedModules(
  role: CorporateRole,
): Promise<CorporateModule[]> {
  const defaults = MODULES_FOR_ROLE[role];
  if (role !== "CHAIRMAN" && role !== "CEO_MD") return defaults;
  const rows = await getDb()
    .prepare("SELECT key,value FROM settings WHERE key LIKE ?")
    .all("permission:" + role + ":%");
  const flags = new Map(rows.map((r) => [String(r.key), r.value]));
  return MODULES_FOR_ROLE.FOUNDER.filter(
    (m) =>
      m !== "SETTINGS" &&
      (flags.has("permission:" + role + ":" + m)
        ? flags.get("permission:" + role + ":" + m) === "1"
        : defaults.includes(m)),
  );
}
