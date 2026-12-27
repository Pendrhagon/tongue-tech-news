// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import html from "../index.html?raw";

// Mock the external API service
const { fetchNewsIds, fetchNewsById } = vi.hoisted(() => ({
  fetchNewsIds: vi.fn(),
  fetchNewsById: vi.fn(),
}));

vi.mock("../src/js/api.js", () => ({
  fetchNewsIds,
  fetchNewsById,
}));

// Create a realistic Hacker News story
function createStory(id) {
  return {
    id,
    type: "story",
    title: `Technology news ${id}`,
    url: `https://example.com/news/${id}`,
    time: 1735689600,
    by: "test_author",
    score: 100,
    descendants: 5,
  };
}

// Generate a sequence of news IDs
function createIds(count) {
  return Array.from({ length: count }, (_, index) => index + 1);
}

// Configure successful API responses
function mockSuccessfulFeed(count) {
  fetchNewsIds.mockResolvedValue(createIds(count));

  fetchNewsById.mockImplementation(async (id) => createStory(id));
}

// Create a manually controlled asynchronous response
function createDeferred() {
  let resolve;

  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}

// Select the current interface elements
function getElements() {
  return {
    newsList: document.querySelector("#news-list"),
    status: document.querySelector("#status-message"),
    error: document.querySelector("#error-message"),
    loadMore: document.querySelector("#load-more"),
    retry: document.querySelector("#retry-button"),
  };
}

// Return all displayed news articles
function getArticles() {
  return document.querySelectorAll(".news-item");
}

// Import the application entry point
async function startApp() {
  await import("../src/js/main.js");
}

// Wait for an asynchronous interface update
async function waitForLoadingToFinish() {
  await vi.waitFor(() => {
    expect(getElements().newsList.getAttribute("aria-busy")).toBe("false");
  });
}

// Prepare an independent application for each test
beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();

  const parser = new DOMParser();
  const page = parser.parseFromString(html, "text/html");

  document.body.innerHTML = page.body.innerHTML;
});

// Restore the original environment
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("Application startup", () => {
  it("loads the news automatically when the application starts", async () => {
    mockSuccessfulFeed(15);

    await startApp();

    expect(fetchNewsIds).toHaveBeenCalledTimes(1);
    expect(fetchNewsById).toHaveBeenCalledTimes(10);
    expect(getArticles()).toHaveLength(10);
  });

  it("requests only the first ten IDs on startup", async () => {
    mockSuccessfulFeed(25);

    await startApp();

    const requestedIds = fetchNewsById.mock.calls.map(([id]) => id);

    expect(requestedIds).toEqual(createIds(10));
  });

  it("displays the correct title, link and publication date", async () => {
    mockSuccessfulFeed(1);

    await startApp();

    const article = getArticles()[0];
    const title = article.querySelector(".news-link");
    const date = article.querySelector("time");

    expect(title.textContent).toBe("Technology news 1");
    expect(title.href).toBe("https://example.com/news/1");

    expect(date.textContent.trim()).not.toBe("");
    expect(date.dateTime).toBe("2025-01-01T00:00:00.000Z");
  });

  it("displays the initial number of stories", async () => {
    mockSuccessfulFeed(20);

    await startApp();

    expect(getElements().status.textContent).toBe("Notizie visualizzate: 10.");
  });

  it("shows Load more when additional IDs are available", async () => {
    mockSuccessfulFeed(11);

    await startApp();

    const { loadMore, retry } = getElements();

    expect(loadMore.hidden).toBe(false);
    expect(loadMore.disabled).toBe(false);
    expect(retry.hidden).toBe(true);
  });

  it("handles an empty initial list", async () => {
    mockSuccessfulFeed(0);

    await startApp();

    const { status, loadMore, retry } = getElements();

    expect(fetchNewsById).not.toHaveBeenCalled();
    expect(getArticles()).toHaveLength(0);

    expect(status.textContent).toBe("Nessuna notizia disponibile.");

    expect(loadMore.hidden).toBe(true);
    expect(retry.hidden).toBe(true);
  });
});

