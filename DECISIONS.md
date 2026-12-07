# Architecture & Technical Decisions Log

This document records the architectural and technical choices made for the Pre-Onboarding Training Portal in accordance with Section 13 of the Build Specification.

---

## 1. Application Framework & Stack
- **Date**: 2026-11-24
- **Options Considered**:
  1. Next.js 15 (App Router) + TypeScript + React 19 / 18
  2. Remix / React Router v7 + Express
  3. NestJS + Separate React/Vite SPA
- **Choice**: Next.js (App Router) with full TypeScript, Route Handlers, React Server Components for candidate static reading/rendering, and Client Components for rich interactive assessment/media recorder flows.
- **Rationale**: Meets Section 5 recommendation directly. Provides unified server-side auth, API route handlers with Zod validation, robust cookie handling, and seamless SSR/dynamic page rendering for tenant-specific themes without client flash.

---

## 2. Database & Multi-Tenancy Architecture
- **Date**: 2026-11-24
- **Options Considered**:
  1. Prisma ORM with PostgreSQL database connection, with Prisma client tenant-scoped wrapper or extension.
  2. Drizzle ORM with PGlite / PostgreSQL.
  3. Schema-per-tenant vs shared-schema with `companyId` row-level isolation.
- **Choice**: Shared-database with strict `companyId` row-level tenant scoping enforced in a typed data-access layer (DAL) and Prisma ORM. For local/development environments where standalone PostgreSQL service is not yet running, support SQLite/PostgreSQL Prisma drivers or PGlite adapter transparently via `.env`.
- **Rationale**: Section 5 explicitly specifies: *"PostgreSQL with Prisma (or Drizzle). Migrations checked in. Row-level tenant scoping enforced in a data-access layer (every query takes `companyId`)."* Shared schema with indexed `companyId` on every table scales efficiently to hundreds of tenants, keeps migrations unified, and prevents cross-tenant data leakage via automated DAL scoping.

---

## 3. Session & Authentication Design
- **Date**: 2026-11-24
- **Options Considered**:
  1. NextAuth / Auth.js with JWT
  2. Custom session store with secure `httpOnly`, `SameSite=Lax` cookies, Argon2id/bcrypt password hashing, and active session invalidation.
- **Choice**: Custom session management using secure encrypted/signed `httpOnly` cookies with `bcryptjs` password hashing and database-backed session/revocation tracking.
- **Rationale**: Section 4.1 requires:
  - Forced password change on first login (blocking any other route until completed).
  - Rate limiting & 15-minute lockout after 5 consecutive failures.
  - Global logout across devices upon password change.
  - Expiring, single-use password reset tokens (30 min).
  A custom, purpose-built session layer gives 100% control over route guards, password-change redirects, lockout states, and multi-tenant URL slug mapping (`/c/:slug/login`) without NextAuth middleware edge-cases.

---

## 4. Design System & Theming Engine
- **Date**: 2026-11-24
- **Options Considered**:
  1. Pure CSS Variables mapped to OKLCH / HSL injected per tenant.
  2. Tailwind CSS with dynamic CSS variables (`--color-primary`, `--color-accent`, etc.).
  3. Styled Components / Emotion.
- **Choice**: Tailwind CSS v3/v4 configured with CSS variables referencing OKLCH/Hex brand values, with automatic contrast validation (WCAG AA compliance) and fallback computation.
- **Rationale**: Meets Section 12 ("calm editorial, working software"). Paper background (`#FAF8F5`), white card surfaces, hairline 1px borders, typography pairing (Display Serif for page titles, Grotesque UI body, Monospace for scores and metrics). Allows instant dynamic re-theming per company via `<style>` or CSS custom properties without requiring app re-compilation.

---

## 5. Storage & File Upload Strategy
- **Date**: 2026-11-24
- **Options Considered**:
  1. Direct client-to-S3 presigned POST.
  2. Server-proxied streaming upload with magic-byte validation and local disk / S3-compatible backend.
- **Choice**: Dual-mode storage provider:
  - Local secure disk storage (`uploads/documents`, `uploads/audio`, `uploads/offers`) for development and self-contained deployments.
  - AWS S3 / Cloudflare R2 / MinIO presigned URL generator for cloud deployment.
  - Magic-byte validation (`file-type` check for PDF, JPEG, PNG, WEBM audio).
  - Short-lived signed download tokens (`/api/files/[fileId]?token=...`) with mandatory audit logging on every read/download.
- **Rationale**: Complies with Section 4.7 DPDP Act 2023 principles: sensitive Aadhaar/PAN documents are never public, every access is audited, and files are streamed with strict access control.

---

## 6. Background Jobs & AI Grading Queue
- **Date**: 2026-11-24
- **Options Considered**:
  1. Redis + BullMQ.
  2. Database-backed asynchronous job runner (e.g., transactional queue table with worker loop).
- **Choice**: Hybrid queue interface:
  - Standard BullMQ worker when Redis is configured (`REDIS_URL`).
  - Resilient DB-backed background runner (`JobQueue` table) with exponential backoff and retry when running in single-process or development mode.
- **Rationale**: Ensures zero dependencies on external services during tests or local setup while remaining 100% production-ready for horizontal scaling.

---

## 7. Gemini AI Integration & Grading Rubric
- **Date**: 2026-11-24
- **Options Considered**:
  1. Direct client-side calls to Gemini (Strictly prohibited).
  2. Server-side `@google/genai` or `@google/generative-ai` with structured JSON schema (`responseSchema`), fallback retry, and manager review fallback.
- **Choice**: Server-side Google Gemini SDK with `gemini-1.5-flash` / `gemini-2.0-flash` (or configurable model in env), strict JSON schemas for written answers and audio speech rubrics, automated retry with exponential backoff, and automatic transition to `NEEDS_REVIEW` on persistent failure.
- **Rationale**: Complies with Section 4.5. Audio evaluation evaluates all 9 required criteria: content clarity, structure, persuasiveness, tone, confidence, pace, pronunciation, filler words, relevance to prompt.

---

## 8. Export Engines (PDF & Excel)
- **Date**: 2026-11-24
- **Options Considered**:
  1. Client-side PDF generation.
  2. Server-side `@react-pdf/renderer` or clean HTML-to-PDF generation for candidate reports, and `exceljs` for multi-tab candidate / attempt spreadsheets.
- **Choice**: Server-side branded PDF generator + `exceljs` with multi-sheet workbook generation (Sheet 1: Candidate summary with filters; Sheet 2: Per-attempt detail breakdown).
- **Rationale**: Generates professional enterprise-grade documents matching company branding colors and logos.
