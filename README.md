# recommendz

recommendz is a desktop screenshot advisor. It captures a still frame of your screen on demand, analyzes the image locally, and recommends practical improvements for readability, visibility, layout, and focus.

## Features

- Desktop app built with Electron.
- One-click screenshot capture using the operating system screen picker when available.
- Local analysis of brightness, contrast, dynamic range, saturation, and visual complexity.
- Structured recommendation cards with priority, confidence, and next actions.
- No screenshot is uploaded or stored by this first version.

## Getting started

```bash
npm install
npm start
```

## Testing

```bash
npm test
```

## Packaging

```bash
npm run package
```

Packaged builds are written to `dist/`.

## Notes

Some operating systems require screen-recording permission before screenshots can be captured. If capture is denied, allow screen access for the app and try again.
