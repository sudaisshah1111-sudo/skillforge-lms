
const fs = require('fs');
const path = require('path');

// fontkit (used by pdfkit to draw the certificate) ships an ES-module build that Jest cannot load.
// This points Jest at the CommonJS build of the same package instead.
const moduleNameMapper = {};
const fontkitDir = path.join(__dirname, 'node_modules', 'fontkit');

try {
  const pkg = JSON.parse(fs.readFileSync(path.join(fontkitDir, 'package.json'), 'utf8'));
  const distDir = path.join(fontkitDir, 'dist');
  const cjsInDist = fs.existsSync(distDir)
    ? fs.readdirSync(distDir).filter((f) => f.endsWith('.cjs')).map((f) => `dist/${f}`)
    : [];

  const candidates = [pkg.main, 'dist/main.cjs', ...cjsInDist];
  const cjsFile = candidates.find(
    (f) => f && fs.existsSync(path.join(fontkitDir, f)) && (f.endsWith('.cjs') || pkg.type !== 'module')
  );

  if (cjsFile) moduleNameMapper['^fontkit$'] = path.join(fontkitDir, cjsFile);
  else console.warn('jest.config.js: no CommonJS build of fontkit was found');
} catch (err) {
  console.warn('jest.config.js: could not read fontkit:', err.message);
}

module.exports = {
  testEnvironment: 'node',
  moduleNameMapper,
};