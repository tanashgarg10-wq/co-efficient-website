# Co-efficient — maintenance notes

These notes cover public forms and the sample workspace. Signed-in members can also create and join groups through the dashboard.

## Registration and visitor storage

- Responsive navigation and group discovery work, including topic, goal, experience, and weekly-time filters.
- Visitors can submit registration, group proposal, contact, and check-in forms without an account or provider sign-in. Registration collects full name, email, WhatsApp number, city, occupation, interests, learning goal, experience level, availability, and consent. A selected example group can also be recorded.
- Group proposals collect contact details and the proposed group's interest, goal, level, availability, and preferred size. Contact enquiries collect name, email, optional phone number, reason, and message. Check-ins contain the four reflection prompts; the form does not collect a new name or email.
- Each valid form submission is stored in D1 before synchronization to the owner's Google Sheet. The response confirms success only after both storage and sheet synchronization succeed. Public pages never list submitted details.
- The `coefficient_visitor` cookie is an opaque 256-bit browser recovery key. It is `HttpOnly`, `SameSite=Lax`, secure on HTTPS, and expires after one year. The database stores a SHA-256-derived guest identifier, not the raw cookie. This identifies a browser, not a verified person.
- The registration, proposal, contact, and check-in forms redirect to `/welcome` after confirmed success. That page checks this browser's latest successfully synchronized submission before displaying the WhatsApp invitation. A completed form does not automatically add someone to WhatsApp or reserve a learning-group place.
- Set `COMMUNITY_INVITE_URL` in the Worker environment. The registration endpoint returns the invitation only after it finds a synchronized submission for this visitor.
- Form entries are available to the Co-efficient team through the configured spreadsheet. There is no built-in team inbox, email delivery, notification service, or reflection-history screen.

## Google Sheets synchronization

- Set the spreadsheet ID and RSA public modulus in the deployed copy of `integrations/google-sheets/Code.gs`. The repository uses placeholders shared with a test fixture.
- `app/lib/sheets-sync.ts` sends a signed, bounded submission to a Google Apps Script web-app endpoint. `REGISTRATION_SHEETS_URL` identifies the deployed endpoint; `REGISTRATION_SIGNING_KEY` is a server-only private key configured in Sites runtime settings. The destination must verify the matching signature, append the intended columns, and deduplicate by submission ID. Never place the private key in source, browser code, or the hosting manifest.
- A successful receipt must identify the same submission ID. Only then does D1 receive a `synced_at` timestamp and the visitor receive a success response. A missing endpoint, invalid receipt, timeout, or destination failure must not unlock a new successful registration.
- Each open form reuses a UUID for an unchanged retry. D1 rejects attempts to reuse an ID for another browser or different data. If Google saved a row but its response was interrupted, the destination's ID deduplication prevents a second row on retry.
- Failed synchronization retains the D1 submission for retry. The visitor's form values remain on the current page. There is no scheduled background retry or automatic historical backfill. Reloading or closing the form discards its in-memory attempt ID; returning to submit again starts a new attempt.
- `REGISTRATION_SHEETS_TEST_MODE` is a local-development-only stub used for successful and failed synchronization tests. Production must use the configured Google endpoint and signing key. Do not claim a local stub test verifies the live Google connection.
- Keep the spreadsheet's intended sharing permissions and the team's retention/deletion process under review. The website does not publish the response rows, but the Google Sheet has its own access settings.

## Planner and demonstration limits

- The goal planner creates a clearly labelled **template-based demo**, with expandable weeks, milestones, practice tasks, discussion prompts, checkpoints, and task progress. No AI service is connected.
- Roadmaps are saved to D1 under the signed-in member ID. Saving a new plan replaces that member’s previous plan. Task changes require another save.
- A visitor cookie alone cannot retrieve a member roadmap. Account recovery rotates the recovery code and invalidates old sessions.
- The phone link calls **720-444-5410**.
- The six public sample groups are illustrative examples. Registration does not match a visitor to a group or reserve a place. Group proposals remain private and are not automatically published.
- The sample group workspace is a demonstration. Its sample task checkboxes reset when the page reloads; shared group progress and group membership are not connected.
- Mentor sessions and meetups are planned concepts, with **Details coming soon**. No speakers, dates, or venues are confirmed in the site.
- The two founder cards are **Tanash Garg — Co-founder** and **Juhi Mundra — Co-founder**. WebP copies of their supplied photos are bundled in `public/images/` at their original dimensions. Portrait framing is handled in CSS without retouching the photographs. Show names and roles only; biographies will be supplied later.
- Instagram, LinkedIn, and YouTube links are hidden while their configured URLs are empty.

