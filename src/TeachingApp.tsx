import {useEffect, useMemo, useRef, useState} from 'react';
import {Player} from '@remotion/player';
import {
  TeachingComposition,
  TEACHING_DEFAULT_FRAMES,
  type TeachingCompositionProps,
} from './composition/TeachingComposition';
import {
  DEFAULT_TEACHING_CONFIG,
  DEFAULT_TEACHING_DATA,
  type TeachingConfig,
  type TeachingVideoData,
} from './types/teaching';
import {callGeminiTeaching, callGeminiTTS} from './services/api';
import {calcDurationFrames} from './utils/timeline';

type Stage = 'idle' | 'brain' | 'tts' | 'ready' | 'error';
type DownloadStage = 'idle' | 'preparing' | 'bundling' | 'rendering' | 'downloading' | 'error';

const RENDER_SERVER = 'http://localhost:3001';

const DEFAULT_PROMPT = '生成电路原理图绘制教学视频，包含以下4个任务：任务1 放置原理图的元件（p.133），任务2 设置原理图元件的属性（p.141），任务3 原理图电路绘制（p.147），任务4 绘制振荡原理图';

async function blobUrlToBase64(url: string): Promise<{base64: string; mimeType: string}> {
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const [header, base64] = dataUrl.split(',');
      const mimeType = header.match(/:(.*?);/)?.[1] ?? 'audio/mpeg';
      resolve({base64, mimeType});
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// ── 可折叠面板 ────────────────────────────────────────────────────────────────
function Collapse({title, children, defaultOpen = false}: {
  title: string; children: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="panel config-panel" style={{marginBottom: 0}}>
      <div
        className="panel-header"
        onClick={() => setOpen((v) => !v)}
        style={{cursor: 'pointer', userSelect: 'none'}}
      >
        <h3>{title}</h3>
        <span style={{fontSize: 18, color: '#64748b'}}>{open ? '▲' : '▼'}</span>
      </div>
      {open && <div style={{padding: '12px 0'}}>{children}</div>}
    </section>
  );
}

export default function TeachingApp() {
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [data, setData] = useState<TeachingVideoData>(DEFAULT_TEACHING_DATA);
  const [config, setConfig] = useState<TeachingConfig>(DEFAULT_TEACHING_CONFIG);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(TEACHING_DEFAULT_FRAMES);

  const [stage, setStage] = useState<Stage>('idle');
  const [error, setError] = useState<string | null>(null);

  const [downloadStage, setDownloadStage] = useState<DownloadStage>('idle');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadElapsed, setDownloadElapsed] = useState(0);
  const downloadStartRef = useRef<number | null>(null);

  const prevAudioUrl = useRef<string | null>(null);
  useEffect(() => {
    return () => {
      if (prevAudioUrl.current?.startsWith('blob:')) URL.revokeObjectURL(prevAudioUrl.current);
    };
  }, []);

  // 下载计时器
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimer = () => {
    downloadStartRef.current = Date.now();
    timerRef.current = setInterval(() => {
      setDownloadElapsed(Math.round((Date.now() - downloadStartRef.current!) / 1000));
    }, 500);
  };
  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    downloadStartRef.current = null;
    setDownloadElapsed(0);
  };

  // ── AI 生成 ──────────────────────────────────────────────────────────────
  const handleGenerate = async () => {
    setStage('brain');
    setError(null);
    try {
      // 1. 生成教学内容
      const result = await callGeminiTeaching(prompt);
      setData(result);

      // 2. 生成语音
      setStage('tts');
      if (prevAudioUrl.current?.startsWith('blob:')) {
        URL.revokeObjectURL(prevAudioUrl.current);
      }
      const tts = await callGeminiTTS(result.ttsText);
      prevAudioUrl.current = tts.audioUrl;
      setAudioUrl(tts.audioUrl);
      setDuration(calcDurationFrames(tts.durationSeconds));

      setStage('ready');
    } catch (err: any) {
      setStage('error');
      setError(err?.message ?? '生成失败');
    }
  };

  // ── 单独生成语音 ────────────────────────────────────────────────────────
  const handleGenerateTTS = async () => {
    if (!data.ttsText.trim()) return;
    setStage('tts');
    setError(null);
    try {
      if (prevAudioUrl.current?.startsWith('blob:')) {
        URL.revokeObjectURL(prevAudioUrl.current);
      }
      const tts = await callGeminiTTS(data.ttsText);
      prevAudioUrl.current = tts.audioUrl;
      setAudioUrl(tts.audioUrl);
      setDuration(calcDurationFrames(tts.durationSeconds));
      setStage('ready');
    } catch (err: any) {
      setStage('error');
      setError(err?.message ?? 'TTS 生成失败');
    }
  };

  const compositionProps: TeachingCompositionProps = useMemo(
    () => ({
      data,
      config,
      audioUrl: audioUrl ?? undefined,
      durationInFrames: duration,
      fps: 30,
    }),
    [data, config, audioUrl, duration],
  );

  // ── 下载 MP4 ──────────────────────────────────────────────────────────────
  const handleDownload = async () => {
    setDownloadStage('preparing');
    setDownloadError(null);
    startTimer();
    try {
      let audioBase64: string | undefined;
      let audioMimeType: string | undefined;
      if (audioUrl?.startsWith('blob:')) {
        const result = await blobUrlToBase64(audioUrl);
        audioBase64 = result.base64;
        audioMimeType = result.mimeType;
      }

      const startRes = await fetch(`${RENDER_SERVER}/api/render/start`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          compositionId: 'teaching-video',
          inputProps: {...compositionProps, audioUrl: undefined},
          audioBase64,
          audioMimeType,
        }),
      }).catch(() => {
        throw new Error('无法连接渲染服务器，请先运行 npm run dev:render');
      });

      if (!startRes.ok) throw new Error(`渲染服务器错误: ${startRes.status}`);
      const {jobId} = await startRes.json();

      setDownloadStage('bundling');
      await new Promise<void>((resolve, reject) => {
        const sse = new EventSource(`${RENDER_SERVER}/api/render/stream/${jobId}`);
        sse.onmessage = (e) => {
          const msg = JSON.parse(e.data);
          if (msg.status === 'rendering') {
            setDownloadStage('rendering');
            setDownloadProgress(msg.progress ?? 0);
          } else if (msg.status === 'done') {
            sse.close(); resolve();
          } else if (msg.status === 'error') {
            sse.close(); reject(new Error(msg.error));
          }
        };
        sse.onerror = () => { sse.close(); reject(new Error('进度流连接中断')); };
      });

      stopTimer();
      setDownloadStage('downloading');
      const link = document.createElement('a');
      link.href = `${RENDER_SERVER}/api/render/file/${jobId}`;
      link.download = `teaching-${data.courseTitle}.mp4`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => setDownloadStage('idle'), 2000);
    } catch (err: any) {
      stopTimer();
      setDownloadStage('error');
      setDownloadError(err.message);
    }
  };

  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">AI · Remotion · 中专教学</p>
          <h1>通用教学视频生成器</h1>
          <p className="sub">
            输入课程主题和任务描述，AI 生成教学内容和语音，自动渲染教学视频
          </p>
        </div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
          <div className="pill">
            <strong>时长</strong>
            <span>{Math.round(duration / 30)}s</span>
          </div>
          <div className="pill">
            <strong>任务</strong>
            <span>{data.tasks.length} 个</span>
          </div>
          <div className="pill">
            <strong>状态</strong>
            <span style={{color: stage === 'ready' ? '#22c55e' : stage === 'error' ? '#ef4444' : '#94a3b8'}}>
              {stage === 'idle' && '待生成'}
              {stage === 'brain' && '生成内容...'}
              {stage === 'tts' && '生成语音...'}
              {stage === 'ready' && '已就绪'}
              {stage === 'error' && '失败'}
            </span>
          </div>
        </div>
      </header>

      <main className="content">

        {/* ── AI 生成 ─────────────────────────────────────────────── */}
        <Collapse title="🤖 AI 生成教学内容" defaultOpen>
          <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              style={{
                width: '100%', padding: '12px 16px',
                background: '#0f172a', border: '1px solid #334155',
                borderRadius: 8, color: '#e2e8f0', fontSize: 14,
                lineHeight: 1.7, resize: 'vertical', boxSizing: 'border-box',
              }}
              placeholder="描述教学内容，例如：生成PLC编程基础教学视频，包含认识PLC、I/O接线、梯形图编程、程序下载4个任务..."
            />
            <div style={{display: 'flex', gap: 12, alignItems: 'center'}}>
              <button
                className="ghost-sm"
                onClick={handleGenerate}
                disabled={stage === 'brain' || stage === 'tts' || !prompt.trim()}
                style={{minWidth: 160}}
              >
                {stage === 'brain' ? '生成内容中...' : stage === 'tts' ? '生成语音中...' : '🎬 生成视频'}
              </button>
              {error && <span style={{fontSize: 13, color: '#ef4444'}}>{error}</span>}
              {stage === 'ready' && <span style={{fontSize: 13, color: '#22c55e'}}>✓ 内容和语音已生成</span>}
            </div>
          </div>
        </Collapse>

        {/* ── 任务列表 ─────────────────────────────────────────────── */}
        <Collapse title={`📋 任务列表（${data.tasks.length} 个任务）`} defaultOpen>
          <div style={{display: 'flex', flexDirection: 'column', gap: 16, padding: '0 8px'}}>
            {data.tasks.map((task, ti) => (
              <div key={ti} style={{
                padding: '16px 20px',
                background: '#0f172a', borderRadius: 12,
                border: '1px solid #1e293b',
              }}>
                <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12}}>
                  <div style={{
                    width: 32, height: 32, borderRadius: '50%',
                    background: `linear-gradient(135deg, ${config.primaryColor}, ${config.accentColor})`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 14, fontWeight: 700, color: '#fff', flexShrink: 0,
                  }}>
                    {task.taskNumber}
                  </div>
                  <input
                    type="text"
                    value={task.title}
                    onChange={(e) => setData((d) => {
                      const tasks = [...d.tasks];
                      tasks[ti] = {...tasks[ti], title: e.target.value};
                      return {...d, tasks};
                    })}
                    style={{
                      flex: 1, padding: '8px 12px',
                      background: 'transparent', border: '1px solid #334155',
                      borderRadius: 8, color: '#e2e8f0', fontSize: 16, fontWeight: 600,
                    }}
                  />
                  {task.pageRef && (
                    <span style={{fontSize: 13, color: '#64748b'}}>{task.pageRef}</span>
                  )}
                </div>

                {/* 步骤列表 */}
                <div style={{display: 'flex', flexDirection: 'column', gap: 8, paddingLeft: 44}}>
                  {task.steps.map((step, si) => (
                    <div key={si} style={{
                      display: 'flex', alignItems: 'flex-start', gap: 8,
                      fontSize: 14, color: '#94a3b8',
                    }}>
                      <span style={{
                        color: config.primaryColor, fontWeight: 600,
                        flexShrink: 0, width: 24,
                      }}>
                        {si + 1}.
                      </span>
                      <div>
                        <span style={{fontWeight: 600, color: '#cbd5e1'}}>{step.title}</span>
                        <span style={{marginLeft: 8}}>{step.content}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Collapse>

        {/* ── 语音旁白 ─────────────────────────────────────────────── */}
        <Collapse title="🎙️ 语音旁白">
          <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
            <textarea
              value={data.ttsText}
              onChange={(e) => setData((d) => ({...d, ttsText: e.target.value}))}
              rows={5}
              style={{
                width: '100%', padding: '10px 14px',
                background: '#0f172a',
                border: `1px solid ${stage === 'ready' ? '#22c55e44' : '#334155'}`,
                borderRadius: 8, color: '#e2e8f0', fontSize: 14,
                lineHeight: 1.7, resize: 'vertical', boxSizing: 'border-box',
              }}
              placeholder="输入语音旁白文本..."
            />
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span style={{fontSize: 12, color: '#475569'}}>
                字数：{data.ttsText.length} · 预计时长 {Math.round(data.ttsText.length / 5)}s
              </span>
              <button
                className="ghost-sm"
                onClick={handleGenerateTTS}
                disabled={stage === 'tts' || !data.ttsText.trim()}
              >
                {stage === 'tts' ? '生成中...' : '🎙️ 重新生成语音'}
              </button>
            </div>
          </div>
        </Collapse>

        {/* ── 视频配色 ─────────────────────────────────────────────── */}
        <Collapse title="🎨 视频配色">
          <div className="config-grid">
            <div className="config-item">
              <label>
                主色调
                <input type="color" value={config.primaryColor}
                  onChange={(e) => setConfig((c) => ({...c, primaryColor: e.target.value}))} />
                <span>{config.primaryColor}</span>
              </label>
            </div>
            <div className="config-item">
              <label>
                强调色
                <input type="color" value={config.accentColor}
                  onChange={(e) => setConfig((c) => ({...c, accentColor: e.target.value}))} />
                <span>{config.accentColor}</span>
              </label>
            </div>
            <div className="config-item">
              <label>
                背景色
                <input type="color" value={config.bgColor}
                  onChange={(e) => setConfig((c) => ({...c, bgColor: e.target.value}))} />
                <span>{config.bgColor}</span>
              </label>
            </div>
            <div className="config-item">
              <label style={{display: 'flex', flexDirection: 'column', gap: 6}}>
                显示选项
                <div style={{display: 'flex', gap: 16, flexWrap: 'wrap'}}>
                  <label style={{display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer'}}>
                    <input type="checkbox" checked={config.showTaskNumbers}
                      onChange={(e) => setConfig((c) => ({...c, showTaskNumbers: e.target.checked}))} />
                    任务编号
                  </label>
                  <label style={{display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer'}}>
                    <input type="checkbox" checked={config.showPageRefs}
                      onChange={(e) => setConfig((c) => ({...c, showPageRefs: e.target.checked}))} />
                    页码引用
                  </label>
                  <label style={{display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer'}}>
                    <input type="checkbox" checked={config.showTips}
                      onChange={(e) => setConfig((c) => ({...c, showTips: e.target.checked}))} />
                    提示框
                  </label>
                </div>
              </label>
            </div>
            <div className="config-item">
              <button className="ghost-sm" style={{width: '100%'}}
                onClick={() => setConfig(DEFAULT_TEACHING_CONFIG)}>
                🔄 恢复默认配色
              </button>
            </div>
          </div>
        </Collapse>

        {/* ── 视频预览 ──────────────────────────────────────────────── */}
        <section className="panel player-panel">
          <div className="panel-header">
            <h3>🎥 视频预览</h3>
            <div style={{display: 'flex', gap: 8, alignItems: 'center'}}>
              <span className="tag">
                1920×1080 · 30fps · {Math.round(duration / 30)}s
                {audioUrl && ' · 含音频'}
              </span>
              <button
                className="ghost-sm"
                onClick={handleDownload}
                disabled={downloadStage !== 'idle' && downloadStage !== 'error'}
              >
                {downloadStage === 'idle'        && '⬇️ 下载 MP4'}
                {downloadStage === 'preparing'   && '准备中...'}
                {downloadStage === 'bundling'    && `加载中 (${downloadElapsed}s)`}
                {downloadStage === 'rendering'   && `渲染 ${downloadProgress}% (${downloadElapsed}s)`}
                {downloadStage === 'downloading' && '下载中...'}
                {downloadStage === 'error'       && '⬇️ 重试'}
              </button>
            </div>
          </div>

          {downloadError && (
            <p style={{margin: '0 0 8px', fontSize: 12, color: '#f87171'}}>⚠️ {downloadError}</p>
          )}

          <div className="player-shell">
            <Player
              component={TeachingComposition}
              durationInFrames={duration}
              fps={30}
              compositionWidth={1920}
              compositionHeight={1080}
              controls
              inputProps={compositionProps}
              style={{width: '100%', height: '100%'}}
            />
          </div>
        </section>

      </main>
    </div>
  );
}
