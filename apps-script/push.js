// node apps-script/push.js  ->  sends both scripts to Google with clasp (sign in once: npx @google/clasp@3.4.1 login)
// The project and Sheet IDs are in apps-script/private.json, which git ignores:
//   { "sheet": "...", "public": "...", "studio": "..." }
// Each push replaces everything in the project, so edit the scripts here, not in Google's editor.
const fs = require('fs'), os = require('os'), path = require('path'), { exec } = require('child_process');
const ids = JSON.parse(fs.readFileSync(path.join(__dirname, 'private.json'), 'utf8'));
const access = { public: 'ANYONE_ANONYMOUS', studio: 'MYSELF' }; // never swap these

function push(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-' + name + '-'));
  for (const f of fs.readdirSync(path.join(__dirname, name))) {
    let text = fs.readFileSync(path.join(__dirname, name, f), 'utf8');
    if (f === 'Code.gs') {
      const filled = text.replace(/^var SHEET_ID = '[^']*';/m, () => `var SHEET_ID = '${ids.sheet}';`);
      if (!filled.includes(ids.sheet)) throw new Error(name + ': no SHEET_ID line to fill in');
      text = filled;
    }
    fs.writeFileSync(path.join(dir, f), text);
  }
  fs.writeFileSync(path.join(dir, 'appsscript.json'), JSON.stringify({
    timeZone: 'Asia/Kolkata', exceptionLogging: 'STACKDRIVER', runtimeVersion: 'V8',
    webapp: { executeAs: 'USER_DEPLOYING', access: access[name] }
  }, null, 2));
  fs.writeFileSync(path.join(dir, '.clasp.json'), JSON.stringify({ scriptId: ids[name], rootDir: '.' }));
  return new Promise(done => exec('npx -y @google/clasp@3.4.1 push -f', { cwd: dir, timeout: 50000 }, (err, out, bad) => {
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(`${name}: ${err ? 'FAILED' : 'pushed'}\n${(out + (err ? bad : '')).trim()}`);
    if (err) process.exitCode = 1;
  }));
}
Promise.all(['public', 'studio'].map(push));
