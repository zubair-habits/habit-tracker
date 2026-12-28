# Habit Tracker

A personal habit tracker that runs as an installable web app and works offline.

- **Open it:** https://zubair-habits.github.io/habit-tracker/
- **Your data stays on your device.** There is no server and no account. Use **Settings → Back up** now and then, because clearing the browser's data deletes your habits.
- **Install on Android:** open the link in Chrome, tap ⋮, then **Add to Home screen**.

## For developers

Plain HTML, CSS and JavaScript with no build step. Serve the folder with any local web server.

- Tests: open `tests/index.html` in a browser, or run `node tests/<name>.test.js`. GitHub runs them all on every pull request.
- Offline file list: `node tests/check-app-files.mjs`
- Rules and history: `CLAUDE.md`. Specs: `docs/modules/`.
- Merging to `main` publishes the app.