## Validation and operational limits

- The server validates field lengths, email, phone digits, required registration consent, and roadmap structure. It rejects a filled honeypot, oversized JSON, and cross-origin form requests.
- Write limits currently permit 30 updates per browser and 200 per edge-provided hashed network address within a five-minute window. These are basic abuse controls, not proof of a person's identity or comprehensive spam prevention.
- Relevant tests are `tests/backend-validation.test.mjs`, `tests/backend-session.test.mjs`, `tests/backend-records.test.mjs`, `tests/backend-api.integration.mjs`, and `tests/sheets-sync.test.mjs`. Test files alone do not establish passing results.

## Before presenting additional community features as live

1. Connect a real AI service through the supported Sites secret setup if AI-generated roadmaps are desired. Keep credentials server-side, add a server route with appropriate validation, and change the demo labels only after the integration works. Never put API keys in source, browser code, or the hosting manifest.
2. Establish how the team reviews the Google Sheet and handles failed synchronization or retained D1 submissions. Add an inbox or notification/email integration if needed; submissions currently trigger no notifications.
3. The dashboard supports member-created groups. Matching from public form submissions and shared task tracking would require additional work.
4. Replace example groups and event placeholders with verified content. Add biographies, and real social URLs when supplied.
5. Review data-use wording and the team's retention/deletion process for contact details. Current forms explain the purpose of the information collected.
6. This Site is public at the owner's request. Preserve its audience on future updates unless the owner requests a change.

## Brand reference

The November 2026 visual update follows the owner's existing site at https://co-efficient-community.framer.website/.

- Preserve its typographic wordmark: **Co-Efficient**, Instrument Serif regular, `#4D302D`.
- Use warm cream `#E3E0D9`, brown `#4D302E`, and dusty blue `#A9BED9` as the core palette.
- Original Inter, Instrument Serif, DM Mono, and Ms Madi font files are bundled in `public/fonts/`.
- The original community artwork is bundled at `public/images/community-background.png`; its source is https://framerusercontent.com/images/mmzpZsTtgjwdrTUItRC7qwBsAA.png.
- The November 23 landing-page refinement keeps the cream canvas and brown wordmark, uses Instrument Serif for the main headings, and confines prominent blue to the original community artwork. The landing page has brown or outlined pill buttons, short copy, and a simple invitation on cream. Preserve this direction for future public-page refinements.
- The primary navigation has Our story, Groups, Our team, and Contact; the logo links home. Plan your goal and community registration remain available in the footer. Existing account and registration destinations are unchanged.

## Where to edit

| File | Content or behavior |
| --- | --- |
| `app/content.ts` | Brand data, navigation, mission, aims, example groups, founder cards, phone, social URLs, privacy copy, and roadmap template content |
| `app/page.tsx` | Landing-page copy, original community artwork, and the minimal introduction and invitation sections |
| `app/team/page.tsx`, `app/editorial.css` | Founder portraits, landing-page typography and layout, and shared navigation/footer refinements |
| `app/GoalPlanner.tsx` | Planner inputs, roadmap display, progress, and save/load behavior |
| `app/globals.css`, `app/planner.css`, and `app/registration.css` | Responsive styles, typography, colors, and component appearance |
| `app/welcome/page.tsx` | Submission-confirmation states and the WhatsApp invitation |
| `app/layout.tsx` | Page title, description, and site metadata |
| `app/api/records/route.ts` and `app/api/records/service.ts` | Idempotent D1 saves, sheet synchronization, and success gating |
| `app/lib/sheets-sync.ts` | Server-side signed requests to the Google Apps Script deployment |
| `app/api/registration-status/route.ts` | This browser's synchronized-submission status without exposing personal details |
| `app/api/roadmap/route.ts` | Signed-in member roadmap saves and loads |
| `app/visitor-session.ts` | Opaque browser cookie and derived guest identity |
| `app/api/write-limits.ts` | Browser and network write-rate limits |
| `app/api/validation.ts` | Server-side field limits, JSON validation, and request checks |
| `db/schema.ts` and `drizzle/` | D1 table definitions and schema migrations |

Keep the spelling **Co-efficient** in prose and preserve **Co-Efficient** in the original wordmark. Leave social URLs empty until the actual destinations are supplied. Configure the project ID privately at deployment time. Future database changes should add a new migration; do not rewrite migrations already applied.

