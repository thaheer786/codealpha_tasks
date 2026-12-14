const HASHTAG_REGEX = /(?:^|\s)#([a-zA-Z0-9_]{1,50})\b/g;

function extractHashtags(text = '') {
  if (typeof text !== 'string' || !text.trim()) {
    return [];
  }

  const tags = new Set();
  let match;
  while ((match = HASHTAG_REGEX.exec(text)) !== null) {
    tags.add(match[1].toLowerCase());
  }
  HASHTAG_REGEX.lastIndex = 0;
  return Array.from(tags).slice(0, 20);
}

module.exports = {
  extractHashtags
};
