import { dbRepo } from "./db";

export async function audit(
  actor: string,
  entity: string,
  entityId: string | null,
  action: string,
  detail?: Record<string, unknown> | null,
  oldStatus?: string | null,
  newStatus?: string | null
) {
  return dbRepo.writeAudit({
    actor,
    entity,
    entity_id: entityId,
    action,
    old_status: oldStatus ?? null,
    new_status: newStatus ?? null,
    detail: detail ?? null,
  });
}

export async function isOutage(): Promise<boolean> {
  const val = await dbRepo.getFlag("interop_outage");
  return val === true || val === "true";
}
