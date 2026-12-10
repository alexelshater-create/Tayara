// node shot.mjs <url> <out.png> [waitJsExpr] [width] [height] [afterJs]
// Headless Edge (SwiftShader WebGL) screenshot through the DevTools protocol, waiting until waitJsExpr is true.
// Prints page errors, console warnings/errors and early window errors.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const [url, outDir, waitExpr = 'true', W = '800', H = '550', stepsFile = ''] = process.argv.slice(2);
const STEPS = JSON.parse((await import('node:fs')).readFileSync(stepsFile, 'utf-8'));
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', port = 9300 + Math.floor(Math.random() * 500);
const prof = mkdtempSync(join(tmpdir(), 'edgeshot-'));
const ed = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', ...(process.env.CPU === '1' ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']), `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(), pageErrs = [];
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const arg = a => a.value !== undefined ? String(a.value) : (a.description || '');
try {
  let ver; for (let k = 0; k < 50 && !ver; k++){ try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(200); } }
  ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') pageErrs.push('EXC: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 400));
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) pageErrs.push(m.params.type.toUpperCase() + ': ' + m.params.args.map(arg).join(' ').slice(0, 300));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') pageErrs.push('LOG: ' + m.params.entry.text.slice(0, 300) + ' ' + (m.params.entry.url || '') + ':' + (m.params.entry.lineNumber || ''));
    if (m.id && pend.has(m.id)){ const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
  };
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile: true }, sessionId);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, sessionId);
  await send('Runtime.enable', {}, sessionId); await send('Log.enable', {}, sessionId); await send('Page.enable', {}, sessionId);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__early=[];addEventListener('error',e=>__early.push(String(e.message)+' @'+e.filename+':'+e.lineno));addEventListener('unhandledrejection',e=>__early.push('REJ '+String(e.reason&&e.reason.stack||e.reason).slice(0,400)));" }, sessionId);
  if (process.env.PRE) await send('Page.addScriptToEvaluateOnNewDocument', { source: process.env.PRE }, sessionId);
  await send('Page.navigate', { url }, sessionId);
  const t0 = Date.now(); let ok = false;
  while (Date.now() - t0 < +(process.env.WAITMS || 60000)){ await sleep(400); try { const r = await send('Runtime.evaluate', { expression: `!!(${waitExpr})`, returnByValue: true }, sessionId); if (r.result.value){ ok = true; break; } } catch {} }
  console.log(ok ? 'ready' : 'TIMEOUT waiting');
  for (const [name, js] of STEPS){
    const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }, sessionId);
    await sleep(+(process.env.SETTLE || 500));
    const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
    writeFileSync(join(outDir, name + '.png'), Buffer.from(data, 'base64'));
    console.log(name, r.exceptionDetails ? 'EXC ' + (r.exceptionDetails.exception?.description || '').slice(0, 200) : (r.result.value !== undefined ? JSON.stringify(r.result.value).slice(0, 3000) : ''));
  }
  if (pageErrs.length) console.log(pageErrs.filter(x => !x.includes('favicon')).slice(0, 14).join(String.fromCharCode(10)));
  const early = await send('Runtime.evaluate', { expression: 'JSON.stringify(window.__early||[])', returnByValue: true }, sessionId);
  if (early.result.value && early.result.value !== '[]') console.log('early:', early.result.value);
} catch (e){ console.error('shot failed:', e.message); }
finally { try { ws && ws.close(); } catch {} ed.kill(); }
process.exit(0);
