const MAX_EDGE_COLUMNS = 96;
const MAX_EDGE_ROWS = 54;
const MAX_PIXEL_SAMPLES = 120000;

export function analyzeScreenshot(imageData, options = {}) {
  validateImageData(imageData);

  const { data, width, height } = imageData;
  const sampled = samplePixels(data, width, height);
  const visualComplexity = calculateVisualComplexity(data, width, height);
  const metrics = {
    width,
    height,
    aspectRatio: round(width / height, 2),
    brightness: round(sampled.averageLuminance, 1),
    contrast: round(sampled.contrast, 1),
    dynamicRange: round(sampled.maxLuminance - sampled.minLuminance, 1),
    saturation: round(sampled.averageSaturation, 1),
    visualComplexity: round(visualComplexity, 1),
    darkPixelPercent: round(sampled.darkPixelRatio * 100, 1),
    brightPixelPercent: round(sampled.brightPixelRatio * 100, 1),
  };

  const recommendations = buildRecommendations(metrics);

  return {
    capturedAt: options.capturedAt ?? new Date().toISOString(),
    summary: buildSummary(metrics, recommendations),
    metrics,
    recommendations,
  };
}

function validateImageData(imageData) {
  if (!imageData || !imageData.data || !imageData.width || !imageData.height) {
    throw new TypeError("Expected image data with data, width, and height.");
  }

  if (imageData.data.length < imageData.width * imageData.height * 4) {
    throw new TypeError("Image data buffer is smaller than the declared dimensions.");
  }
}

function samplePixels(data, width, height) {
  const pixelCount = width * height;
  const step = Math.max(1, Math.floor(pixelCount / MAX_PIXEL_SAMPLES));
  let samples = 0;
  let luminanceTotal = 0;
  let luminanceSquaredTotal = 0;
  let saturationTotal = 0;
  let minLuminance = 255;
  let maxLuminance = 0;
  let darkPixels = 0;
  let brightPixels = 0;

  for (let pixelIndex = 0; pixelIndex < pixelCount; pixelIndex += step) {
    const offset = pixelIndex * 4;
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    const alpha = data[offset + 3];

    if (alpha === 0) {
      continue;
    }

    const luminance = getLuminance(red, green, blue);
    const saturation = getSaturation(red, green, blue);

    samples += 1;
    luminanceTotal += luminance;
    luminanceSquaredTotal += luminance * luminance;
    saturationTotal += saturation;
    minLuminance = Math.min(minLuminance, luminance);
    maxLuminance = Math.max(maxLuminance, luminance);

    if (luminance < 45) {
      darkPixels += 1;
    }

    if (luminance > 220) {
      brightPixels += 1;
    }
  }

  if (samples === 0) {
    return {
      averageLuminance: 0,
      contrast: 0,
      averageSaturation: 0,
      minLuminance: 0,
      maxLuminance: 0,
      darkPixelRatio: 0,
      brightPixelRatio: 0,
    };
  }

  const averageLuminance = luminanceTotal / samples;
  const variance = luminanceSquaredTotal / samples - averageLuminance * averageLuminance;

  return {
    averageLuminance,
    contrast: Math.sqrt(Math.max(variance, 0)),
    averageSaturation: saturationTotal / samples,
    minLuminance,
    maxLuminance,
    darkPixelRatio: darkPixels / samples,
    brightPixelRatio: brightPixels / samples,
  };
}

function calculateVisualComplexity(data, width, height) {
  const stepX = Math.max(1, Math.floor(width / MAX_EDGE_COLUMNS));
  const stepY = Math.max(1, Math.floor(height / MAX_EDGE_ROWS));
  let comparisons = 0;
  let diffTotal = 0;

  for (let y = stepY; y < height; y += stepY) {
    for (let x = stepX; x < width; x += stepX) {
      const current = getPixelLuminance(data, width, x, y);
      const left = getPixelLuminance(data, width, x - stepX, y);
      const top = getPixelLuminance(data, width, x, y - stepY);

      diffTotal += Math.abs(current - left) + Math.abs(current - top);
      comparisons += 2;
    }
  }

  return comparisons === 0 ? 0 : diffTotal / comparisons;
}

