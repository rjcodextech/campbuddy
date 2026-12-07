# Compliance & Security Standards — CampBuddy V2 Plan

> **Status:** Planning document only (not yet implemented beyond the baseline controls noted under *Already Implemented*).  
> **Scope:** Evaluation of which compliance frameworks and security standards genuinely fit **CampBuddy** (a free, offline-first WordCamp companion across Laravel + PWA + Kotlin Multiplatform), what already exists in the codebase, and the phased implementation plan for later.

---

## 1. Executive Summary — What Fits CampBuddy & What Does Not

| Standard / Claim | Verdict for CampBuddy | Priority | Why |
|---|---|---|---|
| **DPDP Act (India, 2023)** | **Include (Core)** | **P0** | Built in India and used heavily at Indian WordCamps (Delhi, Mumbai, Pune, etc.). Strong consent + erasure foundation already exists. |
| **GDPR (EU / UK Data Protection)** | **Include (Core)** | **P0** | Serves live European WordCamps (Athens, Switzerland, Europe) and global attendees. Needs formal DSAR export, RoPA/subprocessors docs, and unified erasure UX. |
| **CCPA / CPRA (California)** | **Include (Lightweight Alignment)** | **P2** | CampBuddy does not sell or share personal data for ads. Honoring GPC + adding explicit "Do Not Sell or Share" disclosures is low-effort and covers US WordCamps. |
| **ISO 27001 / SOC 2 Security Controls** | **Adopt Engineering Controls Only** *(Defer Paid Audit)* | **P1** | Paid third-party SOC 2 / ISO 27001 certification costs are for B2B enterprise procurement and unnecessary for a free community app — **but** their practical technical controls (2FA, audit logs, CSP, backups, `.well-known/security.txt`) directly protect organizers and attendees. |
| **99.9% Uptime Reliability** | **Internal Event-Day SLO Only** *(No Commercial Enterprise SLA)* | **P1** | Contractual SLAs with enterprise tiers do not match CampBuddy's free model, but targeting **99.9% live-event uptime** via health monitoring, Cloudflare caching, and offline-first fallbacks directly protects conference weekends. |
| **HIPAA Ready (Healthcare)** | **Exclude (Not Applicable)** | **Skip** | Applies strictly to Protected Health Information (PHI) in US healthcare. CampBuddy stores zero health/medical records; claiming HIPAA readiness would be inaccurate and add irrelevant complexity. |

---

## 2. Detailed Plan by Standard

### 2.1 DPDP Act (India) — Digital Personal Data Protection Act, 2023 *(P0)*

#### Already Implemented in Codebase
- **Consent Capture (`app/Support/Consent.php`, `consent_logs`):** Explicit consent tick (`consent`) plus 18+/parental-guardian declaration before attendee discovery, shared Camp Card publishing, or sponsor deal submissions, recording `notice_version`, `purpose`, `ip_address`, `user_agent`, and `consented_at`.
- **Purpose-Limited Retention & Erasure (`app/Support/PersonalDataErasure.php`):** Automatic erasure `ERASE_AFTER_DAYS = 60` after an event's retention window across 14 user-shared tables (`discovery_profiles`, `discovery_messages`, `discovery_waves`, `shared_camp_cards`, `push_subscriptions`, `native_push_tokens`, `session_bookmarks`, `offer_leads`, `free_steal_suggestions`, `sponsor_deal_submissions`, `consent_logs`, etc.) plus orphaned uploaded logo files.
- **Analytics Control:** Attendee footer *Analytics choice* toggle, GPC/DNT respect, and strict GA4 parameter allowlist (`resources/js/attendee/analytics.js`).
- **Roster Takedown:** Unauthenticated, rate-limited roster suppression flow (`POST /event/{event:slug}/roster-removal/{entry}`).

#### Planned Enhancements (To Implement Later)
1. **Grievance Redressal Officer & SLA Workflow (DPDP s.13):**
   - Publish named Grievance Officer / contact email + response timeline inside the Privacy Policy (`LegalDocument`) and footer legal modal.
   - Add a lightweight Admin "Privacy / Grievance Requests" log to track takedown, correction, and deletion requests with timestamps.
2. **Instant Self-Service Consent Withdrawal (DPDP s.6(4)):**
   - Single-action server + local withdrawal ("Withdraw consent & erase my shared data") authenticated by `owner_token` / Camp Card secret / push endpoint so attendees don't need to wait for the 60-day sweep.
3. **Consent Proof & Notice History Improvements:**
   - Retire `'legacy'` fallback consent mode once older mobile builds phase out (`campbuddy.handshake.strict = true`).
   - Add an Admin summary view showing erasure job last-run timestamps and anonymized consent counts per notice version.
