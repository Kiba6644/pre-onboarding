import { prisma } from "@/lib/db";

export type AuditAction =
  | "LOGIN"
  | "LOGOUT"
  | "FAILED_LOGIN"
  | "LOCKED_OUT"
  | "PASSWORD_CHANGE"
  | "PASSWORD_RESET_REQUESTED"
  | "PASSWORD_RESET_COMPLETED"
  | "CREATE_USER"
  | "UPDATE_USER"
  | "DEACTIVATE_USER"
  | "REACTIVATE_USER"
  | "RESEND_CREDENTIALS"
  | "RESET_ATTEMPTS"
  | "SCORE_OVERRIDE"
  | "DOCUMENT_VIEW"
  | "DOCUMENT_DOWNLOAD"
  | "DOCUMENT_UPLOAD"
  | "DOCUMENT_VERIFIED"
  | "DOCUMENT_REJECTED"
  | "DOCUMENT_DELETED"
  | "OFFER_LETTER_UPLOAD"
  | "OFFER_LETTER_DOWNLOAD"
  | "OFFER_LETTER_ACKNOWLEDGE"
  | "SETTINGS_CHANGE"
  | "MODULE_PUBLISH"
  | "MODULE_UNPUBLISH"
  | "ASSESSMENT_START"
  | "ASSESSMENT_SUBMIT"
  | "EXPORT_DATA";

export type AuditEntityType =
  | "USER"
  | "ATTEMPT"
  | "ANSWER"
  | "DOCUMENT"
  | "OFFER_LETTER"
  | "MODULE"
  | "ASSESSMENT"
  | "COMPANY"
  | "REPORT";

export interface LogAuditParams {
  companyId?: string | null;
  userId?: string | null;
  actorEmail: string;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId?: string | null;
  details?: Record<string, any>;
  ipAddress?: string | null;
}

export async function logAudit(params: LogAuditParams) {
  try {
    return await prisma.auditLog.create({
      data: {
        companyId: params.companyId ?? null,
        userId: params.userId ?? null,
        actorEmail: params.actorEmail,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        details: JSON.stringify(params.details ?? {}),
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (error) {
    console.error("Failed to write audit log:", error);
    // Never crash the primary operation if audit logging fails
  }
}
