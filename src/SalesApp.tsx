import {useEffect, useMemo, useRef, useState} from 'react';
import {Player} from '@remotion/player';
import {
  SalesStatsComposition,
  SALES_TOTAL_FRAMES,
  type SalesStatsCompositionProps,
} from './composition/SalesStatsComposition';
import {
  DEFAULT_SALES_CONFIG,
  DEFAULT_SALES_DATA,
  type KPI,
  type Platform,
  type SalesConfig,
  type SalesStatsData,
  type TopProduct,
} from './types/sales';
import {callGeminiTTS} from './services/api';
import {calcDurationFrames} from './utils/timeline';

type TtsStage = 'idle' | 'generating' | 'ready' | 'error';
type DownloadStage = 'idle' | 'preparing' | 'bundling' | 'rendering' | 'downloading' | 'error';

const RENDER_SERVER = 'http://localhost:3001';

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

export default function SalesApp() {
  const [data, setData]       = useState<SalesStatsData>(DEFAULT_SALES_DATA);
  const [config, setConfig]   = useState<SalesConfig>(DEFAULT_SALES_CONFIG);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(SALES_TOTAL_FRAMES);

  const [ttsStage, setTtsStage] = useState<TtsStage>('idle');
  const [ttsError, setTtsError] = useState<string | null>(null);

  const [downloadStage, setDownloadStage] = useState<DownloadStage>('idle');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadError, setDownloadError]   = useState<string | null>(null);
  const [downloadElapsed, setDownloadElapsed] = useState(0);
  const downloadStartRef = useRef<number | null>(null);

  // 清理旧的 blob URL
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

  // ── 生成语音 ──────────────────────────────────────────────────────────────
  const handleGenerateTTS = async () => {
    if (!data.ttsText.trim()) return;
    setTtsStage('generating');
    setTtsError(null);
    try {
      // 清理旧的 blob URL
      if (prevAudioUrl.current?.startsWith('blob:')) {
        URL.revokeObjectURL(prevAudioUrl.current);
      }
      const tts = await callGeminiTTS(data.ttsText);
      prevAudioUrl.current = tts.audioUrl;
      setAudioUrl(tts.audioUrl);
      setDuration(calcDurationFrames(tts.durationSeconds));
      setTtsStage('ready');
    } catch (err: any) {
      setTtsStage('error');
      setTtsError(err?.message ?? 'TTS 生成失败');
    }
  };

  const compositionProps: SalesStatsCompositionProps = useMemo(
    () => ({
      data,
      config,
      audioUrl: audioUrl ?? undefined,
      durationInFrames: duration,
      fps: 30,
    }),
    [data, config, audioUrl, duration],
  );

  // ── 月度 GMV 字符串 → 数组 ────────────────────────────────────────────────
  const [monthlyInput, setMonthlyInput] = useState(
    DEFAULT_SALES_DATA.monthlyGMV.join(', '),
  );
  const [yoyCurrentInput, setYoyCurrentInput] = useState(
    DEFAULT_SALES_DATA.yoy.current.join(', '),
  );
  const [yoyPrevInput, setYoyPrevInput] = useState(
    DEFAULT_SALES_DATA.yoy.prev.join(', '),
  );

  const parseNums = (s: string) =>
    s.split(',').map((n) => parseFloat(n.trim())).filter((n) => !isNaN(n));

  const applyMonthly = () => {
    const nums = parseNums(monthlyInput);
    if (nums.length === 12) setData((d) => ({...d, monthlyGMV: nums}));
  };
  const applyYoyCurrent = () => {
    const nums = parseNums(yoyCurrentInput);
    if (nums.length === 12) setData((d) => ({...d, yoy: {...d.yoy, current: nums}}));
  };
  const applyYoyPrev = () => {
    const nums = parseNums(yoyPrevInput);
    if (nums.length === 12) setData((d) => ({...d, yoy: {...d.yoy, prev: nums}}));
  };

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
          compositionId: 'sales-stats',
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
      link.download = `sales-report-${data.period.replace(/\s/g, '-')}.mp4`;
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
          <p className="eyebrow">Remotion · 数据可视化</p>
          <h1>电商销售统计视频生成器</h1>
          <p className="sub">
            填写销售数据，生成语音旁白，实时预览带图表动画的年度销售报告视频
          </p>
        </div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
          <div className="pill">
            <strong>时长</strong>
            <span>{Math.round(duration / 30)}s</span>
          </div>
          <div className="pill">
            <strong>音频</strong>
            <span style={{color: ttsStage === 'ready' ? '#22c55e' : ttsStage === 'error' ? '#ef4444' : '#94a3b8'}}>
              {ttsStage === 'idle' && '未生成'}
              {ttsStage === 'generating' && '生成中...'}
              {ttsStage === 'ready' && '已就绪'}
              {ttsStage === 'error' && '失败'}
            </span>
          </div>
        </div>
      </header>

      <main className="content">

        {/* ── 基础信息 ─────────────────────────────────────────────── */}
        <Collapse title="📋 基础信息" defaultOpen>
          <div className="config-grid">
            <div className="config-item">
              <label>
                视频标题
                <input
                  type="text"
                  value={data.title}
                  onChange={(e) => setData((d) => ({...d, title: e.target.value}))}
                  style={{width: '100%', marginTop: 6}}
                />
              </label>
            </div>
            <div className="config-item">
              <label>
                品牌 / 店铺名
                <input
                  type="text"
                  value={data.brand}
                  onChange={(e) => setData((d) => ({...d, brand: e.target.value}))}
                  style={{width: '100%', marginTop: 6}}
                />
              </label>
            </div>
            <div className="config-item">
              <label>
                统计周期
                <input
                  type="text"
                  value={data.period}
                  onChange={(e) => setData((d) => ({...d, period: e.target.value}))}
                  style={{width: '100%', marginTop: 6}}
                />
              </label>
            </div>
            <div className="config-item">
              <label>
                下一年目标
                <input
                  type="text"
                  value={data.goal}
                  onChange={(e) => setData((d) => ({...d, goal: e.target.value}))}
                  style={{width: '100%', marginTop: 6}}
                />
              </label>
            </div>
            <div className="config-item">
              <label>
                结尾 CTA 文案
                <input
                  type="text"
                  value={data.cta}
                  onChange={(e) => setData((d) => ({...d, cta: e.target.value}))}
                  style={{width: '100%', marginTop: 6}}
                />
              </label>
            </div>
          </div>

          {/* 语音旁白 */}
          <div style={{padding: '12px 0 0', borderTop: '1px solid #1e293b', marginTop: 8}}>
            <div style={{
              display: 'flex', justifyContent: 'space-between',
              alignItems: 'center', marginBottom: 10,
            }}>
              <span style={{fontSize: 14, fontWeight: 600, color: '#94a3b8'}}>
                🎙️ 语音旁白文本
              </span>
              <div style={{display: 'flex', gap: 8, alignItems: 'center'}}>
                {ttsStage === 'ready' && (
                  <span style={{fontSize: 12, color: '#22c55e'}}>
                    ✓ 音频已生成，视频时长已同步
                  </span>
                )}
                {ttsError && (
                  <span style={{fontSize: 12, color: '#ef4444'}}>{ttsError}</span>
                )}
                <button
                  className="ghost-sm"
                  onClick={handleGenerateTTS}
                  disabled={ttsStage === 'generating' || !data.ttsText.trim()}
                  style={{minWidth: 110}}
                >
                  {ttsStage === 'generating' ? '生成中...' : '🎙️ 生成语音'}
                </button>
              </div>
            </div>
            <textarea
              value={data.ttsText}
              onChange={(e) => setData((d) => ({...d, ttsText: e.target.value}))}
              rows={5}
              style={{
                width: '100%', padding: '10px 14px',
                background: '#0f172a',
                border: `1px solid ${ttsStage === 'ready' ? '#22c55e44' : '#334155'}`,
                borderRadius: 8, color: '#e2e8f0', fontSize: 14,
                lineHeight: 1.7, resize: 'vertical', boxSizing: 'border-box',
              }}
              placeholder="输入语音旁白文本，建议 150-300 字，然后点击「生成语音」..."
            />
            <div style={{fontSize: 12, color: '#475569', marginTop: 6}}>
              字数：{data.ttsText.length} 字 · 预计语音时长约 {Math.round(data.ttsText.length / 5)}s
            </div>
          </div>
        </Collapse>

        {/* ── 核心 KPI ─────────────────────────────────────────────── */}
        <Collapse title="📊 核心 KPI 指标" defaultOpen>
          <div style={{display: 'flex', flexDirection: 'column', gap: 16, padding: '0 8px'}}>
            {data.kpis.map((kpi, i) => (
              <div key={i} style={{
                display: 'grid', gridTemplateColumns: '180px 1fr 120px 100px',
                gap: 12, alignItems: 'center',
              }}>
                <input
                  type="text"
                  placeholder="指标名"
                  value={kpi.label}
                  onChange={(e) => setData((d) => {
                    const kpis = [...d.kpis];
                    kpis[i] = {...kpis[i], label: e.target.value};
                    return {...d, kpis};
                  })}
                  style={{padding: '8px 12px', background: '#0f172a', border: '1px solid #334155',
                    borderRadius: 8, color: '#e2e8f0', fontSize: 14}}
                />
                <div style={{display: 'grid', gridTemplateColumns: '100px 1fr', gap: 8}}>
                  <input
                    type="number"
                    placeholder="数值"
                    value={kpi.rawValue}
                    onChange={(e) => setData((d) => {
                      const kpis = [...d.kpis];
                      kpis[i] = {...kpis[i], rawValue: parseFloat(e.target.value) || 0};
                      return {...d, kpis};
                    })}
                    style={{padding: '8px 12px', background: '#0f172a', border: '1px solid #334155',
                      borderRadius: 8, color: '#e2e8f0', fontSize: 14}}
                  />
                  <input
                    type="text"
                    placeholder="显示文字，如 ¥8,420 万"
                    value={kpi.value}
                    onChange={(e) => setData((d) => {
                      const kpis = [...d.kpis];
                      kpis[i] = {...kpis[i], value: e.target.value};
                      return {...d, kpis};
                    })}
                    style={{padding: '8px 12px', background: '#0f172a', border: '1px solid #334155',
                      borderRadius: 8, color: '#e2e8f0', fontSize: 14}}
                  />
                </div>
                <input
                  type="text"
                  placeholder="增长 +36%"
                  value={kpi.growth}
                  onChange={(e) => setData((d) => {
                    const kpis = [...d.kpis];
                    kpis[i] = {...kpis[i], growth: e.target.value};
                    return {...d, kpis};
                  })}
                  style={{padding: '8px 12px', background: '#0f172a', border: '1px solid #334155',
                    borderRadius: 8, color: '#e2e8f0', fontSize: 14}}
                />
                <select
                  value={kpi.positive === false ? 'neg' : 'pos'}
                  onChange={(e) => setData((d) => {
                    const kpis = [...d.kpis];
                    kpis[i] = {...kpis[i], positive: e.target.value !== 'neg'};
                    return {...d, kpis};
                  })}
                  style={{padding: '8px 10px', background: '#0f172a', border: '1px solid #334155',
                    borderRadius: 8, color: '#e2e8f0', fontSize: 14}}
                >
                  <option value="pos">↑ 正增长</option>
                  <option value="neg">↓ 负增长</option>
                </select>
              </div>
            ))}
          </div>
        </Collapse>

        {/* ── 月度数据 ──────────────────────────────────────────────── */}
        <Collapse title="📈 月度 GMV 数据（单位：万元）" defaultOpen>
          <div style={{padding: '0 8px', display: 'flex', flexDirection: 'column', gap: 12}}>
            <div style={{fontSize: 13, color: '#64748b'}}>
              输入 12 个月的 GMV 值，用逗号分隔（对应 1月~12月）
            </div>
            <div style={{display: 'flex', gap: 8}}>
              <input
                type="text"
                value={monthlyInput}
                onChange={(e) => setMonthlyInput(e.target.value)}
                style={{
                  flex: 1, padding: '10px 14px',
                  background: '#0f172a', border: '1px solid #334155',
                  borderRadius: 8, color: '#e2e8f0', fontSize: 14,
                  fontFamily: 'monospace',
                }}
                placeholder="320, 280, 410, 490, 560, 620, 680, 710, 750, 820, 1420, 1360"
              />
              <button className="ghost-sm" onClick={applyMonthly}>应用</button>
            </div>
            <div style={{fontSize: 13, color: '#64748b', marginTop: 4}}>
              同比对比 - 今年（12个月）：
            </div>
            <div style={{display: 'flex', gap: 8}}>
              <input
                type="text"
                value={yoyCurrentInput}
                onChange={(e) => setYoyCurrentInput(e.target.value)}
                style={{
                  flex: 1, padding: '10px 14px',
                  background: '#0f172a', border: '1px solid #334155',
                  borderRadius: 8, color: '#e2e8f0', fontSize: 14,
                  fontFamily: 'monospace',
                }}
              />
              <button className="ghost-sm" onClick={applyYoyCurrent}>应用</button>
            </div>
            <div style={{fontSize: 13, color: '#64748b'}}>同比对比 - 去年（12个月）：</div>
            <div style={{display: 'flex', gap: 8}}>
              <input
                type="text"
                value={yoyPrevInput}
                onChange={(e) => setYoyPrevInput(e.target.value)}
                style={{
                  flex: 1, padding: '10px 14px',
                  background: '#0f172a', border: '1px solid #334155',
                  borderRadius: 8, color: '#e2e8f0', fontSize: 14,
                  fontFamily: 'monospace',
                }}
              />
              <button className="ghost-sm" onClick={applyYoyPrev}>应用</button>
            </div>
          </div>
        </Collapse>

        {/* ── 平台数据 ──────────────────────────────────────────────── */}
        <Collapse title="🏪 平台 GMV 数据">
          <div style={{display: 'flex', flexDirection: 'column', gap: 12, padding: '0 8px'}}>
            {data.platforms.map((p, i) => (
              <div key={i} style={{display: 'grid', gridTemplateColumns: '140px 1fr 60px', gap: 10, alignItems: 'center'}}>
                <input
                  type="text"
                  value={p.name}
                  onChange={(e) => setData((d) => {
                    const platforms = [...d.platforms] as Platform[];
                    platforms[i] = {...platforms[i], name: e.target.value};
                    return {...d, platforms};
                  })}
                  style={{padding: '8px 12px', background: '#0f172a', border: '1px solid #334155',
                    borderRadius: 8, color: '#e2e8f0', fontSize: 14}}
                  placeholder="平台名"
                />
                <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                  <span style={{fontSize: 13, color: '#64748b', whiteSpace: 'nowrap'}}>GMV(万)</span>
                  <input
                    type="number"
                    value={p.gmv}
                    onChange={(e) => setData((d) => {
                      const platforms = [...d.platforms] as Platform[];
                      platforms[i] = {...platforms[i], gmv: parseFloat(e.target.value) || 0};
                      return {...d, platforms};
                    })}
                    style={{flex: 1, padding: '8px 12px', background: '#0f172a', border: '1px solid #334155',
                      borderRadius: 8, color: '#e2e8f0', fontSize: 14}}
                  />
                </div>
                <input
                  type="color"
                  value={p.color}
                  onChange={(e) => setData((d) => {
                    const platforms = [...d.platforms] as Platform[];
                    platforms[i] = {...platforms[i], color: e.target.value};
                    return {...d, platforms};
                  })}
                  style={{width: 40, height: 36, borderRadius: 6, border: 'none', cursor: 'pointer'}}
                />
              </div>
            ))}
          </div>
        </Collapse>

        {/* ── TOP5 商品 ─────────────────────────────────────────────── */}
        <Collapse title="🏆 热销商品 TOP 5">
          <div style={{display: 'flex', flexDirection: 'column', gap: 12, padding: '0 8px'}}>
            {data.topProducts.map((p, i) => (
              <div key={i} style={{display: 'grid', gridTemplateColumns: '48px 1fr 100px 120px 100px', gap: 8, alignItems: 'center'}}>
                <div style={{fontSize: 22, textAlign: 'center'}}>
                  {['🥇','🥈','🥉','4','5'][i]}
                </div>
                <input
                  type="text"
                  value={p.name}
                  onChange={(e) => setData((d) => {
                    const topProducts = [...d.topProducts] as TopProduct[];
                    topProducts[i] = {...topProducts[i], name: e.target.value};
                    return {...d, topProducts};
                  })}
                  style={{padding: '8px 12px', background: '#0f172a', border: '1px solid #334155',
                    borderRadius: 8, color: '#e2e8f0', fontSize: 14}}
                  placeholder="商品名称"
                />
                <input
                  type="number"
                  value={p.salesCount}
                  onChange={(e) => setData((d) => {
                    const topProducts = [...d.topProducts] as TopProduct[];
                    topProducts[i] = {...topProducts[i], salesCount: parseInt(e.target.value) || 0};
                    return {...d, topProducts};
                  })}
                  style={{padding: '8px 12px', background: '#0f172a', border: '1px solid #334155',
                    borderRadius: 8, color: '#e2e8f0', fontSize: 14}}
                  placeholder="销量"
                />
                <input
                  type="text"
                  value={p.revenue}
                  onChange={(e) => setData((d) => {
                    const topProducts = [...d.topProducts] as TopProduct[];
                    topProducts[i] = {...topProducts[i], revenue: e.target.value};
                    return {...d, topProducts};
                  })}
                  style={{padding: '8px 12px', background: '#0f172a', border: '1px solid #334155',
                    borderRadius: 8, color: '#e2e8f0', fontSize: 14}}
                  placeholder="¥286 万"
                />
                <input
                  type="text"
                  value={p.growth}
                  onChange={(e) => setData((d) => {
                    const topProducts = [...d.topProducts] as TopProduct[];
                    topProducts[i] = {...topProducts[i], growth: e.target.value};
                    return {...d, topProducts};
                  })}
                  style={{padding: '8px 12px', background: '#0f172a', border: '1px solid #334155',
                    borderRadius: 8, color: '#e2e8f0', fontSize: 14}}
                  placeholder="+142%"
                />
              </div>
            ))}
          </div>
        </Collapse>

        {/* ── 配色 ─────────────────────────────────────────────────── */}
        <Collapse title="🎨 视频配色">
          <div className="config-grid">
            <div className="config-item">
              <label>
                主色调（图表/按钮）
                <input type="color" value={config.primaryColor}
                  onChange={(e) => setConfig((c) => ({...c, primaryColor: e.target.value}))} />
                <span>{config.primaryColor}</span>
              </label>
            </div>
            <div className="config-item">
              <label>
                强调色（Q4/第一名）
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
              <button className="ghost-sm" style={{width: '100%'}}
                onClick={() => setConfig(DEFAULT_SALES_CONFIG)}>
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
                {ttsStage === 'ready' && ' · 含音频'}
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
              component={SalesStatsComposition}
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