4. **Verifiable Notice Translations:**
   - Support English + Hindi (and optional event-locale) summary banners for key DPDP consent prompts.

---

### 2.2 GDPR Ready — EU / UK General Data Protection Regulation *(P0)*

#### Already Aligned in Codebase
- **Privacy by Design & Default (Art. 25):** "Local by default, shared only by choice" architecture (`08-security-privacy.md`, `17-privacy.md`); zero session cookies on attendee pages (`Route::withoutMiddleware`); hashed `owner_token_hash` for discovery mutations.
- **Data Minimization (Art. 5(1)(c)):** Random `discovery_id`, no forced attendee accounts or passwords.

#### Planned Enhancements (To Implement Later)
1. **Unified Data Subject Access & Portability Export (Art. 15 & Art. 20):**
   - Endpoint + UI button ("Export my data as JSON") allowing a user holding their `owner_token` / local device profile to download everything the server holds for their discovery profile, waves, messages, bookmarks, and shared Camp Card.
2. **Confirmed Right to Erasure Receipt (Art. 17):**
   - Ensure one-tap deletion cascades across `discovery_profiles`, `shared_camp_cards`, `session_bookmarks`, push tokens, and consent audit links (retaining only anonymized erasure tombstone count if legally required, or purging completely).
3. **Lawful Basis & RoPA Matrix in Privacy Documentation (Art. 6 & Art. 30):**
   - Publish explicit mapping in `LegalDocument`:
     - *Consent (Art. 6(1)(a)):* Attendee Discovery, Shared Camp Card, Push Notifications, Sponsor Deal Leads, Optional Analytics.
     - *Legitimate Interest (Art. 6(1)(f)):* Public WordCamp schedule/speaker/sponsor mirror and attendee roster mirror (paired with instant zero-login takedown).
4. **Subprocessor & Cross-Border Transfer Disclosure (Art. 28 & Ch. V):**
   - Maintain a clean `/privacy#subprocessors` table listing hosting region, Cloudflare CDN, GA4 (opt-in/non-GPC), and push transport services (APNs / FCM / Web Push) + wordcamp.org read-only sources.
5. **72-Hour Breach Response Runbook (Art. 33):**
   - Document detection, containment, key/token rotation, authority notification threshold, and organizer communication steps.

---

### 2.3 CCPA / CPRA Compliant *(P2 — Lightweight)*

#### Already Aligned
- CampBuddy does **not** sell personal data or share it for cross-context behavioral advertising.
- GPC (`Sec-GPC: 1`) / DNT checks already disable analytics in frontend JS.

#### Planned Enhancements (To Implement Later)
1. **Server-Side GPC Header Recognition:**
   - Detect `Sec-GPC: 1` in Laravel middleware/view composer so analytics snippets aren't even emitted in HTML responses when GPC is active.
2. **Explicit California Privacy Section in `LegalDocument`:**
   - Clear "We Do Not Sell or Share Your Personal Information" + "Categories Collected / Retention Windows / Right to Know, Correct & Delete" language.
   - Map CCPA Know/Delete requests directly to the same GDPR DSAR & Erasure endpoints.

---

### 2.4 Security Controls (ISO 27001 / SOC 2 Inspired — Practical Engineering Controls) *(P1)*

> **Note:** Formal external ISO 27001 or SOC 2 Type II audits are **not** planned right now due to recurring CPA/auditor cost and CampBuddy being a free community tool. Instead, we implement the **high-ROI technical controls** from ISO 27001 Annex A and SOC 2 Trust Services Criteria (Security & Confidentiality).

#### Already Implemented
- SSRF guard (`App\Rules\NotPrivateNetworkUrl`), strict URL sanitization (`SafeUrl::web()`), SVG script guard (`SvgGuard`), response security headers (`SecurityHeaders`: `nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`), CSV formula injection escaping, Argon2id password hashing, hashed `owner_token_hash`, separate `web` and `manager` auth guards, rate limiters (`api-general`, `api-writes`), `EventManagerChange` activity logging.

#### Planned Controls (To Implement Later)
1. **Access Control & MFA (ISO A.8.5 / SOC 2 CC6.1):**
   - Add TOTP Two-Factor Authentication (`2FA`) with recovery codes for Admin accounts (and optional/recommended for Event Managers).
   - Add an Admin "Active Sessions / Revoke Sessions" control and password/session rotation on privilege changes.
2. **Unified Security Audit Log (ISO A.8.15 / SOC 2 CC7.2):**
   - Create an append-only `security_audit_logs` table covering: admin logins (success + failed lockouts), manager invite/deactivation, webhook updates, branding/media uploads, roster suppressions, manual erasure/purge runs, and config changes.
   - Exclude secrets, bearer tokens, and raw attendee PII from logs.
