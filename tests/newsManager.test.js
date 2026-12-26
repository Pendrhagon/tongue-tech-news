import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { createNewsManager } from "../src/js/newsManager.js";

import { fetchNewsIds, fetchNewsById } from "../src/js/api.js";

// Mock the API service to avoid real network requests
vi.mock("../src/js/api.js", () => ({
  fetchNewsIds: vi.fn(),
  fetchNewsById: vi.fn(),
}));

// Generate a predictable list of news IDs
function generateNewsIds(count) {
  return Array.from({ length: count }, (_, index) => index + 1);
}

// Create a valid Hacker News item
function createMockNews(id) {
  return {
    id,
    type: "story",
    title: `Technology news ${id}`,
    url: `https://example.com/news/${id}`,
    time: 1700000000 + id,
    by: "testuser",
    score: 10,
    descendants: 2,
  };
}

// Extract IDs from normalized news objects
function extractNewsIds(news) {
  return news.map((item) => item.id);
}

// Configure default API responses before each test
beforeEach(() => {
  vi.resetAllMocks();

  fetchNewsIds.mockResolvedValue(generateNewsIds(25));

  fetchNewsById.mockImplementation(async (id) => {
    return createMockNews(id);
  });
});

// Restore mocks after each test
afterEach(() => {
  vi.restoreAllMocks();
});

// Test progressive news loading
describe("Progressive news loading", () => {
  it("should initially allow news loading", () => {
    const manager = createNewsManager();

    expect(manager.hasMoreNews()).toBe(true);

    expect(fetchNewsIds).not.toHaveBeenCalled();
    expect(fetchNewsById).not.toHaveBeenCalled();
  });

  it("should load only the first 10 news items", async () => {
    const manager = createNewsManager();

    const result = await manager.loadMoreNews();

    expect(result.news).toHaveLength(10);

    expect(extractNewsIds(result.news)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);

    expect(fetchNewsIds).toHaveBeenCalledTimes(1);

    expect(fetchNewsById).toHaveBeenCalledTimes(10);

    expect(result.failedCount).toBe(0);
    expect(result.skippedCount).toBe(0);
    expect(result.hasMore).toBe(true);
  });

  it("should load the next 10 news items without duplicates", async () => {
    const manager = createNewsManager();

    const firstBatch = await manager.loadMoreNews();
    const secondBatch = await manager.loadMoreNews();

    expect(secondBatch.news).toHaveLength(10);

    expect(extractNewsIds(secondBatch.news)).toEqual([
      11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
    ]);

    const allIds = [
      ...extractNewsIds(firstBatch.news),
      ...extractNewsIds(secondBatch.news),
    ];

    expect(new Set(allIds).size).toBe(20);

    expect(fetchNewsById).toHaveBeenCalledTimes(20);
  });

  it("should preserve the original order of news IDs", async () => {
    const originalIds = [42, 7, 98, 15, 63, 2, 85, 31, 56, 10];

    fetchNewsIds.mockResolvedValue(originalIds);

    const manager = createNewsManager();

    const result = await manager.loadMoreNews();

    expect(extractNewsIds(result.news)).toEqual(originalIds);
  });

  it("should retrieve the news ID list only once", async () => {
    const manager = createNewsManager();

    await manager.loadMoreNews();
    await manager.loadMoreNews();
    await manager.loadMoreNews();

    expect(fetchNewsIds).toHaveBeenCalledTimes(1);

    expect(fetchNewsById).toHaveBeenCalledTimes(25);
  });
});

// Test the end of the available news list
describe("News list boundaries", () => {
  it("should load the remaining items in the final batch", async () => {
    const manager = createNewsManager();

    await manager.loadMoreNews();
    await manager.loadMoreNews();

    const result = await manager.loadMoreNews();

    expect(result.news).toHaveLength(5);

    expect(extractNewsIds(result.news)).toEqual([21, 22, 23, 24, 25]);

    expect(result.hasMore).toBe(false);

    expect(manager.hasMoreNews()).toBe(false);
  });

  it("should prevent requests after all news has been loaded", async () => {
    fetchNewsIds.mockResolvedValue(generateNewsIds(10));

    const manager = createNewsManager();

    await manager.loadMoreNews();

    const result = await manager.loadMoreNews();

    expect(result).toBeNull();

    expect(fetchNewsIds).toHaveBeenCalledTimes(1);

    expect(fetchNewsById).toHaveBeenCalledTimes(10);

    expect(manager.hasMoreNews()).toBe(false);
  });

  it("should handle an empty news ID list", async () => {
    fetchNewsIds.mockResolvedValue([]);

    const manager = createNewsManager();

    const result = await manager.loadMoreNews();

    expect(result.news).toEqual([]);

    expect(result.hasMore).toBe(false);
    expect(result.failedCount).toBe(0);
    expect(result.skippedCount).toBe(0);

    expect(fetchNewsById).not.toHaveBeenCalled();

    expect(manager.hasMoreNews()).toBe(false);
  });
});

// Test concurrent loading protection
describe("Concurrency control", () => {
  it("should block simultaneous loading requests", async () => {
    const manager = createNewsManager();

    const results = await Promise.all([
      manager.loadMoreNews(),
      manager.loadMoreNews(),
      manager.loadMoreNews(),
    ]);

    expect(results[0].news).toHaveLength(10);

    expect(results[1]).toBeNull();
    expect(results[2]).toBeNull();

    expect(fetchNewsIds).toHaveBeenCalledTimes(1);

    expect(fetchNewsById).toHaveBeenCalledTimes(10);

    const nextBatch = await manager.loadMoreNews();

    expect(nextBatch.news).toHaveLength(10);

    expect(nextBatch.news[0].id).toBe(11);
  });
});

