# Internship Finder Agent

A local hackathon app: profile → public career-listing research → local skill and explicit-constraint comparison → source-linked results.

## Run on this computer

Requires Node.js 22 or newer. No package installation is needed.

1. Open this folder in VS Code.
2. Open **Terminal → New Terminal**.
3. Run `npm start`.
4. Open http://127.0.0.1:3000.
5. Review your profile summary. Use **Edit profile** to change your skills or availability, leave **Pilot: 3** selected, and click **Start agent**. Expand **Customize companies** to choose individual targets.
6. Expand the activity log's browser links and result evidence to demonstrate the agent working.
7. Choose **All 20** for the full assignment. Export JSON or CSV when done.

The server uses `TINYFISH_API_KEY` from its environment. If the UI says the key is missing or a run rejects an old key, copy `.env.example` to `.env`, set your current key there, and restart with `npm start`. The local `.env` file overrides an inherited key only if you start with `node --env-file=.env server.mjs` after clearing the old variable, or use the PowerShell command below first:

```powershell
Remove-Item Env:TINYFISH_API_KEY -ErrorAction SilentlyContinue
npm start
```

Never put the key in the browser, exported research, or a Git commit. `.env` is ignored by Git. The supplied project contains no API key.

## What makes this an agent?

`agent.mjs` creates a factual public-listings research goal for each company. TinyFish navigates the company site, uses job-board filters, opens postings and returns published requirements. The candidate's skills, projects, education and graduation year are not sent to TinyFish. The Node server compares the returned facts with the profile locally. This changes the task scope from remote candidate assessment to public-information collection; it does not guarantee provider acceptance or bypass policy checks. No additional LLM API key is needed.

Local matching uses exact skill names with a few aliases (React.js/React, JavaScript/JS, DSA, C/C++), explicit graduation-year lists, fixed start months/durations, and city/India-remote constraints. It does not understand all skill synonyms, evaluate project quality, parse every degree rule, or guarantee full eligibility. Missing and ambiguous details remain unconfirmed.

`server.mjs` manages a queue with at most two company searches at a time and streams progress to the browser. It calls the documented `POST https://agent.tinyfish.ai/v1/automation/run-sse` endpoint with server-side `X-API-Key` authentication. Each company run has a five-minute budget. Twenty companies can take a substantial amount of time. Browser automation is metered; a new click starts a new paid search. Historical results are not replayed as live data.

## Demo script

“I enter the student's skills, graduation year, location and availability. TinyFish collects published facts from official company career pages. My backend compares explicit requirements with the profile locally and flags missing information. I can watch the browser, inspect sources, and export results. It never applies for me.”

Use the pilot first. No matches is a valid outcome. Do not represent unconfirmed forms or expired postings as open opportunities. All 20 company URLs are starting points, not promises of current openings.

## Limits

- TinyFish supplies the reasoning and extraction; model errors remain possible. Inspect sources before acting.
- Openings are a point-in-time snapshot. Missing deadlines are **Not stated**; unclear eligibility is **Unconfirmed**.
- **Potential match** requires an open posting, explicit graduation-year and schedule support, supported location, local skill overlap without unmatched listed skills, and source/application links. Full degree and other qualifications still need review. Other candidates are **Needs verification**. Neither label guarantees an offer or eligibility.
- Searches are capped at ten relevant roles per company; the agent must disclose additional results or incomplete coverage.
- Blocked pages, login walls, expired listings and conflicts are reported. Failed streams are never retried automatically because the remote run may still be executing. Inspect the run link first.
- Failed terminal events preserve the provider reason; if the stream omits it, the app reads the existing run's diagnostics without starting another automation. Policy, authentication, billing and rate-limit rejections pause the queue. Already-started checks may finish; untouched companies are marked **skipped** and do not increment the completed counter.
- Keep the tab open. Closing it stops scheduling new companies; a browser task already started may continue remotely. The app has no cancellation or resumable history yet. Download results before reloading.
- This server binds to your computer's loopback address. It is a local hackathon demo, not a deployed multi-user service.
- Tests use simulated provider responses and do not spend TinyFish credits. A live app run still needs checking with **Start agent**.

## Files

- `public/index.html`: profile form, live activity, company selection, evidence and exports.
- `public/apple.css`: black product-stage theme, glossy layered cards, opening text animation, pointer-responsive hero, compact profile launchpad, responsive layouts and reduced-motion support. SF Pro is used when available; Windows uses Segoe UI.
- `agent.mjs`: goals, input/result validation, streaming API integration.
- `server.mjs`: local API and concurrency queue.
- `agent.test.mjs`: stream, schema, safety-boundary and provider-result tests.
- `scripts/browser-check.cjs`: desktop/mobile, profile editing, keyboard, animation, menu and simulated stream checks.

Run tests with `npm test`.

For browser checks, run `npm install`, then `npx playwright install chromium`. Start the app in another terminal and run `npm run test:browser`. On Windows with Microsoft Edge already installed, set `$env:BROWSER_CHANNEL = 'msedge'` instead of downloading Chromium. Browser checks simulate research responses and do not start paid TinyFish runs. Screenshots are written to the Git-ignored `test-artifacts/` folder.

Official API reference: https://docs.tinyfish.ai/quick-start
