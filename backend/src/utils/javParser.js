const JAV_PATTERNS = [
  /([A-Z]{2,6})-?(\d{3,5})/i,
  /(FC2)-?(\d{6,7})/i,
  /(HEYZO)-?(\d{4})/i,
  /(1pondo|carib|caribbeancom)-?(\d{6,8})/i,
];

function parseJAVCode(filename) {
  for (const pattern of JAV_PATTERNS) {
    const match = filename.match(pattern);
    if (match) {
      const prefix = match[1].toUpperCase();
      const number = match[2];
      return `${prefix}-${number}`;
    }
  }
  return null;
}

module.exports = { parseJAVCode };