3. **Browser & Transport Hardening (ISO A.8.20 / A.8.26):**
   - Add a tested **Content-Security-Policy (CSP)** using per-request nonces for inline scripts/analytics and `frame-ancestors 'self'`.
   - Enforce `Strict-Transport-Security (HSTS)` at Cloudflare edge once TLS is verified end-to-end.
4. **Backup, Recovery & Dependency Hygiene (ISO A.8.13 / A.8.8):**
   - Automated daily encrypted MySQL + `storage/app` backups with monthly test restore verification.
   - Add `composer audit --locked` and `npm audit --audit-level=high` into `.github/workflows/web-checks.yml`.
5. **Vulnerability Disclosure (ISO A.5.24 / SOC 2 CC7.3):**
   - Publish `public/.well-known/security.txt` with contact email, expiration date, and responsible disclosure guidelines.

---

### 2.5 Reliability & Availability Target (99.9% Live-Event SLO — Not Commercial SLA) *(P1)*

> **Note:** CampBuddy will **not** promise contractual "Enterprise SLAs" with financial penalties, as it is free software. Instead, we treat **99.9% availability during active WordCamp weekends** as an internal operational target.

#### Already Implemented
- Offline-first PWA Service Worker (`public/sw.js`) + IndexedDB local storage; Kotlin Multiplatform offline cache (`native-app/`); persistent `event_feeds` PostgreSQL/MySQL fallback (`EventData`) when upstream WordCamp sites fail; `SafeSync` protection against empty/corrupted upstream scrapes; scheduler heartbeat + `/up` / `/health` endpoints (`SystemHealth`).

#### Planned Reliability Upgrades (To Implement Later)
1. **External Uptime Alerting:** Configure external probe on `/up` and `/health` with instant alerts (Slack/Telegram/Email) if downtime exceeds 2 minutes.
2. **Cloudflare Read-Through / Stale-While-Error Caching:** Cache public event HTML/API GETs cleanly at edge (`Cache-Control` + stale-if-error) so conference Wi-Fi spikes or origin restarts never block attendees.
3. **Queue & Cron Watchdog:** Alert admin automatically when `ScheduledTasks` heartbeat misses > 5 minutes or `failed_jobs` spikes before an event weekend.
4. **Zero-Downtime Deploys & Rollback Checklist:** Atomic deploy script (`php artisan down` avoided or ultra-short maintenance + pre-built Vite manifest verification + DB migration backward-compatibility rule).

---

### 2.6 Explicitly Excluded: HIPAA Ready (Healthcare) *(Skip)*
- **Decision:** Do **not** pursue HIPAA compliance or market CampBuddy as "HIPAA Ready".
- **Reason:** HIPAA regulates US healthcare providers, insurers, and their Business Associates handling Protected Health Information (PHI). CampBuddy collects no medical, clinical, biometric, or health-plan data. Standard HTTPS + encryption + data minimization already exceed what a WordCamp companion requires without introducing false healthcare compliance claims.

---

## 3. Suggested Phased Implementation Roadmap (When Ready)

1. **Phase 1 — Privacy & Rights Polish (DPDP + GDPR + CCPA):**
   - Server-side `Sec-GPC: 1` enforcement + updated `LegalDocument` privacy policy (DPDP Grievance Officer, GDPR Art. 6 lawful bases, Subprocessor list, CCPA "Do Not Sell or Share").
   - Self-service Attendee Data Export (JSON) & Immediate Withdrawal / Deletion endpoint (`owner_token` authenticated).
   - Enable `campbuddy.handshake.strict = true` once mobile client rollout completes.
2. **Phase 2 — Security Hardening (ISO 27001 / SOC 2 Controls):**
   - Admin 2FA (TOTP), unified `security_audit_logs`, nonce-based CSP + HSTS, `/.well-known/security.txt`, CI dependency audit (`composer audit`).
3. **Phase 3 — Event-Weekend Reliability (99.9% SLO):**
   - Automated encrypted off-site backups + restore drill, external uptime & cron-heartbeat alerts, Cloudflare `stale-if-error` caching.

---

## 4. Guardrails When Implementing Later
- Never mention or collect unnecessary personal data (keep local-first architecture intact).
- Update `LegalDocument` defaults/seeders and native app privacy/consent strings cleanly when consent/export endpoints change (and remember `php artisan campbuddy:app-config-defaults` + `NativeKotlinSyncTest` if mobile config changes).
- Run `npm run test:js`, `npm run test:browser` (for offline/consent flows), and `php artisan test` before shipping any compliance phase.
