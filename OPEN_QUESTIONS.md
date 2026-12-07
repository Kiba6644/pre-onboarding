# Open Questions & Recorded Assumptions

The following questions were identified in Section 15 of the Build Specification. Per Section 14 guidelines, we do not stall waiting for answers; we proceed using the stated `[ASSUMPTION]` defaults and have architected them to be easily configurable per company or environment setting.

---

### 1. Is Super Admin platform-wide (creates companies), or per company?
- **Assumption / Default**: Super Admin is platform-level (`PLATFORM_ADMIN`). Super Admins can create and manage companies, view platform-wide metrics, and manage tenant Admins across companies. Admins, Managers, and Candidates (Users) belong strictly to a single tenant company.
- **Architectural Provision**: The database model treats `Company` as the root tenant. Users have a nullable `companyId` (null or designated system tenant for Super Admin). Server-side authorization checks distinguish `SUPER_ADMIN` platform capabilities from single-company `ADMIN`/`MANAGER`/`USER` operations.

### 2. Are Voter ID and Driving License truly optional, or required for all candidates?
- **Assumption / Default**: Configurable per company in `Company.settings.requiredDocumentTypes`. By default:
  - **Required**: PAN Card, Aadhaar Card, 10th Marks Card, 12th Marks Card, Present Address Proof, Permanent Address Proof.
  - **Optional**: Voter ID, Driving License.
- **Architectural Provision**: The company settings page allows Admins to toggle required/optional flags and add/remove document requirements without code changes.

### 3. Should a manager be able to override AI scores?
- **Assumption / Default**: Yes. Managers and Admins can view detailed AI scoring breakdowns (per-criterion marks, rubrics, transcripts) and enter a manual override score with a mandatory reason note.
- **Architectural Provision**: `Answer` records include `overriddenBy`, `overrideReason`, and previous AI score tracking, logged in the immutable `AuditLog`.

### 4. Is the offer letter always manual, or should it ever be gated on passing?
- **Assumption / Default**: Manual upload by Manager/Admin. The system displays candidate assessment status ("PASSED 88%", "IN_PROGRESS", "ATTEMPTS_EXHAUSTED") next to the upload button for convenience, but does not hard-block uploads unless configured.
- **Architectural Provision**: Configurable flag in company settings `autoGateOfferLetterOnPass: boolean` (default: `false`).

### 5. Subdomain per company or path-based (`/c/:slug`)?
- **Assumption / Default**: Path-based routing (`/c/:slug/login`, `/c/:slug/dashboard`, etc.) for maximum reliability and simplicity in local development and standard deployments, with full tenant resolution abstraction so custom domain/subdomain mapping (`acme.portal.com`) can be enabled via middleware seamlessly.
- **Architectural Provision**: Tenant resolution middleware inspects both hostname (subdomain) and URL path (`/c/:slug`), caching tenant branding & config in request context.

### 6. Which email provider and hosting will the company use?
- **Assumption / Default**: Pluggable transactional email service via standard environment variables (`EMAIL_PROVIDER = "smtp" | "resend" | "sendgrid" | "console"`). In local development and automated testing, emails can fall back to console logging or local SMTP/Ethereal, while production connects to any SMTP/SES/Resend host.
- **Architectural Provision**: Email queue abstraction with BullMQ/job processor with retries, status logging (`EmailLog`), and resend capabilities.

### 7. Any data-retention rules for uploaded documents and audio recordings?
- **Assumption / Default**: Candidate documents and audio recordings are stored in private storage (S3/MinIO compatible) with server-side encryption and accessible only via short-lived signed URLs. Configurable retention policy in company settings (default: retain indefinitely until explicitly requested for deletion under DPDP Act / GDPR data erasure workflows).
- **Architectural Provision**: Admin endpoint and audit-logged workflow to purge candidate personal data & sensitive files upon request.
