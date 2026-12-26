// Select the main interface elements
const newsList = document.querySelector("#news-list");
const statusMessage = document.querySelector("#status-message");
const errorMessage = document.querySelector("#error-message");
const loadMoreButton = document.querySelector("#load-more");
const retryButton = document.querySelector("#retry-button");

// Create a link that opens safely in a new tab
function createExternalLink(url, text, className) {
  const link = document.createElement("a");

  link.href = url;
  link.textContent = text;
  link.className = className;
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  return link;
}

// Create the source and publication date
function createMetadata(news) {
  const metadata = document.createElement("div");
  metadata.className = "news-meta";

  const source = document.createElement("span");
  source.className = "news-source";
  source.textContent = new URL(news.url).hostname.replace(/^www\./, "");

  const date = document.createElement("time");
  date.className = "news-date";
  date.dateTime = new Date(news.timestamp * 1000).toISOString();
  date.textContent = news.publicationDate;

  metadata.append(source, " · ", date);

  return metadata;
}

// Create a news article from normalized data
function createNewsArticle(news) {
  const article = document.createElement("article");
  article.className = "news-item";

  const content = document.createElement("div");
  content.className = "news-content";

  const heading = document.createElement("h3");
  heading.className = "news-title";

  const titleLink = createExternalLink(news.url, news.title, "news-link");

  heading.append(titleLink);
  content.append(createMetadata(news), heading);

  const commentsLink = createExternalLink(
    news.discussionUrl,
    `${news.comments} ${news.comments === 1 ? "commento" : "commenti"}`,
    "news-comments",
  );

  commentsLink.setAttribute(
    "aria-label",
    `Discussione su Hacker News: ${news.title}. ${commentsLink.textContent}`,
  );

  article.append(content, commentsLink);

  return article;
}

// Append a batch of news without removing previous articles
export function renderNews(newsItems) {
  const fragment = document.createDocumentFragment();

  for (const news of newsItems) {
    fragment.append(createNewsArticle(news));
  }

  newsList.append(fragment);
}

// Update loading state and prevent repeated clicks
export function setLoading(isLoading) {
  newsList.setAttribute("aria-busy", String(isLoading));

  loadMoreButton.disabled = isLoading;
  retryButton.disabled = isLoading;

  if (isLoading) {
    statusMessage.textContent = "Caricamento delle notizie...";
    errorMessage.textContent = "";
  } else {
    statusMessage.textContent = "";
  }
}

// Display a status message
export function showStatus(message) {
  statusMessage.textContent = message;
}

// Display an error message
export function showError(message) {
  errorMessage.textContent = message;
  statusMessage.textContent = "";
}

// Update the visibility of the news controls
export function updateControls(hasMore, showRetry = false) {
  loadMoreButton.hidden = !hasMore || showRetry;
  retryButton.hidden = !showRetry;
}

// Register handlers for loading and retrying
export function setupEventListeners(onLoadMore) {
  loadMoreButton.addEventListener("click", onLoadMore);
  retryButton.addEventListener("click", onLoadMore);
}
