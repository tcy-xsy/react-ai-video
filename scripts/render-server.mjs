/**
 * 视频渲染服务器
 * bundle → getCompositions → renderMedia
 *
 * 启动：npm run dev:render
 * 端口：3001
 *
 * 首次启动会自动预热打包（webpack 缓存存入 node_modules/.cache/remotion-bundle）
 * 第二次及以后启动缓存命中，打包近乎瞬时。
 */

import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { execSync } from 'node:child_process';

// 自动查找本地 Chrome 浏览器，避免从网络下载
function findChrome() {
  const candidates = [
    // macOS
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    // Linux
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  // 尝试 which
  try {
    return execSync('which google-chrome || which chromium', { encoding: 'utf8' }).trim();
  } catch {}
  return null;
}

const CHROME_PATH = findChrome();
if (CHROME_PATH) {
  console.log(`[Browser] 使用本地浏览器: ${CHROME_PATH}`);
} else {
  console.warn('[Browser] 未找到本地 Chrome，将尝试自动下载（可能超时）');
}
import { randomBytes } from 'node:crypto';
import { bundle } from '@remotion/bundler';
import { renderMedia, getCompositions } from '@remotion/renderer';

const PORT = 3001;
const ENTRY = path.join(process.cwd(), 'src', 'remotion', 'Root.tsx');
// 持久化缓存目录：放在 node_modules/.cache，不会被 OS 清理
const BUNDLE_DIR = path.join(process.cwd(), 'node_modules', '.cache', 'remotion-bundle');

let cachedBundleUrl = null;
let bundlePromise = null;

function doBuild(onProgress) {
  return bundle({
    entryPoint: ENTRY,
    outDir: BUNDLE_DIR,
    enableCaching: false,  // 禁用磁盘缓存：避免缓存不完整导致 index.html 缺失
    webpackOverride: (config) => ({
      ...config,
      devtool: false,  // 不生成 source map
      cache: false,    // 关闭 webpack 内部 filesystem cache
    }),
    onProgress: (pct) => {
      process.stdout.write(`\r[Bundle] 编译中 ${pct}%  `);
      onProgress?.({ status: 'bundling', detail: `编译 ${pct}%` });
    },
  }).then((url) => {
    process.stdout.write('\n');
    // 清理 source map 引用：
    // 1. 删除 .map 文件
    // 2. 从 JS/MJS 文件中移除 sourceMappingURL 注释
    //    （注释存在时 Chrome 会请求 .map，Remotion 内部服务器读取失败抛 ENOENT）
    try {
      for (const f of fs.readdirSync(BUNDLE_DIR)) {
        const full = path.join(BUNDLE_DIR, f);
        if (f.endsWith('.map')) {
          fs.unlinkSync(full);
        } else if (f.endsWith('.js') || f.endsWith('.mjs')) {
          const src = fs.readFileSync(full, 'utf8');
          const cleaned = src.replace(/\/\/# sourceMappingURL=\S+/g, '');
          if (cleaned !== src) fs.writeFileSync(full, cleaned);
        }
      }
    } catch {}
    console.log('[Bundle] 完成，路径已缓存');
    cachedBundleUrl = url;
    return url;
  });
}

async function getBundle(onProgress) {
  // 校验内存缓存：index.html 必须存在才算有效
  if (cachedBundleUrl) {
    const indexFile = path.join(cachedBundleUrl, 'index.html');
    if (fs.existsSync(indexFile)) {
      onProgress?.({ status: 'bundling', detail: '缓存命中' });
      return cachedBundleUrl;
    }
    // index.html 不存在，缓存失效，重新编译
    console.warn('[Bundle] index.html 缺失，重新编译...');
    cachedBundleUrl = null;
    bundlePromise = null;
  }
  if (!bundlePromise) {
    bundlePromise = doBuild(onProgress).catch((err) => {
      // 失败后重置，允许下次请求重试
      bundlePromise = null;
      throw err;
    });
  }
  return bundlePromise;
}

// ── jobs ──────────────────────────────────────────────────────────────────────
const jobs = new Map();

function broadcast(job, data) {
  const msg = `data: ${JSON.stringify(data)}\n\n`;
  job.clients = job.clients.filter((c) => {
    try { c.write(msg); return true; } catch { return false; }
  });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString())); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

// ── HTTP server ───────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const p = url.pathname;

  // ── POST /api/render/start ─────────────────────────────────────────────────
  if (req.method === 'POST' && p === '/api/render/start') {
    let body;
    try { body = await parseBody(req); }
    catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: '请求体格式错误' }));
      return;
    }

    const { compositionId, inputProps, audioBase64, audioMimeType, imagesBase64 } = body;
    const jobId = randomBytes(8).toString('hex');
    const outPath = path.join(os.tmpdir(), `remotion-out-${jobId}.mp4`);
    const job = { status: 'queued', progress: 0, outPath, audioPath: null, imagePaths: [], clients: [], error: null };
    jobs.set(jobId, job);

    if (audioBase64) {
      const ext = audioMimeType?.includes('wav') ? '.wav' : '.mp3';
      const audioPath = path.join(os.tmpdir(), `remotion-audio-${jobId}${ext}`);
      fs.writeFileSync(audioPath, Buffer.from(audioBase64, 'base64'));
      job.audioPath = audioPath;
    }

    // 保存图片临时文件
    if (Array.isArray(imagesBase64) && imagesBase64.length > 0) {
      imagesBase64.forEach(({ base64, mimeType }, i) => {
        const ext = mimeType?.includes('png') ? '.png' : mimeType?.includes('webp') ? '.webp' : '.jpg';
        const imgPath = path.join(os.tmpdir(), `remotion-img-${jobId}-${i}${ext}`);
        fs.writeFileSync(imgPath, Buffer.from(base64, 'base64'));
        job.imagePaths.push(imgPath);
      });
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ jobId }));

    // 后台渲染
    (async () => {
      try {
        // ── 阶段 1：bundle（带缓存，第二次近乎瞬时）──────────────────────
        job.status = 'bundling';
        broadcast(job, { status: 'bundling', detail: '启动中...' });
        console.log(`\n[${jobId}] 开始 bundle...`);

        const bundleUrl = await getBundle((data) => {
          broadcast(job, data);
        });

        // ── 阶段 2：准备 props 并获取 composition ────
        const audioUrl = job.audioPath
          ? `http://localhost:${PORT}/api/render/audio/${jobId}`
          : undefined;

        // 图片 URL：将本地临时文件映射为 HTTP 可访问的 URL
        const imageUrls = job.imagePaths.map((_, i) =>
          `http://localhost:${PORT}/api/render/image/${jobId}/${i}`
        );

        const finalProps = {
          ...inputProps,
          audioUrl,
          ...(imageUrls.length > 0 ? { images: imageUrls } : {}),
        };

        // 通过 getCompositions 获取正确的 composition（含 calculateMetadata）
        const browserOpts = CHROME_PATH ? { browserExecutable: CHROME_PATH } : {};
        const comps = await getCompositions(bundleUrl, { inputProps: finalProps, ...browserOpts, timeoutInMilliseconds: 60000 });
        const composition = comps.find((c) => c.id === compositionId);
        if (!composition) {
          throw new Error(`Composition "${compositionId}" not found. Available: ${comps.map(c => c.id).join(', ')}`);
        }
        console.log(`[${jobId}] 开始渲染 ${composition.durationInFrames} 帧`);

        job.status = 'rendering';
        broadcast(job, { status: 'rendering', progress: 0 });

        await renderMedia({
          serveUrl: bundleUrl,
          composition,
          codec: 'h264',
          outputLocation: outPath,
          inputProps: finalProps,
          concurrency: 1,
          timeoutInMilliseconds: 60000,
          logLevel: 'verbose',
          ...(CHROME_PATH ? { browserExecutable: CHROME_PATH } : {}),
          onProgress: ({ renderedFrames, encodedFrames, progress }) => {
            const pct = Math.round(progress * 100);
            if (pct !== job.progress) {
              job.progress = pct;
              broadcast(job, { status: 'rendering', progress: pct });
              process.stdout.write(`\r[${jobId}] 渲染 ${renderedFrames}帧 / 编码 ${encodedFrames}帧 — ${pct}%  `);
            }
          },
        });

        process.stdout.write('\n');
        job.status = 'done';
        broadcast(job, { status: 'done' });
        job.clients.forEach((c) => { try { c.end(); } catch {} });
        job.clients = [];
        console.log(`[${jobId}] 完成 → ${outPath}`);
      } catch (err) {
        process.stdout.write('\n');
        console.error(`[${jobId}] 失败:`, err.message);
        job.status = 'error';
        job.error = err.message;
        broadcast(job, { status: 'error', error: err.message });
        job.clients.forEach((c) => { try { c.end(); } catch {} });
        job.clients = [];
        if (job.audioPath) fs.unlink(job.audioPath, () => {});
        job.imagePaths.forEach((p) => fs.unlink(p, () => {}));
      }
    })();
    return;
  }

  // ── GET /api/render/image/:jobId/:index ───────────────────────────────────
  if (req.method === 'GET' && p.startsWith('/api/render/image/')) {
    const parts = p.slice('/api/render/image/'.length).split('/');
    const jobId = parts[0];
    const index = parseInt(parts[1] ?? '0', 10);
    const job = jobs.get(jobId);
    const imgPath = job?.imagePaths?.[index];
    if (!imgPath || !fs.existsSync(imgPath)) { res.writeHead(404); res.end('Image not found'); return; }
    const ext = path.extname(imgPath).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    res.writeHead(200, { 'Content-Type': mime });
    fs.createReadStream(imgPath).pipe(res);
    return;
  }

  // ── GET /api/render/audio/:jobId ──────────────────────────────────────────
  if (req.method === 'GET' && p.startsWith('/api/render/audio/')) {
    const jobId = p.slice('/api/render/audio/'.length);
    const job = jobs.get(jobId);
    if (!job?.audioPath || !fs.existsSync(job.audioPath)) { res.writeHead(404); res.end('Audio not found'); return; }
    const ext = path.extname(job.audioPath);
    res.writeHead(200, { 'Content-Type': ext === '.wav' ? 'audio/wav' : 'audio/mpeg' });
    fs.createReadStream(job.audioPath).pipe(res);
    return;
  }

  // ── GET /api/render/stream/:jobId ─────────────────────────────────────────
  if (req.method === 'GET' && p.startsWith('/api/render/stream/')) {
    const jobId = p.slice('/api/render/stream/'.length);
    const job = jobs.get(jobId);
    if (!job) { res.writeHead(404); res.end('Job not found'); return; }

    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' });

    if (job.status === 'done') { res.write(`data: ${JSON.stringify({ status: 'done' })}\n\n`); res.end(); return; }
    if (job.status === 'error') { res.write(`data: ${JSON.stringify({ status: 'error', error: job.error })}\n\n`); res.end(); return; }

    res.write(`data: ${JSON.stringify({ status: job.status, progress: job.progress })}\n\n`);
    job.clients.push(res);
    req.on('close', () => { job.clients = job.clients.filter((c) => c !== res); });
    return;
  }

  // ── GET /api/render/file/:jobId ───────────────────────────────────────────
  if (req.method === 'GET' && p.startsWith('/api/render/file/')) {
    const jobId = p.slice('/api/render/file/'.length);
    const job = jobs.get(jobId);
    if (!job || job.status !== 'done') { res.writeHead(404); res.end('File not ready'); return; }

    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Disposition': `attachment; filename="video-${jobId}.mp4"` });
    const stream = fs.createReadStream(job.outPath);
    stream.pipe(res);
    stream.on('close', () => {
      fs.unlink(job.outPath, () => {});
      if (job.audioPath) fs.unlink(job.audioPath, () => {});
      (job.imagePaths ?? []).forEach((p) => fs.unlink(p, () => {}));
      jobs.delete(jobId);
    });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`\n✅ 渲染服务器：http://localhost:${PORT}`);
  console.log(`📦 Bundle 缓存目录：${BUNDLE_DIR}`);
  console.log('🔨 后台预热打包（首次约 1-2 分钟，之后缓存命中近乎瞬时）...\n');
  getBundle().catch((err) => console.error('[预热失败]', err.message));
});