describe("Progressive news loading", () => {
  it("loads the next ten stories after clicking Load more", async () => {
    mockSuccessfulFeed(25);

    await startApp();

    getElements().loadMore.click();

    await waitForLoadingToFinish();

    expect(getArticles()).toHaveLength(20);
    expect(fetchNewsById).toHaveBeenCalledTimes(20);
  });

  it("reuses the original list of IDs", async () => {
    mockSuccessfulFeed(25);

    await startApp();

    getElements().loadMore.click();

    await waitForLoadingToFinish();

    expect(fetchNewsIds).toHaveBeenCalledTimes(1);
  });

  it("preserves previously displayed articles", async () => {
    mockSuccessfulFeed(20);

    await startApp();

    const firstArticle = getArticles()[0];

    getElements().loadMore.click();

    await waitForLoadingToFinish();

    expect(getArticles()[0]).toBe(firstArticle);
    expect(getArticles()).toHaveLength(20);
  });

  it("preserves the original order of the stories", async () => {
    mockSuccessfulFeed(20);

    await startApp();

    getElements().loadMore.click();

    await waitForLoadingToFinish();

    const titles = Array.from(
      document.querySelectorAll(".news-link"),
      (link) => link.textContent,
    );

    const expectedTitles = createIds(20).map((id) => `Technology news ${id}`);

    expect(titles).toEqual(expectedTitles);
  });

  it("updates the total number of displayed stories", async () => {
    mockSuccessfulFeed(25);

    await startApp();

    getElements().loadMore.click();

    await waitForLoadingToFinish();

    expect(getElements().status.textContent).toBe("Notizie visualizzate: 20.");
  });

  it("handles an incomplete final batch", async () => {
    mockSuccessfulFeed(13);

    await startApp();

    getElements().loadMore.click();

    await waitForLoadingToFinish();

    expect(getArticles()).toHaveLength(13);
    expect(fetchNewsById).toHaveBeenCalledTimes(13);
  });

  it("hides Load more when all stories have been loaded", async () => {
    mockSuccessfulFeed(10);

    await startApp();

    const { loadMore, retry, status } = getElements();

    expect(loadMore.hidden).toBe(true);
    expect(retry.hidden).toBe(true);

    expect(status.textContent).toBe(
      "Notizie visualizzate: 10. Hai raggiunto la fine delle notizie.",
    );
  });
});

describe("Partial failures and unavailable stories", () => {
  it("displays successful stories after partial request failures", async () => {
    mockSuccessfulFeed(15);

    fetchNewsById.mockImplementation(async (id) => {
      if (id === 2 || id === 5) {
        throw new Error("Network error");
      }

      return createStory(id);
    });

    await startApp();

    expect(getArticles()).toHaveLength(8);

    expect(getElements().status.textContent).toBe(
      "Notizie visualizzate: 8. Notizie non recuperate: 2.",
    );

    expect(getElements().error.textContent).toBe("");
  });

  it("reports unavailable stories", async () => {
    mockSuccessfulFeed(15);

    fetchNewsById.mockImplementation(async (id) => {
      if (id === 3) {
        return { ...createStory(id), deleted: true };
      }

      return createStory(id);
    });

    await startApp();

    expect(getArticles()).toHaveLength(9);

    expect(getElements().status.textContent).toBe(
      "Notizie visualizzate: 9. Notizie non disponibili: 1.",
    );
  });

  it("reports failed and skipped stories together", async () => {
    mockSuccessfulFeed(15);

    fetchNewsById.mockImplementation(async (id) => {
      if (id === 1 || id === 2) {
        throw new Error("Network error");
      }

      if (id === 3) {
        return { ...createStory(id), deleted: true };
      }

      return createStory(id);
    });

    await startApp();

    expect(getArticles()).toHaveLength(7);

    expect(getElements().status.textContent).toBe(
      "Notizie visualizzate: 7. Notizie non recuperate: 2. Notizie non disponibili: 1.",
    );
  });

  it("handles a batch containing only unavailable stories", async () => {
    mockSuccessfulFeed(3);

    fetchNewsById.mockImplementation(async (id) => ({
      ...createStory(id),
      deleted: true,
    }));

    await startApp();

    expect(getArticles()).toHaveLength(0);

    expect(getElements().status.textContent).toBe(
      "Notizie non disponibili: 3. Nessuna notizia disponibile.",
    );
  });

  it("counts only successfully displayed stories across batches", async () => {
    mockSuccessfulFeed(12);

    fetchNewsById.mockImplementation(async (id) => {
      if (id === 4) {
        throw new Error("Network error");
      }

      return createStory(id);
    });

    await startApp();

    getElements().loadMore.click();

    await waitForLoadingToFinish();

    expect(getArticles()).toHaveLength(11);

    expect(getElements().status.textContent).toBe(
      "Notizie visualizzate: 11. Hai raggiunto la fine delle notizie.",
    );
  });
});

