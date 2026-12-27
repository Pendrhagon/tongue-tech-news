import { createNewsManager } from "./newsManager.js";

import {
  renderNews,
  setLoading,
  showStatus,
  showError,
  updateControls,
  setupEventListeners,
} from "./ui.js";

// Create the news feed manager
const newsManager = createNewsManager();

// Track the total number of displayed stories
let displayedNewsCount = 0;

// Prevent overlapping interface updates
let isLoading = false;

// Build a status message for the current batch
function getStatusMessage(result) {
  const messages = [];

  if (result.news.length > 0) {
    messages.push(`Stories displayed: ${displayedNewsCount}.`);
  }

  if (result.failedCount > 0) {
    messages.push(`Failed to load: ${result.failedCount}.`);
  }

  if (result.skippedCount > 0) {
    messages.push(`Unavailable stories: ${result.skippedCount}.`);
  }

  if (!result.hasMore) {
    messages.push(
      displayedNewsCount === 0
        ? "No stories available."
        : "You’ve reached the end of the feed.",
    );
  }

  return messages.join(" ");
}

// Load and display the next batch of news
async function loadNews() {
  // Ignore repeated requests while loading
  if (isLoading) {
    return;
  }

  isLoading = true;

  let statusMessage = "";

  try {
    setLoading(true);

    const result = await newsManager.loadMoreNews();

    // Handle unavailable or exhausted news batches
    if (result === null) {
      updateControls(newsManager.hasMoreNews());
      return;
    }

    // Append new stories to the existing feed
    renderNews(result.news);

    // Update the total number of displayed stories
    displayedNewsCount += result.news.length;

    // Update button visibility
    updateControls(result.hasMore);

    // Prepare the final status message
    statusMessage = getStatusMessage(result);
  } catch (error) {
    console.error("Failed to load news:", error);

    showError(
      "Could not load stories. Check your connection and try again.",
    );

    updateControls(false, true);
  } finally {
    // Always restore the interface loading state
    isLoading = false;

    setLoading(false);
  }

  // Display the status after restoring the interface
  if (statusMessage) {
    showStatus(statusMessage);
  }
}

// Register user interaction handlers
setupEventListeners(loadNews);

// Load the first batch when the application starts
await loadNews();
