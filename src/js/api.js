// Base URL for the official Hacker News API
const BASE_URL = "https://hacker-news.firebaseio.com/v0";

// Maximum waiting time for each request (10 seconds)
const TIMEOUT_MS = 10000;

// Perform an HTTP request and handle errors and timeouts
async function fetchData(endpoint) {
  const controller = new AbortController();

  const timeoutId = setTimeout(() => {
    controller.abort();
  }, TIMEOUT_MS);

  try {
    const response = await fetch(`${BASE_URL}/${endpoint}`, {
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("Request timed out.");
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

// Fetch the IDs of the latest news stories
export async function fetchNewsIds() {
  const ids = await fetchData("newstories.json");

  if (!Array.isArray(ids)) {
    throw new TypeError("Invalid news ID list format.");
  }

  return ids;
}

// Fetch the details of a single news story
export async function fetchNewsById(id) {
  if (typeof id !== "number") {
    throw new TypeError("News ID must be a number.");
  }

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new RangeError("News ID must be a positive safe integer.");
  }

  const news = await fetchData(`item/${id}.json`);

  if (news?.id !== id) {
    throw new Error(`News item ${id} is unavailable.`);
  }

  return news;
}
