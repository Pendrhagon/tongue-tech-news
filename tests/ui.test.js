// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import html from "../index.html?raw";

// Store the UI module and DOM elements
let ui;
let newsList;
let statusMessage;
let errorMessage;
let loadMoreButton;
let retryButton;

// Create a normalized news object for testing
function createMockNews(overrides = {}) {
  return {
    id: 101,
    title: "JavaScript Advanced",
    url: "https://www.example.com/article",
    publicationDate: "15/01/2026, 13:00",
    timestamp: Date.UTC(2026, 0, 15, 12, 0, 0) / 1000,
    author: "testuser",
    score: 42,
    comments: 5,
    discussionUrl: "https://news.ycombinator.com/item?id=101",
    ...overrides,
  };
}

// Recreate the application DOM before each test
beforeEach(async () => {
  vi.resetModules();

  const parser = new DOMParser();

  const page = parser.parseFromString(html, "text/html");

  document.body.innerHTML = page.body.innerHTML;

  newsList = document.querySelector("#news-list");

  statusMessage = document.querySelector("#status-message");

  errorMessage = document.querySelector("#error-message");

  loadMoreButton = document.querySelector("#load-more");

  retryButton = document.querySelector("#retry-button");

  // Import the module after creating the DOM
  ui = await import("../src/js/ui.js");
});

// Clean up the DOM after each test
afterEach(() => {
  document.body.replaceChildren();

  vi.restoreAllMocks();
});

// Test the application HTML structure
describe("Interface structure", () => {
  it("should contain all required interface elements", () => {
    expect(newsList).not.toBeNull();

    expect(statusMessage).not.toBeNull();

    expect(errorMessage).not.toBeNull();

    expect(loadMoreButton).not.toBeNull();

    expect(retryButton).not.toBeNull();
  });

  it("should provide an accessible status message", () => {
    expect(statusMessage.getAttribute("role")).toBe("status");

    expect(statusMessage.getAttribute("aria-live")).toBe("polite");
  });

  it("should provide an accessible error message", () => {
    expect(errorMessage.getAttribute("role")).toBe("alert");
  });
});

// Test news rendering
describe("News rendering", () => {
  it("should render a news article", () => {
    ui.renderNews([createMockNews()]);

    const articles = newsList.querySelectorAll("article.news-item");

    expect(articles).toHaveLength(1);
  });

  it("should display the correct news title", () => {
    ui.renderNews([createMockNews()]);

    const title = newsList.querySelector(".news-title .news-link");

    expect(title.textContent).toBe("JavaScript Advanced");
  });

  it("should render multiple news articles", () => {
    const news = Array.from({ length: 10 }, (_, index) =>
      createMockNews({
        id: index + 1,
        title: `Technology news ${index + 1}`,
      }),
    );

    ui.renderNews(news);

    expect(newsList.querySelectorAll(".news-item")).toHaveLength(10);
  });

  it("should append news without removing previous articles", () => {
    ui.renderNews([
      createMockNews({
        id: 1,
        title: "First article",
      }),
    ]);

    ui.renderNews([
      createMockNews({
        id: 2,
        title: "Second article",
      }),
    ]);

    const titles = newsList.querySelectorAll(".news-link");

    expect(titles).toHaveLength(2);

    expect(titles[0].textContent).toBe("First article");

    expect(titles[1].textContent).toBe("Second article");
  });

  it("should handle an empty news array", () => {
    ui.renderNews([]);

    expect(newsList.children).toHaveLength(0);
  });

  it("should preserve existing articles when rendering an empty array", () => {
    ui.renderNews([createMockNews()]);

    ui.renderNews([]);

    expect(newsList.querySelectorAll(".news-item")).toHaveLength(1);
  });

  it("should render HTML-like titles as plain text", () => {
    const title = "<strong>Technology news</strong>";

    ui.renderNews([createMockNews({ title })]);

    const link = newsList.querySelector(".news-link");

    expect(link.textContent).toBe(title);

    expect(link.querySelector("strong")).toBeNull();

    expect(link.children).toHaveLength(0);
  });
});

// Test news metadata
describe("News metadata", () => {
  it("should remove the www prefix from the source", () => {
    ui.renderNews([createMockNews()]);

    const source = newsList.querySelector(".news-source");

    expect(source.textContent).toBe("example.com");
  });

  it("should preserve meaningful subdomains", () => {
    ui.renderNews([
      createMockNews({
        url: "https://developer.mozilla.org/article",
      }),
    ]);

    const source = newsList.querySelector(".news-source");

    expect(source.textContent).toBe("developer.mozilla.org");
  });

  it("should display the formatted publication date", () => {
    ui.renderNews([createMockNews()]);

    const date = newsList.querySelector(".news-date");

    expect(date.textContent).toBe("15/01/2026, 13:00");
  });

  it("should use a semantic time element with an ISO date", () => {
    ui.renderNews([createMockNews()]);

    const date = newsList.querySelector("time.news-date");

    expect(date).not.toBeNull();

    expect(date.dateTime).toBe("2026-01-15T12:00:00.000Z");
  });

  it("should display the correct metadata separator", () => {
    ui.renderNews([createMockNews()]);

    const metadata = newsList.querySelector(".news-meta");

    expect(metadata.textContent).toBe("example.com · 15/01/2026, 13:00");
  });
});

