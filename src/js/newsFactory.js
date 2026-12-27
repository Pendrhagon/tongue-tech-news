// Base URL for Hacker News discussions
const HACKER_NEWS_URL = "https://news.ycombinator.com/item?id=";

// Format publication dates for Italian users
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Rome",
});

// Accept only valid HTTP and HTTPS URLs
function getSafeUrl(url, id) {
  const fallbackUrl = `${HACKER_NEWS_URL}${id}`;

  if (typeof url !== "string" || !url.trim()) {
    return fallbackUrl;
  }

  try {
    const parsedUrl = new URL(url);

    if (["https:", "http:"].includes(parsedUrl.protocol)) {
      return parsedUrl.href;
    }

    return fallbackUrl;
  } catch {
    return fallbackUrl;
  }
}

// Convert a Unix timestamp into a readable publication date
function formatPublicationDate(timestamp) {
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) {
    return null;
  }

  const date = new Date(timestamp * 1000);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return dateFormatter.format(date);
}

// Check whether a news item can be displayed
function isValidNews(data) {
  return (
    Number.isSafeInteger(data?.id) &&
    data.id > 0 &&
    data.type === "story" &&
    !data.deleted &&
    !data.dead &&
    typeof data.title === "string" &&
    data.title.trim().length > 0
  );
}

// Factory function: create a normalized news object
export function createNews(data) {
  if (!isValidNews(data)) {
    return null;
  }

  const publicationDate = formatPublicationDate(data.time);

  if (!publicationDate) {
    return null;
  }

  return {
    id: data.id,
    title: data.title.trim(),
    url: getSafeUrl(data.url, data.id),
    publicationDate,
    timestamp: data.time,
    author: data.by ?? null,
    score: data.score ?? 0,
    comments: data.descendants ?? 0,
    discussionUrl: `${HACKER_NEWS_URL}${data.id}`,
  };
}
