# Co-efficient

[co-efficient.site](https://co-efficient.site/) · [Learning groups](https://co-efficient.site/groups) · [Team](https://co-efficient.site/team)

Co-efficient helps people find a small group to learn with. A visitor can explore examples, propose a group or share a learning goal. Members can create groups, join one with space available and save a weekly plan.

<img src="public/images/community-background.png" width="620" alt="A gathering of blue figures under yellow stars">

## How the pieces fit together

The public registration form and the member dashboard serve different purposes. Submitting a form sends an enquiry to the team. Joining a group from the dashboard changes its membership.

| Feature | Source | Design detail |
| --- | --- | --- |
| Discovery | [Content](app/content.ts) and [groups](app/groups/page.tsx) | Sample groups can be filtered without signing in. |
| Registration | [Forms](app/components/CommunityForms.tsx) and [record service](app/api/records/service.ts) | The server saves the submission before syncing it. An unchanged retry carries the same ID. |
| Sheet sync | [Signing helper](app/lib/sheets-sync.ts) and [receiver](integrations/google-sheets/Code.gs) | A matching receipt is required before the welcome screen can show the community invite. |
| Membership | [Dashboard](app/dashboard) and [store](app/lib/member-store.ts) | Database writes enforce capacity and prevent duplicate memberships. |
| Planning | [Planner](app/GoalPlanner.tsx) and [roadmap API](app/api/roadmap/route.ts) | A guided template turns a goal and time budget into tasks. The saved plan belongs to the signed-in member. |

## Local development

Use Node.js 24 and npm. The app uses React, TypeScript, Vinext, Cloudflare Workers and D1.

```sh
npm ci
npm test
npm run dev
```

Open the local URL printed by Vite. To use accounts or forms on a new local database, run `npm run build` and follow the [local migration instructions](FRAMEWORK.md#local-d1-migrations) with the SQL files in [drizzle](drizzle) in numeric order. Start the built preview with `npm start`.

## Configuration

The repository contains the website source from ChatGPT Sites, including the public artwork, fonts and team photos. The hosting manifest keeps the DB binding and leaves the project ID unset. Use your own deployment settings.

For local form testing, set `REGISTRATION_SHEETS_TEST_MODE` to `success` or `failure` in the development Worker environment. For a connected deployment, configure `REGISTRATION_SHEETS_URL` and `REGISTRATION_SIGNING_KEY` privately. Set the matching public modulus and spreadsheet ID in your deployed Apps Script copy. Set `COMMUNITY_INVITE_URL` on the Worker to enable the optional WhatsApp link.

[Maintenance notes](SITE-NOTES.md) cover styling, content and registration behavior. [Framework notes](FRAMEWORK.md) cover the build and local runtime. The tests under [tests](tests) use synthetic data. The HTTP integration scripts require a local preview.

The source license is in [LICENSE](LICENSE). Photographs, artwork, brand assets and fonts retain their respective rights and licenses.
