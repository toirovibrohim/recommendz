import { analyzeScreenshot } from "./analysis/analyzer.js";

const captureButton = document.querySelector("[data-capture-button]");
const previewImage = document.querySelector("[data-preview-image]");
const emptyPreview = document.querySelector("[data-empty-preview]");
const statusText = document.querySelector("[data-status]");
const summaryText = document.querySelector("[data-summary]");
const recommendationsList = document.querySelector("[data-recommendations]");
const metricsList = document.querySelector("[data-metrics]");
const versionText = document.querySelector("[data-version]");

captureButton.addEventListener("click", async () => {
  setLoading(true);
  setStatus("Requesting screen access...");

  try {
    const capture = await captureScreenshot();
    const analysis = analyzeScreenshot(capture.imageData);

    renderPreview(capture.dataUrl);
    renderAnalysis(analysis);
    setStatus("Analysis complete.");
  } catch (error) {
    console.error(error);
    setStatus(getFriendlyError(error));
  } finally {
    setLoading(false);
  }
});

window.recommendz.getAppVersion().then((version) => {
  versionText.textContent = `v${version}`;
});

async function captureScreenshot() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error("Screen capture is not supported in this environment.");
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: {
      frameRate: 1,
    },
    audio: false,
  });

  try {
    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;

    await video.play();
    await waitForVideoFrame(video);

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    return {
      imageData: context.getImageData(0, 0, canvas.width, canvas.height),
      dataUrl: canvas.toDataURL("image/png"),
    };
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

function waitForVideoFrame(video) {
  if ("requestVideoFrameCallback" in video) {
    return new Promise((resolve) => {
      video.requestVideoFrameCallback(() => resolve());
    });
  }

  return new Promise((resolve) => {
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      resolve();
      return;
    }

    video.addEventListener("loadeddata", () => resolve(), { once: true });
  });
}

function renderPreview(dataUrl) {
  previewImage.src = dataUrl;
  previewImage.hidden = false;
  emptyPreview.hidden = true;
}

function renderAnalysis(analysis) {
  summaryText.textContent = analysis.summary;
  recommendationsList.replaceChildren(...analysis.recommendations.map(renderRecommendation));
  metricsList.replaceChildren(...renderMetrics(analysis.metrics));
}

function renderRecommendation(recommendation) {
  const item = document.createElement("article");
  item.className = `recommendation recommendation--${recommendation.priority}`;

  const header = document.createElement("div");
  header.className = "recommendation__header";

  const title = document.createElement("h3");
  title.textContent = recommendation.title;

  const badge = document.createElement("span");
  badge.className = "badge";
  badge.textContent = `${recommendation.priority} · ${Math.round(recommendation.confidence * 100)}%`;

  header.append(title, badge);

  const description = document.createElement("p");
  description.textContent = recommendation.description;

  const actions = document.createElement("ul");
  actions.className = "actions";

  for (const action of recommendation.actions) {
    const actionItem = document.createElement("li");
    actionItem.textContent = action;
    actions.append(actionItem);
  }

  item.append(header, description, actions);
  return item;
}

function renderMetrics(metrics) {
  const metricEntries = [
    ["Size", `${metrics.width} x ${metrics.height}`],
    ["Brightness", `${metrics.brightness}/255`],
    ["Contrast", metrics.contrast],
    ["Dynamic range", `${metrics.dynamicRange}/255`],
    ["Saturation", `${metrics.saturation}%`],
    ["Visual complexity", metrics.visualComplexity],
    ["Bright pixels", `${metrics.brightPixelPercent}%`],
    ["Dark pixels", `${metrics.darkPixelPercent}%`],
  ];

  return metricEntries.map(([label, value]) => {
    const item = document.createElement("div");
    item.className = "metric";

    const labelElement = document.createElement("dt");
    labelElement.textContent = label;

    const valueElement = document.createElement("dd");
    valueElement.textContent = value;

    item.append(labelElement, valueElement);
    return item;
  });
}

function setLoading(isLoading) {
  captureButton.disabled = isLoading;
  captureButton.textContent = isLoading ? "Analyzing..." : "Capture screenshot";
}

function setStatus(message) {
  statusText.textContent = message;
}

function getFriendlyError(error) {
  if (error.name === "NotAllowedError") {
    return "Screen access was denied. Allow screen capture and try again.";
  }

  return error.message || "Something went wrong while capturing the screenshot.";
}
