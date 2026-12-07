import { z } from "zod";

export const CompanyBrandingSchema = z.object({
  logoUrl: z.string().optional().default(""),
  darkLogoUrl: z.string().optional().default(""),
  faviconUrl: z.string().optional().default(""),
  primaryColor: z.string().default("#0E4E4D"), // Deep ink-teal default
  accentColor: z.string().default("#D97706"),  // Warm amber default
  heroImageUrl: z.string().optional().default(""),
  tagline: z.string().optional().default("Equipping you for excellence before Day One."),
});

export type CompanyBranding = z.infer<typeof CompanyBrandingSchema>;

export const CompanySettingsSchema = z.object({
  passMark: z.number().min(0).max(100).default(85),
  maxAttempts: z.number().int().min(1).default(5),
  timeLimitSec: z.number().int().nullable().optional().default(null),
  autoGateOfferLetterOnPass: z.boolean().default(false),
  requiredDocumentTypes: z
    .array(z.string())
    .default([
      "PAN_CARD",
      "AADHAAR_CARD",
      "10TH_MARKS_CARD",
      "12TH_MARKS_CARD",
      "PRESENT_ADDRESS_PROOF",
      "PERMANENT_ADDRESS_PROOF",
    ]),
  optionalDocumentTypes: z
    .array(z.string())
    .default(["VOTER_ID", "DRIVING_LICENSE"]),
  terminologyLabels: z
    .record(z.string(), z.string())
    .default({
      candidate: "Candidate",
      candidates: "Candidates",
      jobTrack: "Job Track",
      module: "Training Module",
      assessment: "Assessment",
    }),
  emailTemplates: z
    .object({
      credentialsSubject: z.string().default("Welcome to {{company_name}} - Your Onboarding Credentials"),
      credentialsBody: z.string().default("Hello {{name}},\n\nYour onboarding portal account has been created.\nLogin URL: {{login_url}}\nTemporary Password: {{temp_password}}\n\nPlease change your password on first login."),
      resetSubject: z.string().default("Reset Your Password - {{company_name}}"),
      resultSubject: z.string().default("Your Assessment Result - {{company_name}}"),
      docRejectionSubject: z.string().default("Document Update Required - {{company_name}}"),
    })
    .default({}),
});

export type CompanySettings = z.infer<typeof CompanySettingsSchema>;

export const DEFAULT_BRANDING: CompanyBranding = {
  logoUrl: "",
  darkLogoUrl: "",
  faviconUrl: "",
  primaryColor: "#0E4E4D",
  accentColor: "#D97706",
  heroImageUrl: "",
  tagline: "Equipping you for excellence before Day One.",
};

export const DEFAULT_SETTINGS: CompanySettings = {
  passMark: 85,
  maxAttempts: 5,
  timeLimitSec: null,
  autoGateOfferLetterOnPass: false,
  requiredDocumentTypes: [
    "PAN_CARD",
    "AADHAAR_CARD",
    "10TH_MARKS_CARD",
    "12TH_MARKS_CARD",
    "PRESENT_ADDRESS_PROOF",
    "PERMANENT_ADDRESS_PROOF",
  ],
  optionalDocumentTypes: ["VOTER_ID", "DRIVING_LICENSE"],
  terminologyLabels: {
    candidate: "Candidate",
    candidates: "Candidates",
    jobTrack: "Job Track",
    module: "Training Module",
    assessment: "Assessment",
  },
  emailTemplates: {
    credentialsSubject: "Welcome to {{company_name}} - Your Onboarding Credentials",
    credentialsBody: "Hello {{name}},\n\nYour onboarding portal account has been created.\nLogin URL: {{login_url}}\nTemporary Password: {{temp_password}}\n\nPlease change your password on first login.",
    resetSubject: "Reset Your Password - {{company_name}}",
    resultSubject: "Your Assessment Result - {{company_name}}",
    docRejectionSubject: "Document Update Required - {{company_name}}",
  },
};
