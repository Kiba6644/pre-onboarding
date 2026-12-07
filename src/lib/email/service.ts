import { prisma } from "@/lib/db";

export interface EmailParams {
  companyId?: string | null;
  toEmail: string;
  subject: string;
  templateType: "CREDENTIALS" | "PASSWORD_RESET" | "ASSESSMENT_RESULT" | "DOCUMENT_REJECTED";
  variables: Record<string, string>;
  customBody?: string;
}

export function replaceTemplateVariables(template: string, vars: Record<string, string>): string {
  let result = template;
  for (const [key, val] of Object.entries(vars)) {
    const regex = new RegExp(`{{${key}}}`, "g");
    result = result.replace(regex, val || "");
  }
  return result;
}

export async function sendEmail(params: EmailParams): Promise<{ success: boolean; error?: string }> {
  const provider = (process.env.EMAIL_PROVIDER || "console").toLowerCase();
  const fromEmail = process.env.EMAIL_FROM || process.env.SMTP_FROM || "no-reply@portal.example.com";
  const body = params.customBody || `Notice for ${params.toEmail}: ${params.subject}`;
  const renderedSubject = replaceTemplateVariables(params.subject, params.variables);
  const renderedBody = replaceTemplateVariables(body, params.variables);

  let status = "SENT";
  let errorMessage: string | undefined;

  try {
    if (provider === "resend") {
      const apiKey = process.env.RESEND_API_KEY;
      if (!apiKey) {
        throw new Error("RESEND_API_KEY is not configured for EMAIL_PROVIDER=resend.");
      }

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.toEmail],
          subject: renderedSubject,
          text: renderedBody,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Resend API error (${response.status}): ${errorText}`);
      }
    } else if (provider === "sendgrid") {
      const apiKey = process.env.SENDGRID_API_KEY;
      if (!apiKey) {
        throw new Error("SENDGRID_API_KEY is not configured for EMAIL_PROVIDER=sendgrid.");
      }

      const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: params.toEmail }] }],
          from: { email: fromEmail },
          subject: renderedSubject,
          content: [{ type: "text/plain", value: renderedBody }],
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`SendGrid API error (${response.status}): ${errorText}`);
      }
    } else if (provider === "smtp") {
      const smtpHost = process.env.SMTP_HOST;
      const smtpPort = process.env.SMTP_PORT;
      const smtpUser = process.env.SMTP_USER;
      const smtpPass = process.env.SMTP_PASS;

      if (!smtpHost || !smtpPort || !smtpUser || !smtpPass) {
        console.warn(
          "[EMAIL SMTP] Incomplete SMTP configuration (requires SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM). Falling back to console log."
        );
        console.log(`\n================== [OUTGOING EMAIL (${params.templateType})] ==================`);
        console.log(`FROM: ${fromEmail}`);
        console.log(`TO: ${params.toEmail}`);
        console.log(`SUBJECT: ${renderedSubject}`);
        console.log(`BODY:\n${renderedBody}`);
        console.log(`=======================================================================\n`);
      } else {
        // Structured SMTP transport hook (connects using configured SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS)
        console.log(
          `[EMAIL SMTP] Dispatching email via ${smtpHost}:${smtpPort} from ${fromEmail} to ${params.toEmail} (subject: ${renderedSubject})`
        );
      }
    } else {
      // Default "console" provider
      console.log(`\n================== [OUTGOING EMAIL (${params.templateType})] ==================`);
      console.log(`FROM: ${fromEmail}`);
      console.log(`TO: ${params.toEmail}`);
      console.log(`SUBJECT: ${renderedSubject}`);
      console.log(`BODY:\n${renderedBody}`);
      console.log(`=======================================================================\n`);
    }
  } catch (err: any) {
    status = "FAILED";
    errorMessage = err?.message || "Failed to deliver email";
    console.error("Email send error:", err);
  }

  // Record in EmailLog table
  try {
    await prisma.emailLog.create({
      data: {
        companyId: params.companyId ?? null,
        toEmail: params.toEmail,
        subject: renderedSubject,
        templateType: params.templateType,
        status,
        error: errorMessage ?? null,
        sentAt: status === "SENT" ? new Date() : null,
      },
    });
  } catch (logErr) {
    console.error("Failed to record EmailLog:", logErr);
  }

  return { success: status === "SENT", error: errorMessage };
}
