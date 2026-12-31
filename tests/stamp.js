// node tests/stamp.js  ->  run after changing the site's css or js, before pushing.
// Tags each file in index.html with a code made from its contents, so browsers never mix old and new versions.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const site = path.join(__dirname, '../site'), page = path.join(site, 'index.html');
const code = f => crypto.createHash('sha1').update(fs.readFileSync(path.join(site, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
// config.js is left alone, because it is the file the owner edits by hand.
const stamped = html => html.replace(/(href|src)="(styles\.css|(?:splash|fx|map|demo|app)\.js)(\?v=\w+)?"/g, (m, attr, f) => `${attr}="${f}?v=${code(f)}"`);
module.exports = { current: () => { const h = fs.readFileSync(page, 'utf8'); return stamped(h) === h; } };
if (require.main === module) { fs.writeFileSync(page, stamped(fs.readFileSync(page, 'utf8'))); console.log('index.html is up to date'); }