function buildRecommendations(metrics) {
  const recommendations = [];

  if (metrics.brightness < 70) {
    recommendations.push(createRecommendation({
      id: "increase-brightness",
      priority: "high",
      category: "readability",
      title: "Increase brightness before acting on details",
      description: "The screenshot is very dark, so text and smaller controls may be hard to read.",
      actions: [
        "Raise display brightness or switch the app/page to a lighter theme.",
        "Retake the screenshot after opening the area you want reviewed.",
      ],
      confidence: confidenceFromDistance(70 - metrics.brightness, 70),
    }));
  }

  if (metrics.brightness > 205 || metrics.brightPixelPercent > 38) {
    recommendations.push(createRecommendation({
      id: "reduce-glare",
      priority: "medium",
      category: "visibility",
      title: "Reduce bright areas and glare",
      description: "Large bright regions can wash out interface boundaries and make recommendations less precise.",
      actions: [
        "Lower screen brightness or avoid white backgrounds when possible.",
        "Zoom in on the relevant window before capturing.",
      ],
      confidence: confidenceFromDistance(Math.max(metrics.brightness - 205, metrics.brightPixelPercent - 38), 50),
    }));
  }

  if (metrics.contrast < 32 && metrics.dynamicRange < 130) {
    recommendations.push(createRecommendation({
      id: "improve-contrast",
      priority: "high",
      category: "accessibility",
      title: "Improve contrast for better readability",
      description: "The image has a narrow luminance range, which often means text, icons, or controls blend into the background.",
      actions: [
        "Use a higher contrast theme or increase text weight.",
        "Prefer dark text on light backgrounds or light text on dark backgrounds.",
      ],
      confidence: confidenceFromDistance(32 - metrics.contrast + (130 - metrics.dynamicRange) / 4, 64),
    }));
  }

  if (metrics.visualComplexity > 44) {
    recommendations.push(createRecommendation({
      id: "reduce-visual-complexity",
      priority: "medium",
      category: "focus",
      title: "Focus the capture on one decision area",
      description: "The screenshot contains many sharp visual changes, which usually indicates a dense or cluttered view.",
      actions: [
        "Crop or capture only the window/region that needs advice.",
        "Close sidebars, notifications, or unrelated panels before analyzing.",
      ],
      confidence: confidenceFromDistance(metrics.visualComplexity - 44, 45),
    }));
  }

  if (metrics.saturation < 9 && metrics.contrast < 45) {
    recommendations.push(createRecommendation({
      id: "add-visual-grouping",
      priority: "low",
      category: "design",
      title: "Add visual grouping cues",
      description: "The screenshot is mostly neutral with modest contrast, so sections may not stand apart clearly.",
      actions: [
        "Use subtle accent colors for primary actions and status indicators.",
        "Group related elements with spacing, borders, or cards.",
      ],
      confidence: confidenceFromDistance(9 - metrics.saturation + (45 - metrics.contrast) / 5, 25),
    }));
  }

  if (metrics.aspectRatio < 1.1) {
    recommendations.push(createRecommendation({
      id: "use-landscape-layout",
      priority: "low",
      category: "layout",
      title: "Consider a wider capture for desktop context",
      description: "A near-square or portrait capture may omit surrounding desktop context that could affect recommendations.",
      actions: [
        "Capture the full window or full display when asking for workflow advice.",
        "Use region capture for narrow UI details only.",
      ],
      confidence: confidenceFromDistance(1.1 - metrics.aspectRatio, 0.6),
    }));
  }

  if (recommendations.length === 0) {
    recommendations.push(createRecommendation({
      id: "balanced-capture",
      priority: "low",
      category: "quality",
      title: "The capture looks ready for analysis",
      description: "Brightness, contrast, and visual density are balanced enough for a reliable review.",
      actions: [
        "Ask a specific question about the screenshot to get more targeted recommendations.",
        "Capture a smaller region if you only need advice on one part of the screen.",
      ],
      confidence: 0.74,
    }));
  }

  return recommendations.sort((left, right) => {
    const priorityRank = { high: 0, medium: 1, low: 2 };
    return priorityRank[left.priority] - priorityRank[right.priority];
  });
}

function buildSummary(metrics, recommendations) {
  const topRecommendation = recommendations[0];

  if (topRecommendation.id === "balanced-capture") {
    return "The screenshot is clear enough for review. No major capture-quality issues were detected.";
  }

  return `Detected ${recommendations.length} recommendation${recommendations.length === 1 ? "" : "s"}. Start with: ${topRecommendation.title}.`;
}

function createRecommendation({ id, priority, category, title, description, actions, confidence }) {
  return {
    id,
    priority,
    category,
    title,
    description,
    actions,
    confidence: round(Math.min(Math.max(confidence, 0.4), 0.95), 2),
  };
}

function confidenceFromDistance(distance, scale) {
  return 0.55 + Math.min(Math.max(distance, 0), scale) / scale * 0.35;
}

function getPixelLuminance(data, width, x, y) {
  const offset = (y * width + x) * 4;
  return getLuminance(data[offset], data[offset + 1], data[offset + 2]);
}

function getLuminance(red, green, blue) {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getSaturation(red, green, blue) {
  const max = Math.max(red, green, blue) / 255;
  const min = Math.min(red, green, blue) / 255;

  if (max === 0) {
    return 0;
  }

  return (max - min) / max * 100;
}

function round(value, decimals) {
  const multiplier = 10 ** decimals;
  return Math.round(value * multiplier) / multiplier;
}