// Test external links
describe("External news links", () => {
  it("should link to the original article", () => {
    const news = createMockNews();

    ui.renderNews([news]);

    const link = newsList.querySelector(".news-link");

    expect(link.href).toBe(news.url);
  });

  it("should open external links in a new tab", () => {
    ui.renderNews([createMockNews()]);

    const links = newsList.querySelectorAll("a");

    expect(links).toHaveLength(2);

    for (const link of links) {
      expect(link.target).toBe("_blank");
    }
  });

  it("should apply security attributes to external links", () => {
    ui.renderNews([createMockNews()]);

    const links = newsList.querySelectorAll("a");

    expect(links).toHaveLength(2);

    for (const link of links) {
      expect(link.relList.contains("noopener")).toBe(true);

      expect(link.relList.contains("noreferrer")).toBe(true);
    }
  });
});

// Test Hacker News discussion links
describe("Discussion links", () => {
  it("should link to the correct Hacker News discussion", () => {
    const news = createMockNews();

    ui.renderNews([news]);

    const commentsLink = newsList.querySelector(".news-comments");

    expect(commentsLink.href).toBe(news.discussionUrl);
  });

  it.each([
    [0, "0 commenti"],
    [1, "1 commento"],
    [5, "5 commenti"],
    [100, "100 commenti"],
  ])("should format %i comments as %s", (comments, expectedText) => {
    ui.renderNews([createMockNews({ comments })]);

    const commentsLink = newsList.querySelector(".news-comments");

    expect(commentsLink.textContent).toBe(expectedText);
  });

  it("should provide an accessible discussion label", () => {
    ui.renderNews([createMockNews()]);

    const commentsLink = newsList.querySelector(".news-comments");

    expect(commentsLink.getAttribute("aria-label")).toBe(
      "Discussione su Hacker News: JavaScript Advanced. 5 commenti",
    );
  });
});

// Test loading state
describe("Loading state", () => {
  it("should mark the news list as busy", () => {
    ui.setLoading(true);

    expect(newsList.getAttribute("aria-busy")).toBe("true");
  });

  it("should disable both buttons while loading", () => {
    ui.setLoading(true);

    expect(loadMoreButton.disabled).toBe(true);

    expect(retryButton.disabled).toBe(true);
  });

  it("should display a loading message", () => {
    ui.setLoading(true);

    expect(statusMessage.textContent).toBe("Caricamento delle notizie...");
  });

  it("should clear previous errors when loading starts", () => {
    ui.showError("Previous error");

    ui.setLoading(true);

    expect(errorMessage.textContent).toBe("");
  });

  it("should restore the interface after loading", () => {
    ui.setLoading(true);

    ui.setLoading(false);

    expect(newsList.getAttribute("aria-busy")).toBe("false");

    expect(loadMoreButton.disabled).toBe(false);

    expect(retryButton.disabled).toBe(false);

    expect(statusMessage.textContent).toBe("");
  });
});

// Test status and error messages
describe("Status and error messages", () => {
  it("should display a custom status message", () => {
    ui.showStatus("Notizie visualizzate: 10.");

    expect(statusMessage.textContent).toBe("Notizie visualizzate: 10.");
  });

  it("should display a custom error message", () => {
    ui.showError("Errore di connessione.");

    expect(errorMessage.textContent).toBe("Errore di connessione.");
  });

  it("should clear the status when displaying an error", () => {
    ui.showStatus("Loading");

    ui.showError("Network error");

    expect(statusMessage.textContent).toBe("");

    expect(errorMessage.textContent).toBe("Network error");
  });

  it("should display error messages as plain text", () => {
    const message = "<strong>Network error</strong>";

    ui.showError(message);

    expect(errorMessage.textContent).toBe(message);

    expect(errorMessage.children).toHaveLength(0);
  });
});

// Test button visibility
describe("News controls", () => {
  it("should show Load more when news is available", () => {
    ui.updateControls(true);

    expect(loadMoreButton.hidden).toBe(false);

    expect(retryButton.hidden).toBe(true);
  });

  it("should hide both buttons when no news remains", () => {
    ui.updateControls(false);

    expect(loadMoreButton.hidden).toBe(true);

    expect(retryButton.hidden).toBe(true);
  });

  it("should show Retry after a loading error", () => {
    ui.updateControls(false, true);

    expect(loadMoreButton.hidden).toBe(true);

    expect(retryButton.hidden).toBe(false);
  });

  it("should prioritize Retry when both options are enabled", () => {
    ui.updateControls(true, true);

    expect(loadMoreButton.hidden).toBe(true);

    expect(retryButton.hidden).toBe(false);
  });
});

// Test user interactions
describe("User interactions", () => {
  it("should call the handler when Load more is clicked", () => {
    const handler = vi.fn();

    ui.setupEventListeners(handler);

    ui.updateControls(true);

    loadMoreButton.click();

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("should call the handler when Retry is clicked", () => {
    const handler = vi.fn();

    ui.setupEventListeners(handler);

    ui.updateControls(false, true);

    retryButton.click();

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("should prevent clicks while loading", () => {
    const handler = vi.fn();

    ui.setupEventListeners(handler);

    ui.setLoading(true);

    loadMoreButton.click();

    retryButton.click();

    expect(handler).not.toHaveBeenCalled();
  });
});
