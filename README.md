# The Dumbbell Dispatch

[Read the fictional sample](https://aliiqbal24.github.io/dumbbell-dispatch/)

Turn a workout into a private, printable sports paper. A weight plate gets to address the press. Check the figures underneath the jokes, switch workouts or ask the editors for a new headline.

## Try the fictional sample

Open [public/index.html](public/index.html) directly, or run `node server.cjs` with Node 22 or newer and visit http://127.0.0.1:47136/. No package install, account or database is needed for the six example issues.

- Open December 24. The Legs desk reports 10 sets and 98 reps. **Check facts** shows how two additional sets of timed planks bring the session to 12 working sets. The warm-up is excluded.
- **Rewrite** changes the fictional angle without changing a single rep. Check December 22 for the bench's employee review and December 16 for a mileage claim.
- **Save clipping** creates a 1080 × 1350 PNG containing a satirical headline, quote and illustrated reporter. It omits dates, names and numbers. **Print** opens the browser print dialog with the full private issue. Use Save as PDF for a private keepsake. The example is labeled as fiction.

## Connect a Hevy account

An independent integration. OAuth is inactive until configured. No personal API key is used. Read the [developer terms](https://developers.hevy.com/terms), [documented OAuth flow](https://developers.hevy.com/authentication) and [workouts reference](https://developers.hevy.com/docs). Before sharing the integration, request the necessary approval. Use only authorized test accounts in the meantime.

1. Register one application at [Hevy Developers](https://developers.hevy.com/apps). Select only `read-workout`. Set the callback to your exact public HTTPS origin followed by `/oauth/callback`. For a private test, use `http://127.0.0.1:47136/oauth/callback` only if the developer portal accepts the loopback URL.
2. For a private local test, run **`node launch.cjs`** and enter the requested values directly in your terminal. The client secret is hidden and the command writes no credentials to disk. Open http://127.0.0.1:47136/privacy to verify the displayed operator and hosting details. For hosted use, configure the six environment variables in the table below through your hosting provider. Never commit credentials. Only the name, contact address and hosting disclosure appear on the privacy page.
3. For hosting, launch `node server.cjs`. Run one persistent Node process behind TLS and forward to the service on port 47136. Set `HOST=0.0.0.0` inside a private container network and pass `PORT` if the host requires it. An optional Dockerfile is included. Its default command starts the hosted server. The separate interactive launcher is for local use. The login flow uses short-lived in-process state. Multi-instance routing without affinity and serverless functions are unsupported. Configure the host to omit request query strings, sensitive headers and bodies from logs and disable response caching. Do not add analytics or session recording.
4. Choose **Connect Hevy**, review the consent notice and continue to Hevy. Approve the read permission on your own account. A successful issue says **Personal**. An empty page of workouts shows an explicit notice with labeled samples. Declines and failed reads return to the demo.
5. Check the exercise totals against the selected workout. **Clear this edition** restores the sample. Disconnect in Hevy to revoke the grant.

## Hosted configuration

| Environment variable | Value |
|---|---|
| PUBLIC_ORIGIN | Exact HTTPS origin without a path or query |
| HEVY_ID | Registered OAuth client ID |
| HEVY_SECRET | Server-side OAuth client secret |
| OPERATOR_NAME | Public name of the responsible developer |
| CONTACT_EMAIL | Monitored public support address |
| HOSTING_NOTICE | Truthful description of the provider, its region, log handling and retention, user rights and other required hosting disclosures |

The server publishes the privacy notice at `/privacy`. Match this notice and your hosting arrangements to the [developer terms](https://developers.hevy.com/terms) before any real connections. Review the consent record requirement for your jurisdiction. The app enforces an explicit consent step, keeps no persistent consent records and makes no legal compliance claim. Configure your host to exclude sensitive request data from logs or use a different host.

## What happens to a workout

A random, single-use login state is tied to an HttpOnly cookie, with a ten-minute expiry. The server exchanges the authorization code and requests one page of up to ten workouts. It keeps no token store, file, database or account history. The server receives the OAuth profile fields and raw page in memory, then returns only UTC timestamps and derived exercise-group counts, including durations, distances and excluded warm-ups. No raw titles, notes, identifiers, media, weights or credentials go into the rendered edition. No external model or automated social posting is used.

Every non-warm-up set counts once, even if duration or repetitions are missing. Only positive integer repetitions contribute to the rep count. The sports desks group exercise names using broad English keywords. Unrecognized names use the Other desk. This can misclassify custom exercises, especially in other languages. The desk with the most sets leads, with repetitions breaking ties, then a fixed category order. A workout with no working sets gets a quiet issue. The stories are jokes, never performance advice.

## Verify

```sh
node --test tests/app.test.cjs
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/browser.mjs
```

No credentials are used by these checks. Browser tests exercise six fictional workouts, three headlines and seven viewport sizes. A simulated OAuth flow checks consent, callback rendering, address cleanup and clearing. A live Hevy test with an approved client and an authorized account is still needed before entry.

## Credits

Original illustrated press conference, headlines and interface. The three reporter costumes are baked into public/ink.js. Run `python3 ink.py` to regenerate them from public/plate.svg and the costume drawings. Typefaces are Fraunces, UnifrakturCook, Anton, Manrope and IBM Plex Mono under the SIL Open Font License. License files are in [public/fonts](public/fonts/).
