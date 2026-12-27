const fs = require('fs');
const path = require('path');
const spec = require('../docs/openapi');

// Builds docs/API.md (the README-style endpoint table) from the same file Swagger uses
const byTag = {};
for (const [urlPath, methods] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    (byTag[op.tags[0]] = byTag[op.tags[0]] || []).push({ method: method.toUpperCase(), urlPath, op });
  }
}

const lines = [
  '# SkillForge LMS: API Reference',
  '',
  'Generated from `server/src/docs/openapi.js`. Live Swagger UI: `/api/docs`.',
  '',
  'Protected endpoints need the header `Authorization: Bearer <token>`. Errors always look like `{ "success": false, "message": "..." }`.',
  '',
];

for (const tag of spec.tags.map((t) => t.name)) {
  const rows = byTag[tag] || [];
  if (!rows.length) continue;
  lines.push(`## ${tag}`, '', '| Method | Endpoint | Access | Description |', '|---|---|---|---|');
  rows.forEach(({ method, urlPath, op }) => {
    lines.push(`| ${method} | \`${urlPath}\` | ${op['x-access']} | ${op.summary} |`);
  });
  lines.push('');
}

const dir = path.join(__dirname, '..', '..', '..', 'docs');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'API.md');
fs.writeFileSync(file, lines.join('\n'));
console.log(`Created ${file} with ${Object.values(byTag).flat().length} endpoints`);