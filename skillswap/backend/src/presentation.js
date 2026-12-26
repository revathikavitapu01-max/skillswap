// Backend presentation: styled landing page, startup banner, and a
// consistent error JSON shape. No API behaviour lives here.
const { VERSION } = require('./version');

function landingPage({ port }) {
  const modeNote = 'Open the app to log in. This page only confirms the service is running.';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>SkillSwap</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Public+Sans:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Public Sans', system-ui, sans-serif; background: #f4f3ef; color: #12141b; }
  header { background: #12141b; color: #eef0f7; padding: 26px 40px; display: flex; align-items: center; gap: 14px; }
  .mark { width: 40px; height: 40px; border-radius: 9px; background: #c9f16f; display: flex; align-items: center; justify-content: center; }
  .brand { font-family: 'Bricolage Grotesque', sans-serif; font-size: 23px; font-weight: 800; line-height: 1.05; }
  .tag { font-family: 'Space Mono', monospace; font-size: 10px; letter-spacing: .16em; text-transform: uppercase; color: #8b90a3; margin-top: 3px; }
  main { max-width: 880px; margin: 0 auto; padding: 52px 28px 64px; }
  .eyebrow { font-family: 'Space Mono', monospace; font-size: 11px; font-weight: 700; letter-spacing: .18em; text-transform: uppercase; color: #2348e8; display: flex; align-items: center; gap: 9px; }
  .eyebrow::before { content: ''; width: 24px; height: 2px; background: #c9f16f; box-shadow: inset 0 0 0 1px rgba(18,20,27,.25); }
  h1 { font-family: 'Bricolage Grotesque', sans-serif; font-size: clamp(34px, 5vw, 50px); font-weight: 800; line-height: 1.04; margin: 14px 0 12px; letter-spacing: -.02em; }
  h1 em { font-style: normal; color: #2348e8; }
  .lede { color: #3c4152; font-size: 17px; max-width: 620px; margin: 0 0 30px; }
  .status { display: flex; flex-wrap: wrap; gap: 0; background: #fffefa; border: 1px solid #ddd9cc; border-radius: 8px; overflow: hidden; margin-bottom: 22px; }
  .status div { padding: 15px 20px; border-left: 1px solid #ddd9cc; }
  .status div:first-child { border-left: none; }
  .status b { display: block; font-size: 16px; }
  .status span { display: block; margin-top: 3px; font-family: 'Space Mono', monospace; font-size: 10px; letter-spacing: .13em; text-transform: uppercase; color: #6b7080; }
  .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #1d7a3a; margin-right: 7px; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
  a.card { display: block; background: #fffefa; border: 1px solid #ddd9cc; border-radius: 8px; padding: 19px; color: inherit; text-decoration: none; transition: border-color .15s, box-shadow .15s; }
  a.card:hover { border-color: #c6c1b0; box-shadow: 4px 4px 0 rgba(18,20,27,.08); }
  a.card .k { font-family: 'Space Mono', monospace; font-size: 10.5px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #2348e8; }
  a.card h2 { font-family: 'Bricolage Grotesque', sans-serif; font-size: 20px; margin: 8px 0 6px; }
  a.card p { margin: 0; color: #6b7080; font-size: 14px; }
  .note { margin-top: 22px; padding: 14px 17px; background: #f0f8da; border: 1px solid #cfe3a0; border-left: 4px solid #8fb83a; border-radius: 6px; font-size: 14px; color: #33420f; }
  code { font-family: 'Space Mono', monospace; font-size: 13px; background: rgba(18,20,27,.07); padding: 1px 6px; border-radius: 4px; }
  footer { max-width: 880px; margin: 0 auto; padding: 0 28px 34px; color: #6b7080; font-size: 13px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
  footer .mono { font-family: 'Space Mono', monospace; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; }
</style>
</head>
<body>
<header>
  <div class="mark">
    <svg width="26" height="26" viewBox="0 0 32 32"><path d="M8 12h13l-3.5-3.5M24 20H11l3.5 3.5" stroke="#12141b" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>
  </div>
  <div>
    <div class="brand">SkillSwap</div>
    <div class="tag">Peer skill exchange</div>
  </div>
</header>
<main>
  <div class="eyebrow">Service status</div>
  <h1>The exchange desk is <em>open.</em></h1>
  <p class="lede">SkillSwap connects students who can teach a skill with students who
  want to learn it — mutual matching, exchange requests, sessions and reviews.</p>

  <div class="status">
    <div><b><span class="dot"></span>Running</b><span>Port ${port}</span></div>
    <div><b>Available</b><span>Service</span></div>
    <div><b>Accounts</b><span>Students &amp; admin</span></div>
    <div><b>Exchanges</b><span>Requests &amp; sessions</span></div>
  </div>

  <div class="cards">
    <a class="card" href="http://localhost:5173">
      <div class="k">App</div>
      <h2>Open SkillSwap →</h2>
      <p>Log in, find a mutual match and propose your first swap.</p>
    </a>
    <a class="card" href="/api/health">
      <div class="k">Status</div>
      <h2>Service status →</h2>
      <p>A quick check that everything is up and responding.</p>
    </a>
  </div>

  <div class="note">${modeNote}</div>
</main>
</body>
</html>`;
}

function printBanner({ port, storeMode }) {
  const demo = /json/i.test(storeMode || '');
  const lines = [
    '',
    `  SkillSwap backend  v${VERSION}`,
    '  ----------------------------------------',
    `  API       http://localhost:${port}/api`,
    `  Landing   http://localhost:${port}/`,
    '  Frontend  http://localhost:5173  (npm.cmd run dev)',
    `  Store     ${demo ? 'Local file store (set MONGODB_URI in backend/.env for a hosted database)' : 'Connected database'}`,
    '  Logs      Activity log enabled',
    '',
  ];
  console.log(lines.join('\n'));
}

// Normalise every error response to { error, message, status }.
// `error` stays first-class because the frontend reads data.error.
function errorShape(req, res, next) {
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 400 && body && typeof body === 'object' && body.error && body.status === undefined) {
      body = { error: body.error, message: body.error, status: res.statusCode };
    }
    return originalJson(body);
  };
  next();
}

module.exports = { landingPage, printBanner, errorShape };
