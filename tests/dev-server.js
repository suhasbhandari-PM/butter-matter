// node tests/dev-server.js  ->  website: http://localhost:8080   studio: http://localhost:8080/studio
// Runs the real scripts against a pretend sheet in memory. The sheet is pretend, but WhatsApp opens with the real number from site/config.js.
const http = require('http'), fs = require('fs'), path = require('path'), { create } = require('./fake-google');
const site = path.resolve(__dirname, '../site'), port = +process.argv[2] || 8080, w = create();
w.sheets['Delivery areas'].d.push(['560001', 'Test area', 80, 'Yes'], ['560002', 'Far away', 0, 'No']);
w.set('Settings', 'UPI ID', 'Value', 'test@upi');
let down = false;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const shim = `<script>window.google={script:{get run(){let ok=()=>{},no=()=>{};const p=new Proxy({},{get:(_,k)=>k==='withSuccessHandler'?f=>(ok=f,p):k==='withFailureHandler'?f=>(no=f,p):(...a)=>{fetch('/rpc',{method:'POST',body:JSON.stringify([k,a])}).then(r=>r.json()).then(r=>r.error?no({message:r.error}):ok(r.value))}});return p}}}</script>`;
http.createServer((q, s) => {
  const url = q.url.split('?')[0], out = (b, t = 'application/json', c = 200) => { s.writeHead(c, { 'content-type': t, 'cache-control': 'no-store' }); s.end(b); };
  let body = ''; q.on('data', d => { body += d; }).on('end', () => {
    if (url === '/config.js') return out(fs.readFileSync(site + '/config.js', 'utf8') + `;BM_CONFIG.api='/api';BM_CONFIG.whatsapp=BM_CONFIG.whatsapp||'910000000000';`, 'text/javascript');
    if (url === '/api') return down ? out('down', 'text/html', 500) : out(JSON.stringify(q.method === 'POST' ? w.post(body) : w.get()));
    if (url === '/studio') return out(fs.readFileSync(path.join(__dirname, '../apps-script/studio/Index.html'), 'utf8').replace('<head>', '<head><meta name="viewport" content="width=device-width, initial-scale=1">' + shim), 'text/html');
    if (url === '/rpc') { const [k, a] = JSON.parse(body); try { return out(JSON.stringify({ value: w.studio[k](...a) }, (key, v) => v === null ? undefined : v)); /* like google.script.run, which loses empty values */ } catch (e) { return out(JSON.stringify({ error: e.message })); } }
    if (url === '/test/down') { down = !down; return out(String(down)); }
    if (url === '/test/price') { w.set('Menu', 'classic', 'Price', 130); return out('ok'); }
    const f = path.resolve(site, '.' + decodeURIComponent(url === '/' ? '/index.html' : url));
    if (!f.startsWith(site + path.sep)) return out('', 'text/plain', 403);
    fs.readFile(f, (e, b) => e ? out('Not found', 'text/plain', 404) : out(b, types[path.extname(f)] || 'application/octet-stream'));
  });
}).listen(port, '127.0.0.1', () => console.log('Website http://localhost:' + port + '\nStudio  http://localhost:' + port + '/studio'));
