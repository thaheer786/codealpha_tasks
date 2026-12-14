const xss = require('xss');

const textCleaner = new xss.FilterXSS({
  whiteList: {},
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style'],
  escapeHtml: (str) => str
});

function sanitizeText(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return textCleaner.process(value).trim();
}

function sanitizeUrl(value) {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

module.exports = {
  sanitizeText,
  sanitizeUrl
};