// Test partial failures and invalid news items
describe("Partial error handling", () => {
  it("should retain valid news when some requests fail", async () => {
    fetchNewsById.mockImplementation(async (id) => {
      if (id === 3 || id === 7) {
        throw new Error("Network error");
      }

      return createMockNews(id);
    });

    const manager = createNewsManager();

    const result = await manager.loadMoreNews();

    expect(result.news).toHaveLength(8);

    expect(result.failedCount).toBe(2);

    expect(result.skippedCount).toBe(0);

    expect(extractNewsIds(result.news)).toEqual([1, 2, 4, 5, 6, 8, 9, 10]);

    expect(result.hasMore).toBe(true);

    const nextBatch = await manager.loadMoreNews();

    expect(nextBatch.news[0].id).toBe(11);
  });

  it("should skip deleted or invalid news items", async () => {
    fetchNewsById.mockImplementation(async (id) => {
      if (id === 4) {
        return {
          ...createMockNews(id),
          deleted: true,
        };
      }

      if (id === 8) {
        return {
          ...createMockNews(id),
          title: "",
        };
      }

      return createMockNews(id);
    });

    const manager = createNewsManager();

    const result = await manager.loadMoreNews();

    expect(result.news).toHaveLength(8);

    expect(result.skippedCount).toBe(2);

    expect(result.failedCount).toBe(0);

    expect(extractNewsIds(result.news)).toEqual([1, 2, 3, 5, 6, 7, 9, 10]);
  });
});

// Test complete failures and retry behavior
describe("Error recovery", () => {
  it("should reject a completely failed news batch", async () => {
    fetchNewsById.mockRejectedValue(new Error("Network unavailable"));

    const manager = createNewsManager();

    await expect(manager.loadMoreNews()).rejects.toThrow(
      "Unable to load the requested news batch.",
    );

    expect(manager.hasMoreNews()).toBe(true);

    expect(fetchNewsById).toHaveBeenCalledTimes(10);
  });

  it("should retry the same batch after a complete failure", async () => {
    fetchNewsById.mockRejectedValue(new Error("Network unavailable"));

    const manager = createNewsManager();

    await expect(manager.loadMoreNews()).rejects.toThrow();

    // Simulate network recovery
    fetchNewsById.mockImplementation(async (id) => {
      return createMockNews(id);
    });

    const result = await manager.loadMoreNews();

    expect(result.news).toHaveLength(10);

    expect(extractNewsIds(result.news)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);

    expect(result.failedCount).toBe(0);

    expect(fetchNewsIds).toHaveBeenCalledTimes(1);

    expect(fetchNewsById).toHaveBeenCalledTimes(20);
  });

  it("should allow retry after failing to retrieve news IDs", async () => {
    fetchNewsIds.mockRejectedValueOnce(
      new Error("Unable to retrieve news IDs"),
    );

    const manager = createNewsManager();

    await expect(manager.loadMoreNews()).rejects.toThrow(
      "Unable to retrieve news IDs",
    );

    expect(fetchNewsById).not.toHaveBeenCalled();

    const result = await manager.loadMoreNews();

    expect(result.news).toHaveLength(10);

    expect(fetchNewsIds).toHaveBeenCalledTimes(2);

    expect(fetchNewsById).toHaveBeenCalledTimes(10);
  });
});

// Test independent manager instances
describe("State encapsulation", () => {
  it("should maintain independent state for each manager", async () => {
    const firstManager = createNewsManager();

    const secondManager = createNewsManager();

    await firstManager.loadMoreNews();

    const firstManagerResult = await firstManager.loadMoreNews();

    const secondManagerResult = await secondManager.loadMoreNews();

    expect(firstManagerResult.news[0].id).toBe(11);

    expect(secondManagerResult.news[0].id).toBe(1);

    expect(fetchNewsIds).toHaveBeenCalledTimes(2);
  });
});

// Test asynchronous response ordering
describe("Asynchronous response ordering", () => {
  it("should preserve ID order when responses arrive out of order", async () => {
    const originalIds = [101, 102, 103];

    fetchNewsIds.mockResolvedValue(originalIds);

    const pendingRequests = new Map();

    // Store each request so it can be resolved manually
    fetchNewsById.mockImplementation((id) => {
      return new Promise((resolve) => {
        pendingRequests.set(id, resolve);
      });
    });

    const manager = createNewsManager();

    const loadingPromise = manager.loadMoreNews();

    // Wait until all three requests have started
    await vi.waitFor(() => {
      expect(pendingRequests.size).toBe(3);
    });

    // Simulate responses arriving in a different order
    pendingRequests.get(103)(createMockNews(103));

    pendingRequests.get(101)(createMockNews(101));

    pendingRequests.get(102)(createMockNews(102));

    const result = await loadingPromise;

    expect(extractNewsIds(result.news)).toEqual([101, 102, 103]);

    expect(result.failedCount).toBe(0);
    expect(result.skippedCount).toBe(0);
    expect(result.hasMore).toBe(false);
  });
});
