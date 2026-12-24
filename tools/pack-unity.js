// Copies a Unity WebGL build into the test-room site and writes a portrait loader page for it.
// node tools/pack-unity.js <unityBuildDir> <siteFolder> "<Title>" <accentHex> [note]
const fs = require('fs');
const path = require('path');

const [src, dest, title, accent = '#d9b25a', note = ''] = process.argv.slice(2);
if (!src || !dest || !title) { console.error('usage: pack-unity.js <buildDir> <siteFolder> <title> [accent] [note]'); process.exit(1); }

const site = path.resolve(__dirname, '..');
const out = path.join(site, dest);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(src, 'Build'), path.join(out, 'Build'), { recursive: true });
if (fs.existsSync(path.join(src, 'StreamingAssets'))) fs.cpSync(path.join(src, 'StreamingAssets'), path.join(out, 'StreamingAssets'), { recursive: true });

const files = fs.readdirSync(path.join(out, 'Build'));
// Prefer the compressed file: a stale uncompressed build can sit next to it.
const pick = (re) => { const m = files.filter((x) => re.test(x)).sort((a, b) => b.length - a.length); if (!m.length) throw new Error('missing ' + re); return 'Build/' + m[0]; };
const cfg = {
  loader: pick(/\.loader\.js$/),
  data: pick(/\.data(\.unityweb|\.gz|\.br)?$/),
  framework: pick(/\.framework\.js(\.unityweb|\.gz|\.br)?$/),
  code: pick(/\.wasm(\.unityweb|\.gz|\.br)?$/),
};
// Drop files the loader will never request.
for (const x of files) if (!Object.values(cfg).includes('Build/' + x)) fs.rmSync(path.join(out, 'Build', x));
const mb = Math.round(Object.values(cfg).reduce((s, f) => s + fs.statSync(path.join(out, f)).size, 0) / 1048576);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<meta name="robots" content="noindex">
<title>${esc(title)} · Rue Games Test Odası</title>
<link rel="icon" href="/img/favicon.png">
<style>
  html, body { margin: 0; height: 100%; background: #0e1220; color: #f3ead8; font-family: "Segoe UI", system-ui, sans-serif; overflow: hidden; touch-action: none; }
  #frame { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); background: #000; box-shadow: 0 0 0 1px #2a3148, 0 20px 60px rgba(0,0,0,.6); }
  #unity-canvas { width: 100%; height: 100%; display: block; outline: none; }
  #loader { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; background: #0e1220; transition: opacity .4s; padding: 24px; text-align: center; }
  #loader h1 { margin: 0; font-size: clamp(26px, 6vw, 44px); font-weight: 800; letter-spacing: .02em; }
  #bar { width: min(380px, 76vw); height: 8px; border-radius: 4px; background: #1d2540; overflow: hidden; }
  #fill { width: 0; height: 100%; background: ${accent}; transition: width .2s; }
  #pct { font-variant-numeric: tabular-nums; opacity: .8; font-size: 14px; }
  #loader p { margin: 0; opacity: .6; font-size: 14px; max-width: 460px; line-height: 1.5; }
  #err { color: #ff7b7b; display: none; opacity: 1 !important; }
  #back { position: fixed; left: 12px; top: 12px; z-index: 5; color: #f3ead8; text-decoration: none; font-size: 14px; opacity: .75; }
</style>
</head>
<body>
<div id="frame"><canvas id="unity-canvas" tabindex="-1"></canvas></div>
<div id="loader">
  <h1>${esc(title)}</h1>
  <div id="bar"><div id="fill"></div></div>
  <div id="pct">Yükleniyor… 0%</div>
  <p>İlk açılış yaklaşık ${mb} MB indirir; sonraki açılışlar hızlıdır.${note ? '<br>' + note : ''}</p>
  <p id="err"></p>
</div>
<a id="back" href="../">← Oyunlar</a>
<script>
  var frame = document.getElementById("frame"), canvas = document.getElementById("unity-canvas");
  var mobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  function fit() {
    var w = innerWidth, h = innerHeight;
    if (!(mobile && h > w)) { var r = 9 / 16; if (w / h > r) w = Math.round(h * r); else h = Math.round(w / r); }
    frame.style.width = w + "px"; frame.style.height = h + "px";
  }
  addEventListener("resize", fit); fit();
  var fill = document.getElementById("fill"), pct = document.getElementById("pct"), loader = document.getElementById("loader");
  var config = {
    dataUrl: "${cfg.data}", frameworkUrl: "${cfg.framework}", codeUrl: "${cfg.code}",
    streamingAssetsUrl: "StreamingAssets", companyName: "Rue Games", productName: ${JSON.stringify(title)}, productVersion: "test",
    devicePixelRatio: Math.min(window.devicePixelRatio || 1, mobile ? 2 : 1.5),
  };
  var s = document.createElement("script");
  s.src = "${cfg.loader}";
  s.onload = function () {
    createUnityInstance(canvas, config, function (p) {
      fill.style.width = (p * 100) + "%";
      pct.textContent = "Yükleniyor… " + Math.round(p * 100) + "%";
    }).then(function () {
      loader.style.opacity = 0;
      setTimeout(function () { loader.style.display = "none"; document.getElementById("back").style.display = "none"; }, 450);
      canvas.focus();
    }).catch(function (m) {
      var e = document.getElementById("err"); e.style.display = "block"; e.textContent = "Oyun açılamadı: " + m;
    });
  };
  document.body.appendChild(s);
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log(`${dest}: ${mb} MB`, cfg);
