import { describe, it, expect } from "vitest";

import { createNews } from "../src/js/newsFactory.js";

// Create a valid Hacker News item for testing
function createMockNews(overrides = {}) {
  return {
    id: 101,
    type: "story",
    title: "JavaScript Advanced",
    url: "https://example.com/article",
    time: 1700000000,
    by: "testuser",
    score: 42,
    descendants: 5,
    ...overrides,
  };
}

// Test news creation and normalization
describe("News creation and normalization", () => {
  it("should create a valid news object", () => {
    const data = createMockNews();

    const result = createNews(data);

    expect(result).toMatchObject({
      id: 101,
      title: "JavaScript Advanced",
      url: "https://example.com/article",
      timestamp: 1700000000,
      author: "testuser",
      score: 42,
      comments: 5,
      discussionUrl: "https://news.ycombinator.com/item?id=101",
    });

    expect(result.publicationDate).toEqual(expect.any(String));
  });

  it("should remove unnecessary spaces from the title", () => {
    const data = createMockNews({
      title: "   JavaScript Advanced   ",
    });

    const result = createNews(data);

    expect(result.title).toBe("JavaScript Advanced");
  });

  it("should provide default values for missing optional fields", () => {
    const data = createMockNews({
      by: undefined,
      score: undefined,
      descendants: undefined,
    });

    const result = createNews(data);

    expect(result.author).toBeNull();
    expect(result.score).toBe(0);
    expect(result.comments).toBe(0);
  });

  it("should preserve the original input data", () => {
    const data = createMockNews({
      title: "   JavaScript Advanced   ",
    });

    const originalData = { ...data };

    createNews(data);

    expect(data).toEqual(originalData);
  });

  it("should generate the correct discussion URL", () => {
    const data = createMockNews({
      id: 12345,
    });

    const result = createNews(data);

    expect(result.discussionUrl).toBe(
      "https://news.ycombinator.com/item?id=12345",
    );
  });
});

// Test invalid input data
describe("News input validation", () => {
  it("should reject null input", () => {
    expect(createNews(null)).toBeNull();
  });

  it("should reject undefined input", () => {
    expect(createNews(undefined)).toBeNull();
  });

  it("should reject an empty object", () => {
    expect(createNews({})).toBeNull();
  });

  it.each([
    [0, "zero"],
    [-1, "negative"],
    [1.5, "decimal"],
    ["101", "string"],
    [Number.MAX_SAFE_INTEGER + 1, "unsafe"],
  ])("should reject ID %s (%s)", (id) => {
    const data = createMockNews({ id });

    expect(createNews(data)).toBeNull();
  });

  it.each([
    [undefined, "missing"],
    [null, "null"],
    ["", "empty"],
    ["   ", "whitespace-only"],
    [123, "numeric"],
  ])("should reject a %s title (%s)", (title) => {
    const data = createMockNews({ title });

    expect(createNews(data)).toBeNull();
  });
});

// Test unavailable and unsupported items
describe("News availability validation", () => {
  it("should reject deleted news items", () => {
    const data = createMockNews({
      deleted: true,
    });

    expect(createNews(data)).toBeNull();
  });

  it("should reject dead news items", () => {
    const data = createMockNews({
      dead: true,
    });

    expect(createNews(data)).toBeNull();
  });

  it.each(["comment", "poll", "job", "pollopt"])(
    "should reject unsupported item type: %s",
    (type) => {
      const data = createMockNews({ type });

      expect(createNews(data)).toBeNull();
    },
  );
});

// Test timestamp validation
describe("News timestamp validation", () => {
  it.each([
    [undefined, "missing"],
    [null, "null"],
    [0, "zero"],
    [-100, "negative"],
    [1700000000.5, "decimal"],
    ["1700000000", "string"],
    [Number.NaN, "NaN"],
    [Infinity, "infinite"],
    [Number.MAX_SAFE_INTEGER, "invalid date"],
  ])("should reject timestamp %s (%s)", (time) => {
    const data = createMockNews({ time });

    expect(createNews(data)).toBeNull();
  });
});

// Test URL validation and fallback behavior
describe("News URL validation", () => {
  it("should accept a valid HTTPS URL", () => {
    const data = createMockNews({
      url: "https://example.com/news",
    });

    const result = createNews(data);

    expect(result.url).toBe("https://example.com/news");
  });

  it("should accept a valid HTTP URL", () => {
    const data = createMockNews({
      url: "http://example.com/news",
    });

    const result = createNews(data);

    expect(result.url).toBe("http://example.com/news");
  });

  it.each([
    [undefined, "missing URL"],
    [null, "null URL"],
    ["", "empty URL"],
    ["invalid-url", "malformed URL"],
    ["javascript:void(0)", "JavaScript protocol"],
    ["data:text/plain,example", "data protocol"],
    ["ftp://example.com/file", "FTP protocol"],
  ])("should use the discussion URL for %s (%s)", (url) => {
    const data = createMockNews({ url });

    const result = createNews(data);

    expect(result.url).toBe("https://news.ycombinator.com/item?id=101");
  });
});

// Test British English date formatting and time zone conversion
describe("News date formatting", () => {
  it("should format dates using Italian standard time", () => {
    // January 15, 2026 at 12:00 UTC
    const timestamp = Date.UTC(2026, 0, 15, 12, 0, 0) / 1000;

    const data = createMockNews({
      time: timestamp,
    });

    const result = createNews(data);

    expect(result.publicationDate).toContain("15/01/2026");

    expect(result.publicationDate).toContain("13:00");
  });

  it("should format dates using Italian daylight saving time", () => {
    // July 15, 2026 at 12:00 UTC
    const timestamp = Date.UTC(2026, 6, 15, 12, 0, 0) / 1000;

    const data = createMockNews({
      time: timestamp,
    });

    const result = createNews(data);

    expect(result.publicationDate).toContain("15/07/2026");

    expect(result.publicationDate).toContain("14:00");
  });
});
