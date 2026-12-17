const fs = require('fs');
const path = require('path');

const EXCLUDED_DIRECTORIES = new Set(['node_modules', 'build', '.git']);
const EMOJI_PATTERN = /\p{Extended_Pictographic}|\uFE0F|\u200D/u;

function scanDirectory(directory, matches = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!EXCLUDED_DIRECTORIES.has(entry.name)) {
        scanDirectory(path.join(directory, entry.name), matches);
      }
      continue;
    }
    if (!/\.(tsx?|jsx?)$/.test(entry.name)) {
      continue;
    }
    const filePath = path.join(directory, entry.name);
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      if (EMOJI_PATTERN.test(line)) {
        matches.push(`${filePath}:${index + 1}`);
      }
    });
  }
  return matches;
}

describe('Application UI emoji audit', () => {
  test('contains no emoji characters in application source', () => {
    const projectRoot = path.resolve(__dirname, '..');
    const matches = scanDirectory(path.join(projectRoot, 'src'));
    for (const entry of ['App.tsx', 'index.js']) {
      const filePath = path.join(projectRoot, entry);
      if (fs.existsSync(filePath)) {
        fs.readFileSync(filePath, 'utf8').split(/\r?\n/).forEach((line, index) => {
          if (EMOJI_PATTERN.test(line)) {
            matches.push(`${filePath}:${index + 1}`);
          }
        });
      }
    }

    expect(matches).toEqual([]);
  });
});
