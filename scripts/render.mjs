import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import {bundle} from '@remotion/bundler';
import {getCompositions, renderMedia} from '@remotion/renderer';

// 自动查找本地 Chrome 浏览器，避免从网络下载
function findChrome() {
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  try {
    return execSync('which google-chrome || which chromium', { encoding: 'utf8' }).trim();
  } catch {}
  return null;
}

const CHROME_PATH = findChrome();
if (CHROME_PATH) {
  console.log(`[Browser] 使用本地浏览器: ${CHROME_PATH}`);
}

const entry = path.join(process.cwd(), 'src', 'remotion', 'Root.tsx');
const outDir = path.join(os.tmpdir(), 'remotion-bundle');
const outPath = path.join(process.cwd(), 'out.mp4');

const inputProps = {
  title: '前端技术分享演示',
  scenes: [
    {
      title: 'React Hooks 简介',
      code: 'const [count, setCount] = useState(0);\n\nreturn (\n  <button onClick={() => setCount(count + 1)}>\n    点击次数: {count}\n  </button>\n);',
      language: 'typescript',
      explanation: 'useState 是最常用的 Hook，用于在函数组件中添加状态',
    },
  ],
  audioUrl: undefined,
  durationInFrames: 360,
  fps: 30,
};

async function main() {
  console.log('Bundling Remotion project...');
  const bundled = await bundle({entryPoint: entry, outDir, enableCaching: true});

  console.log('Fetching compositions...');
  const comps = await getCompositions(bundled, {
    inputProps,
    timeoutInMilliseconds: 60000,
    ...(CHROME_PATH ? { browserExecutable: CHROME_PATH } : {}),
  });
  const composition = comps.find((c) => c.id === 'tech-share');
  if (!composition) {
    throw new Error('Composition "tech-share" not found. Check src/remotion/Root.tsx');
  }

  console.log(`Rendering ${composition.id} to ${outPath}...`);
  await renderMedia({
    serveUrl: bundled,
    composition,
    codec: 'h264',
    outputLocation: outPath,
    inputProps,
    timeoutInMilliseconds: 60000,
    ...(CHROME_PATH ? { browserExecutable: CHROME_PATH } : {}),
  });
  console.log('Done:', outPath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