describe("Error handling and retry", () => {
  it("displays an error when the initial request fails", async () => {
    const error = new Error("Network unavailable");

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    fetchNewsIds.mockRejectedValue(error);

    await startApp();

    const { error: errorMessage, status } = getElements();

    expect(errorMessage.textContent).toBe(
      "Impossibile caricare le notizie. Controlla la connessione e riprova.",
    );

    expect(status.textContent).toBe("");

    expect(consoleSpy).toHaveBeenCalledWith("Failed to load news:", error);
  });

  it("shows the retry button after a loading error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    fetchNewsIds.mockRejectedValue(new Error("Network error"));

    await startApp();

    const { loadMore, retry } = getElements();

    expect(loadMore.hidden).toBe(true);
    expect(retry.hidden).toBe(false);
    expect(retry.disabled).toBe(false);
  });

  it("recovers after retrying a failed initial request", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    mockSuccessfulFeed(15);

    fetchNewsIds.mockRejectedValueOnce(new Error("Temporary error"));

    await startApp();

    getElements().retry.click();

    await waitForLoadingToFinish();

    const { error, retry, loadMore, status } = getElements();

    expect(fetchNewsIds).toHaveBeenCalledTimes(2);
    expect(getArticles()).toHaveLength(10);
    expect(error.textContent).toBe("");
    expect(retry.hidden).toBe(true);
    expect(loadMore.hidden).toBe(false);

    expect(status.textContent).toBe("Notizie visualizzate: 10.");
  });

  it("preserves existing stories when the next batch fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    mockSuccessfulFeed(20);

    await startApp();

    fetchNewsById.mockRejectedValue(new Error("Network error"));

    getElements().loadMore.click();

    await waitForLoadingToFinish();

    expect(getArticles()).toHaveLength(10);
    expect(getElements().retry.hidden).toBe(false);
    expect(getElements().loadMore.hidden).toBe(true);
  });

  it("retries the same batch after a total failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    mockSuccessfulFeed(20);

    await startApp();

    fetchNewsById.mockRejectedValue(new Error("Temporary error"));

    getElements().loadMore.click();

    await waitForLoadingToFinish();

    fetchNewsById.mockImplementation(async (id) => createStory(id));

    getElements().retry.click();

    await waitForLoadingToFinish();

    const retriedIds = fetchNewsById.mock.calls.slice(-10).map(([id]) => id);

    expect(retriedIds).toEqual(createIds(20).slice(10));
    expect(getArticles()).toHaveLength(20);
    expect(fetchNewsIds).toHaveBeenCalledTimes(1);
    expect(getElements().error.textContent).toBe("");
    expect(getElements().retry.hidden).toBe(true);
  });
});

describe("Loading state and accessibility", () => {
  it("restores the interface after successful loading", async () => {
    mockSuccessfulFeed(15);

    await startApp();

    const { newsList, loadMore, retry } = getElements();

    expect(newsList.getAttribute("aria-busy")).toBe("false");
    expect(loadMore.disabled).toBe(false);
    expect(retry.disabled).toBe(false);
  });

  it("restores the interface after a loading error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    fetchNewsIds.mockRejectedValue(new Error("Network error"));

    await startApp();

    const { newsList, loadMore, retry } = getElements();

    expect(newsList.getAttribute("aria-busy")).toBe("false");
    expect(loadMore.disabled).toBe(false);
    expect(retry.disabled).toBe(false);
  });

  it("disables controls and announces loading while waiting", async () => {
    mockSuccessfulFeed(11);

    await startApp();

    const pendingStory = createDeferred();

    fetchNewsById.mockReturnValueOnce(pendingStory.promise);

    const { newsList, loadMore, retry, status } = getElements();

    loadMore.click();

    try {
      expect(newsList.getAttribute("aria-busy")).toBe("true");
      expect(loadMore.disabled).toBe(true);
      expect(retry.disabled).toBe(true);

      expect(status.textContent).toBe("Caricamento delle notizie...");
    } finally {
      pendingStory.resolve(createStory(11));

      await waitForLoadingToFinish();
    }

    expect(getArticles()).toHaveLength(11);
    expect(loadMore.disabled).toBe(false);
    expect(retry.disabled).toBe(false);
  });

  it("prevents overlapping interface updates", async () => {
    mockSuccessfulFeed(11);

    await startApp();

    const pendingStory = createDeferred();

    fetchNewsById.mockReturnValueOnce(pendingStory.promise);

    const { loadMore, newsList } = getElements();

    loadMore.click();

    // Simulate an additional event while loading
    loadMore.dispatchEvent(new Event("click"));

    try {
      await Promise.resolve();

      expect(fetchNewsById).toHaveBeenCalledTimes(11);
      expect(newsList.getAttribute("aria-busy")).toBe("true");
      expect(loadMore.disabled).toBe(true);
    } finally {
      pendingStory.resolve(createStory(11));

      await waitForLoadingToFinish();
    }

    expect(getArticles()).toHaveLength(11);
  });

  it("restores the loading state after a null result", async () => {
    mockSuccessfulFeed(1);

    await startApp();

    const { loadMore, retry, newsList } = getElements();

    // Simulate an event after all stories are exhausted
    loadMore.dispatchEvent(new Event("click"));

    expect(newsList.getAttribute("aria-busy")).toBe("true");

    await waitForLoadingToFinish();

    expect(getArticles()).toHaveLength(1);
    expect(fetchNewsById).toHaveBeenCalledTimes(1);
    expect(newsList.getAttribute("aria-busy")).toBe("false");
    expect(loadMore.disabled).toBe(false);
    expect(retry.disabled).toBe(false);
    expect(loadMore.hidden).toBe(true);
    expect(retry.hidden).toBe(true);
  });

  it("preserves the accessibility attributes of live messages", async () => {
    mockSuccessfulFeed(5);

    await startApp();

    const { status, error } = getElements();

    expect(status.getAttribute("role")).toBe("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(error.getAttribute("role")).toBe("alert");
  });
});
