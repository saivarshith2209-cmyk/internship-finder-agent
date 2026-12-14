# Internship Finder Agent

A local hackathon app: profile → official career pages → autonomous browser research → eligibility comparison → source-linked results.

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

`agent.mjs` creates a research goal from the candidate profile. TinyFish decides how to navigate the company site, use job-board filters, open postings, compare requirements, and report findings. This is model-driven browser automation, not a hardcoded table. It uses TinyFish's own model; no additional LLM API key is needed.

`server.mjs` manages a queue with at most two company searches at a time and streams progress to the browser. It calls the documented `POST https://agent.tinyfish.ai/v1/automation/run-sse` endpoint with server-side `X-API-Key` authentication. Each company run has a five-minute budget. Twenty companies can take a substantial amount of time. Browser automation is metered; a new click starts a new paid search. Historical results are not replayed as live data.

## Demo script

“I enter the student's skills, graduation year, location and availability. My agent explores official company career pages, checks individual postings, and flags missing eligibility or schedule information. I can watch its browser, inspect its sources, and export the results. It never applies for me.”

Use the pilot first. No matches is a valid outcome. Do not represent unconfirmed forms or expired postings as open opportunities. All 20 company URLs are starting points, not promises of current openings.

## Limits

- TinyFish supplies the reasoning and extraction; model errors remain possible. Inspect sources before acting.
- Openings are a point-in-time snapshot. Missing deadlines are **Not stated**; unclear eligibility is **Unconfirmed**.
- **Potential match** requires the agent to report explicit schedule support and confirmed eligibility, an open posting, and source/application links. Other candidates are **Needs verification**. Neither label guarantees an offer or eligibility.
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
