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
  setLoading(true);

  try {
    const result = await newsManager.loadMoreNews();

    if (result === null) {
      return;
    }

    renderNews(result.news);

    displayedNewsCount += result.news.length;

    updateControls(result.hasMore);

    setLoading(false);

    showStatus(getStatusMessage(result));
  } catch (error) {
    console.error("Failed to load news:", error);

    setLoading(false);

    showError(
      "Impossibile caricare le notizie. Controlla la connessione e riprova.",
    );

    updateControls(false, true);
  }
}

// Register user interaction handlers
setupEventListeners(loadNews);

// Load the first batch when the application starts
await loadNews();
