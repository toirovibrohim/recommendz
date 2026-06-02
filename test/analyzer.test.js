import assert from "node:assert/strict";
import test from "node:test";
import { analyzeScreenshot } from "../src/analysis/analyzer.js";

test("recommends increasing brightness for dark screenshots", () => {
  const analysis = analyzeScreenshot(createSolidImageData(64, 64, [24, 24, 24, 255]), {
    capturedAt: "2026-06-02T10:21:00.000Z",
  });

  assert.equal(analysis.metrics.brightness, 24);
  assert.equal(analysis.recommendations[0].id, "increase-brightness");
  assert.equal(analysis.recommendations[0].priority, "high");
});

test("recommends contrast improvements for flat screenshots", () => {
  const analysis = analyzeScreenshot(createSolidImageData(64, 64, [128, 128, 128, 255]));
  const ids = analysis.recommendations.map((recommendation) => recommendation.id);

  assert.ok(ids.includes("improve-contrast"));
});

test("returns a balanced recommendation for clear screenshots", () => {
  const analysis = analyzeScreenshot(createStripedImageData(96, 54));

  assert.equal(analysis.recommendations.length, 1);
  assert.equal(analysis.recommendations[0].id, "balanced-capture");
});

function createSolidImageData(width, height, [red, green, blue, alpha]) {
  const data = new Uint8ClampedArray(width * height * 4);

  for (let offset = 0; offset < data.length; offset += 4) {
    data[offset] = red;
    data[offset + 1] = green;
    data[offset + 2] = blue;
    data[offset + 3] = alpha;
  }

  return { data, width, height };
}

function createStripedImageData(width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  const tones = [42, 118, 186, 232];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const tone = tones[Math.floor(x / (width / tones.length))];

      data[offset] = tone;
      data[offset + 1] = tone;
      data[offset + 2] = tone;
      data[offset + 3] = 255;
    }
  }

  return { data, width, height };
}
