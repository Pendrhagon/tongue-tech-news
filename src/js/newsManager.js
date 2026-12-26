import { fetchNewsIds, fetchNewsById } from "./api.js";
import { createNews } from "./newsFactory.js";

// Number of news IDs processed in each batch
const BATCH_SIZE = 10;

// Create an independent manager for the news feed
export function createNewsManager() {
  let newsIds = null;
  let currentIndex = 0;
  let isLoading = false;

  // Check whether more news IDs are available
  function hasMoreNews() {
    return newsIds === null || currentIndex < newsIds.length;
  }

  // Load the next batch of news stories
  async function loadMoreNews() {
    if (isLoading || !hasMoreNews()) {
      return null;
    }

    isLoading = true;

    try {
      // Fetch the original list only once
      if (newsIds === null) {
        newsIds = await fetchNewsIds();
      }

      // Select the next group of IDs
      const batchIds = newsIds.slice(currentIndex, currentIndex + BATCH_SIZE);

      // Fetch all stories concurrently
      const results = await Promise.allSettled(
        batchIds.map((id) => fetchNewsById(id)),
      );

      const news = [];
      let failedCount = 0;
      let skippedCount = 0;

      // Preserve the original order of the news stories
      for (const result of results) {
        if (result.status === "rejected") {
          failedCount++;
          continue;
        }

        const story = createNews(result.value);

        if (story === null) {
          skippedCount++;
          continue;
        }

        news.push(story);
      }

      // Allow the same batch to be retried after a total failure
      if (batchIds.length > 0 && failedCount === batchIds.length) {
        throw new Error("Unable to load the requested news batch.");
      }

      // Advance only after processing the current batch
      currentIndex += batchIds.length;

      return {
        news,
        failedCount,
        skippedCount,
        hasMore: hasMoreNews(),
      };
    } finally {
      isLoading = false;
    }
  }

  return {
    loadMoreNews,
    hasMoreNews,
  };
}
