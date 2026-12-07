# Pre-Onboarding Training Portal

A production-grade, white-label, multi-tenant enterprise training and assessment platform designed to prepare candidates before their official joining date. Candidates work through role-specific training modules, take randomized assessments (including in-browser audio pitches evaluated by Google Gemini AI), submit KYC verification documents under DPDP Act privacy guidelines, and receive their offer letters. Managers and administrators have access to deep analytics, candidate attempt reports, Excel exports, and PDF generation.

---

## Architecture & Technology Stack

- **Framework**: Next.js 15 (App Router) + TypeScript (Strict)
- **Database & DAL**: Prisma ORM with SQLite for zero-friction local execution and PostgreSQL schema for production deployment
- **Multi-Tenancy**: Shared database with strict `companyId` row-level isolation enforced at the server-side Data Access Layer (DAL)
- **Design System**: "Calm Editorial, Working Software" — Custom theme engine using CSS variables with automatic WCAG AA contrast ratio enforcement
- **AI Grading**: Google Gemini SDK (`@google/generative-ai`) for structured written evaluations and 9-criterion audio pitch analysis
- **Document & File Security**: Private storage with magic-byte validation (PDF, JPEG, PNG, WEBM), Aadhaar/PAN masking, and short-lived signed tokens
- **Reporting & Exports**: Multi-tab formatted Excel workbooks (`exceljs`) and branded candidate summary PDF reports
- **Job Processing**: Resilient transactional queue table with exponential backoff retry and manager manual review fallback

---

## Key Features

### 1. White-Label Multi-Tenancy (Zero Code Changes)
- Completely isolated tenant environments identified by URL slug (`/c/:slug`) or custom domains.
- Admins configure company name, logo, primary color, accent color, and tagline without redeploying code.
- Dynamic color engine computes accessible tints, hovers, and high-contrast text shades with WCAG AA compliance.
- Customizable rules per company: passing score threshold (default 85%), maximum attempts (default 5), time limits, and terminology labels (e.g. rename "Candidate" to "Trainee").

### 2. Authentication & Account Security
- Email + password authentication with auto-generated temporary credentials dispatched via transactional email.
- **Forced password change on first login**: users cannot navigate to any other route until a compliant password (>=10 chars, mixed case, number, symbol) is set.
- Rate-limiting lockout: 15-minute lock after 5 consecutive failed attempts, logged to the immutable audit trail.
- Forgot-password flow with single-use, 30-minute expiring tokens.
- Global logout across devices upon password update.

### 3. Curriculum & Training Modules
- Role-specific modules mapped to candidate job tracks.
- Free navigation: candidates can explore modules in any order and take the final assessment without forced prerequisite gating.
- Lesson types:
  - **Video**: HTML5 video with exact resume position tracking (persists across sessions) and auto-completion at ≥90% watched.
  - **PDF**: Embedded in-app viewer.
  - **Rich Text**: Formatted SOP and rules with checklists.
- Training content remains accessible indefinitely even after passing or attempt exhaustion.

### 4. Final Assessment Engine & Random Question Pool
- Random question draw per attempt from the assessment question bank based on configured draw counts (e.g. 3 MCQ + 1 Written + 1 Audio Pitch).
- Shuffled question order and option order for every attempt.
- Client autosave with real-time timestamp display.
- **85% Passing Threshold & 5 Attempts Max**:
  - Scoring ≥ 85% passes and locks the assessment as `PASSED`.
  - Failing 5 attempts disables the assessment while keeping training modules fully accessible.
  - Managers can reset candidate attempts with an audited justification reason.

### 5. Google Gemini AI Grading & Speech Analysis
- Server-side integration with structured JSON schemas.
- **Written Answer Evaluation**: graded against model answers and admin rubrics, returning strengths, improvement points, and criterion breakdown.
- **Audio Pitch Evaluation**: evaluates candidate speech across ALL 9 required dimensions:
  1. Content & Message Clarity
  2. Structure & Progression
  3. Persuasiveness
  4. Tone
  5. Confidence
  6. Pace & Cadence
  7. Pronunciation & Diction
  8. Filler Word Frequency
  9. Relevance to Prompt
- Automatic generation of speech transcript.
- Fallback to `NEEDS_REVIEW` if Gemini API limits are hit, allowing managers to override scores with an audit log.

### 6. Document Collection & Sensitive Data Privacy (DPDP Act 2023)
- Required documents: PAN Card, Aadhaar Card, 10th Marks Card, 12th Marks Card, Present Address Proof, Permanent Address Proof.
- Optional documents: Voter ID, Driving License.
- Magic-byte validation (`%PDF-`, `FF D8 FF`, `89 50 4E 47`) to prevent forged file extensions.
- Files stored in private storage; access requires short-lived signed URLs.
- Aadhaar and PAN numbers masked in UI.
- Candidate DPDP consent banner and data erasure workflows.

### 7. Manager Analytics & Reports
- KPI summary: active candidates, curriculum completion %, pass rate %, average attempts, pending document review queue, and at-risk candidates.
- Interactive candidate table with search, job track filters, status chips, and slide-out inspection drawer.
- **Excel Export**: Multi-sheet workbook (Sheet 1: Candidate summary; Sheet 2: Per-attempt detail breakdown).
- **Candidate PDF Report**: Printable, branded summary with candidate bio, attempt history, and document status.

---

## Local Setup & Quickstart

### Prerequisites
- Node.js 20+ (v24 recommended)
- npm 10+

### Installation Steps

1. **Clone the repository and install dependencies**:
   ```bash
   git clone <repo-url>
   cd pre_onboarding
   npm install
   ```

2. **Configure Environment Variables**:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Add your Google Gemini API key:
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   GEMINI_MODEL="gemini-1.5-flash"
   ```

3. **Initialize Database & Seed Data**:
   ```bash
   npx prisma generate
   npx prisma db push
   npm run prisma:seed
   ```

4. **Run the Test Suite**:
   ```bash
   npm run test
   ```

5. **Start Development Server**:
   ```bash
   npm run dev
   ```
   Visit `http://localhost:3000` or review screens at `http://localhost:3000/review`.

---

## Pre-Seeded Demo Accounts

All demo accounts share the password: `Password@12345`

| Role | Company | Email | URL |
|---|---|---|---|
| **Platform Super Admin** | Platform-wide | `superadmin@platform.com` | `http://localhost:3000/super-admin` |
| **Acme Admin** | Acme Global | `admin@acme.com` | `http://localhost:3000/c/acme/admin/settings` |
| **Acme Manager** | Acme Global | `manager@acme.com` | `http://localhost:3000/c/acme/manager` |
| **Acme Candidate** | Acme Global | `candidate@acme.com` | `http://localhost:3000/c/acme/dashboard` |
| **Helix Admin** | Helix Tech | `admin@helix.com` | `http://localhost:3000/c/helix/admin/settings` |
| **Helix Candidate** | Helix Tech | `candidate@helix.com` | `http://localhost:3000/c/helix/dashboard` |

---

## How to Onboard a New Company (Zero Code Changes)

1. Log in as Super Admin at `/login` with `superadmin@platform.com`.
2. Navigate to the **Super Admin Operations Center** at `/super-admin`.
3. Click **"Onboard New Company"**.
4. Enter the Company Name (e.g. `Zenith Health`) and URL Slug (e.g. `zenith`).
5. Choose primary and accent brand colors (the engine automatically validates contrast).
6. Click **Save & Initialize Tenant**.
7. The company portal is immediately live at `/c/zenith/login` with isolated database scope, custom branding, and default document requirements.
