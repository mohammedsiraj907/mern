const AuditLog = require("../models/AuditLog");

const logAudit = async ({ userId, action, entity, entityId = "", metadata = {}, req = null }) => {
  try {
    await AuditLog.create({
      userId: userId || null,
      action,
      entity,
      entityId: entityId ? String(entityId) : "",
      metadata,
      ipAddress: req ? req.ip || "" : "",
      timestamp: new Date(),
    });
  } catch (err) {
    console.error("Audit log failed:", err.message);
  }
};

module.exports = { logAudit };
