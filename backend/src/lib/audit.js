import { auditLogs } from "../db/schema.js";

/** Record an admin write. `tx` may be the db or a transaction. */
export function audit(tx, actor, action, entity, entityId, { before = null, after = null } = {}) {
  return tx.insert(auditLogs).values({
    actorId: actor?.id ?? null,
    action,
    entity,
    entityId: entityId == null ? null : String(entityId),
    before,
    after,
  });
}
