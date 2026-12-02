/* Копирует native/android/* в android/app/src/main/* после `cap add android`. */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'native', 'android');
const DST = path.join(__dirname, '..', 'android', 'app', 'src', 'main');

function walk(dir, base = '') {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = path.join(base, e.name);
    if (e.isDirectory()) out = out.concat(walk(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out;
}

if (!fs.existsSync(SRC)) { console.log('Нет оверлея — пропуск.'); process.exit(0); }
if (!fs.existsSync(path.join(__dirname, '..', 'android'))) {
  console.error('Сначала выполните: npx cap add android');
  process.exit(1);
}
let n = 0;
for (const rel of walk(SRC)) {
  const to = path.join(DST, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(path.join(SRC, rel), to);
  console.log('→ android/app/src/main/' + rel.split(path.sep).join('/'));
  n++;
}
console.log('Оверлей применён: ' + n + ' файл(ов).');
