import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { fetchNewsIds, fetchNewsById } from "../src/js/api.js";

// Base URL of the Hacker News API
const BASE_URL = "https://hacker-news.firebaseio.com/v0";

// Create a simulated successful HTTP response
function createMockResponse(data) {
  return {
    ok: true,
    status: 200,
    json: vi.fn().mockResolvedValue(data),
  };
}

// Replace the real fetch function before each test
beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

// Restore the original environment after each test
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// Test the retrieval of news IDs
describe("fetchNewsIds", () => {
  it("should retrieve the list of news IDs", async () => {
    const mockIds = [101, 102, 103, 104, 105];

    fetch.mockResolvedValue(createMockResponse(mockIds));

    const result = await fetchNewsIds();

    expect(result).toEqual(mockIds);

    expect(fetch).toHaveBeenCalledTimes(1);

    expect(fetch).toHaveBeenCalledWith(
      `${BASE_URL}/newstories.json`,
      expect.objectContaining({
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it("should return an empty array when no IDs are available", async () => {
    fetch.mockResolvedValue(createMockResponse([]));

    const result = await fetchNewsIds();

    expect(result).toEqual([]);
  });

  it("should reject an invalid news ID list", async () => {
    const invalidData = {
      message: "Invalid response",
    };

    fetch.mockResolvedValue(createMockResponse(invalidData));

    await expect(fetchNewsIds()).rejects.toThrow(TypeError);
  });
});

// Test the retrieval of individual news items
describe("fetchNewsById", () => {
  it("should retrieve a news item using its ID", async () => {
    const mockNews = {
      id: 101,
      type: "story",
      title: "JavaScript Advanced",
      url: "https://example.com/article",
      time: 1700000000,
      by: "testuser",
      score: 42,
      descendants: 5,
    };

    fetch.mockResolvedValue(createMockResponse(mockNews));

    const result = await fetchNewsById(101);

    expect(result).toEqual(mockNews);

    expect(fetch).toHaveBeenCalledTimes(1);

    expect(fetch).toHaveBeenCalledWith(
      `${BASE_URL}/item/101.json`,
      expect.objectContaining({
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it("should reject a string ID", async () => {
    await expect(fetchNewsById("101")).rejects.toThrow(TypeError);

    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [-1, "negative"],
    [0, "zero"],
    [1.5, "decimal"],
    [Number.MAX_SAFE_INTEGER + 1, "unsafe"],
  ])("should reject ID %s (%s)", async (id) => {
    await expect(fetchNewsById(id)).rejects.toThrow(RangeError);

    expect(fetch).not.toHaveBeenCalled();
  });

  it("should reject an unavailable news item", async () => {
    fetch.mockResolvedValue(createMockResponse(null));

    await expect(fetchNewsById(101)).rejects.toThrow(
      "News item 101 is unavailable.",
    );
  });

  it("should reject a news item with a mismatched ID", async () => {
    const mismatchedNews = {
      id: 999,
      title: "Unexpected news item",
    };

    fetch.mockResolvedValue(createMockResponse(mismatchedNews));

    await expect(fetchNewsById(101)).rejects.toThrow(
      "News item 101 is unavailable.",
    );
  });
});

// Test HTTP errors and network failures
describe("API error handling", () => {
  it.each([404, 500])("should handle HTTP error %i", async (status) => {
    fetch.mockResolvedValue({
      ok: false,
      status,
      json: vi.fn(),
    });

    await expect(fetchNewsIds()).rejects.toThrow(`HTTP error: ${status}`);
  });

  it("should propagate network errors", async () => {
    fetch.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(fetchNewsIds()).rejects.toThrow("Failed to fetch");
  });

  it("should abort the request after 10 seconds", async () => {
    vi.useFakeTimers();

    let requestSignal;

    // Simulate a request that never receives a response
    fetch.mockImplementation((_url, { signal }) => {
      requestSignal = signal;

      return new Promise((_resolve, reject) => {
        signal.addEventListener(
          "abort",
          () => {
            reject(new DOMException("The request was aborted", "AbortError"));
          },
          { once: true },
        );
      });
    });

    const request = fetchNewsIds();

    const assertion = expect(request).rejects.toThrow("Request timed out.");

    // Verify that the request remains active before the timeout
    await vi.advanceTimersByTimeAsync(9999);

    expect(requestSignal.aborted).toBe(false);

    // Reach the configured timeout
    await vi.advanceTimersByTimeAsync(1);

    await assertion;

    expect(requestSignal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("should propagate invalid JSON errors", async () => {
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockRejectedValue(new SyntaxError("Invalid JSON")),
    });

    await expect(fetchNewsIds()).rejects.toThrow(SyntaxError);
  });
});
