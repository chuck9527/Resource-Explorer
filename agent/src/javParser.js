const CODE_PATTERNS = [
  { 
    name: 'fc2', 
    pattern: /FC2-?PPV-?(\d{4,8})/i, 
    format: (m) => `FC2-PPV-${m[1]}` 
  },
  { 
    name: 'heyzo', 
    pattern: /HEYZO-?(\d{4})/i, 
    format: (m) => `HEYZO-${m[1]}` 
  },
  { 
    name: 'carib', 
    pattern: /(\d{6})_(\d{3})/, 
    format: (m) => `${m[1]}_${m[2]}` 
  },
  { 
    name: 'tokyo', 
    pattern: /[nN](\d{4})/, 
    format: (m) => `N${m[1]}` 
  },
  { 
    name: 'standard', 
    pattern: /([A-Z]{2,6})-?(\d{3,5})/i, 
    format: (m) => `${m[1].toUpperCase()}-${m[2].padStart(3, '0')}` 
  },
];

function parseJAVCode(filename) {
  const nameWithoutExt = filename.replace(/\.[^.]+$/, '');
  
  for (const { pattern, format } of CODE_PATTERNS) {
    const match = nameWithoutExt.match(pattern);
    if (match) {
      const code = format(match);
      const parts = code.split(/[-_]/);
      return {
        code,
        prefix: parts[0] || '',
        number: parts.slice(1).join('-') || '',
      };
    }
  }
  
  return null;
}

module.exports = { parseJAVCode };
