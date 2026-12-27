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
    messages.push(`Notizie visualizzate: ${displayedNewsCount}.`);
  }

  if (result.failedCount > 0) {
    messages.push(`Notizie non recuperate: ${result.failedCount}.`);
  }

  if (result.skippedCount > 0) {
    messages.push(`Notizie non disponibili: ${result.skippedCount}.`);
  }

  if (!result.hasMore) {
    messages.push(
      displayedNewsCount === 0
        ? "Nessuna notizia disponibile."
        : "Hai raggiunto la fine delle notizie.",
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
      "Impossibile caricare le notizie. Controlla la connessione e riprova.",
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
