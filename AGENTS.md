# AGENTS.md

## Project overview

**recommendz** is a single-process Electron desktop app. It captures a screenshot via the OS screen picker (or an auto-selected source in headless/cloud environments), analyzes image metrics locally, and displays recommendation cards. There is no backend, database, or separate services.

## Cursor Cloud specific instructions

### Dependencies

Run `npm install` from the repo root (handled by the VM update script). Node.js 22+ and npm are preinstalled.

### Lint

No linter is configured in this repo. There is no `npm run lint` script.

### Tests

```bash
npm test
```

Runs `node --test` against `test/analyzer.test.js` (unit tests for the local image analyzer only; no Electron UI tests).

### Run the app (development)

```bash
npm start
# or
npm run dev
```

Both commands run `electron .`. There is no separate dev server or hot-reload pipeline.

**Cloud VM note:** In this Linux cloud environment, Electron must be launched with `--no-sandbox`:

```bash
./node_modules/.bin/electron . --no-sandbox
```

DBus connection warnings in stderr are benign and do not block the app. A graphical display is required (`DISPLAY=:1` is available in the cloud VM).

For long-running sessions, start Electron in a tmux session (see cloud agent tooling conventions).

### Screen capture in cloud VMs

The main process registers a `setDisplayMediaRequestHandler` that auto-selects the primary screen via `desktopCapturer`. In the cloud VM, clicking **Capture screenshot** typically captures immediately without a manual picker dialog.

Some host OSes require screen-recording permission; if capture fails, check OS permissions and retry.

### Packaging (optional)

```bash
npm run package
```

Produces a distributable in `dist/` via `@electron/packager`. Not required for day-to-day development.

### Architecture

| Path | Role |
|---|---|
| `src/main.cjs` | Electron main process, window creation, screen-capture IPC |
| `src/preload.cjs` | Context bridge for renderer |
| `src/renderer.js` | UI, capture orchestration, analysis display |
| `src/analysis/analyzer.js` | Local brightness/contrast/complexity heuristics |
| `index.html` | App shell |
