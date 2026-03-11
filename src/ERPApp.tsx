import {useEffect, useMemo, useRef, useState} from 'react';
import {Player} from '@remotion/player';
import {ERPComposition, ERP_TOTAL_FRAMES, type ERPCompositionProps} from './composition/ERPComposition';
import {callGeminiERP, callGeminiTTS} from './services/api';
import {DEFAULT_ERP_CONFIG, type ERPConfig, type ERPVideoData} from './types/erp';

type PipelineStage = 'idle' | 'brain' | 'tts' | 'ready' | 'error';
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

const defaultData: ERPVideoData = {
  tagline: 'AI 驱动的跨境电商 ERP 平台',
  platforms: ['Amazon', 'eBay', 'Walmart', '速卖通', 'Mercado', 'Shopify'],
  listings: {count: '15,234', highlight: '刊登效率提升 50%'},
  orders: {todayCount: '1,280', flow: ['接单', '备货', '发货', '签收']},
  metrics: [
    {label: '月度 GMV', value: '1500000', unit: '¥', growth: '+28%'},
    {label: '在售 SKU', value: '15234', growth: '+12%'},
    {label: '今日发货', value: '1280', growth: '+35%'},
  ],
  chartData: [80, 95, 110, 130, 125, 150, 170, 190, 210, 230, 260, 300],
  cta: '立即开启增长之路',
  ttsText: '数字酋长，专为跨境电商卖家打造的智能 ERP 系统。',
};

export default function ERPApp() {
  const [prompt, setPrompt] = useState(
    '生成一个展示跨境电商ERP平台核心功能的宣传视频：多平台管理、智能刊登、订单履约、销售数据看板',
  );
  const [videoData, setVideoData] = useState<ERPVideoData>(defaultData);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [stage, setStage] = useState<PipelineStage>('idle');
  const [error, setError] = useState<string | null>(null);
  const [duration] = useState(ERP_TOTAL_FRAMES);
  const [config, setConfig] = useState<ERPConfig>(DEFAULT_ERP_CONFIG);
  const [downloadStage, setDownloadStage] = useState<DownloadStage>('idle');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadElapsed, setDownloadElapsed] = useState(0);
  const downloadStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (downloadStage === 'idle' || downloadStage === 'error') {
      downloadStartRef.current = null;
      setDownloadElapsed(0);
      return;
    }
    if (!downloadStartRef.current) downloadStartRef.current = Date.now();
    const id = setInterval(() => {
      setDownloadElapsed(Math.round((Date.now() - downloadStartRef.current!) / 1000));
    }, 500);
    return () => clearInterval(id);
  }, [downloadStage]);

  const isBusy = stage !== 'idle' && stage !== 'ready' && stage !== 'error';

  const compositionProps: ERPCompositionProps = useMemo(
    () => ({
      data: videoData,
      config,
      audioUrl: audioUrl ?? undefined,
      durationInFrames: duration,
      fps: 30,
    }),
    [videoData, config, audioUrl, duration],
  );

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setError(null);
    setStage('brain');
    try {
      const data = await callGeminiERP(prompt);
      setVideoData(data);
      setStage('tts');
      const tts = await callGeminiTTS(data.ttsText);
      setAudioUrl(tts.audioUrl);
      setStage('ready');
    } catch (err: any) {
      setStage('error');
      setError(err?.message ?? '生成失败');
    }
  };

  const handleDownload = async () => {
    setDownloadStage('preparing');
    setDownloadError(null);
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
          compositionId: 'erp-demo',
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
            sse.close();
            resolve();
          } else if (msg.status === 'error') {
            sse.close();
            reject(new Error(msg.error));
          }
        };
        sse.onerror = () => {
          sse.close();
          reject(new Error('进度流连接中断'));
        };
      });

      setDownloadStage('downloading');
      const link = document.createElement('a');
      link.href = `${RENDER_SERVER}/api/render/file/${jobId}`;
      link.download = 'erp-video.mp4';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => setDownloadStage('idle'), 2000);
    } catch (err: any) {
      setDownloadStage('error');
      setDownloadError(err.message);
    }
  };

  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">AI · Remotion · 数字酋长 ERP</p>
          <h1>跨境电商 ERP 视频生成器</h1>
          <p className="sub">AI 生成产品数据 + 语音旁白，Remotion 渲染专业宣传视频</p>
          <div className="actions">
            <input
              className="prompt"
              placeholder="描述您的 ERP 视频需求..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={isBusy}
            />
            <button onClick={handleGenerate} disabled={isBusy}>
              {isBusy ? `处理中(${stage})` : '🎬 生成视频'}
            </button>
            <button onClick={() => window.location.reload()} className="ghost">
              🔄 重置
            </button>
          </div>
          {error && <p className="error">⚠️ {error}</p>}
        </div>
        <div className="pill">
          <strong>状态</strong>
          <span>{stage}</span>
        </div>
      </header>

      <main className="content">
        {/* 品牌配色 */}
        <section className="panel config-panel">
          <div className="panel-header">
            <h3>🎨 品牌配色</h3>
          </div>
          <div className="config-grid">
            <div className="config-item">
              <label>
                主色调
                <input
                  type="color"
                  value={config.primaryColor}
                  onChange={(e) => setConfig({...config, primaryColor: e.target.value})}
                />
                <span>{config.primaryColor}</span>
              </label>
            </div>
            <div className="config-item">
              <label>
                强调色
                <input
                  type="color"
                  value={config.accentColor}
                  onChange={(e) => setConfig({...config, accentColor: e.target.value})}
                />
                <span>{config.accentColor}</span>
              </label>
            </div>
          </div>
        </section>

        {/* 数据预览 */}
        <section className="panel scenes-panel">
          <div className="panel-header">
            <h3>📊 视频数据</h3>
          </div>
          <div className="script">
            <div style={{marginBottom: 12}}>
              <strong style={{color: config.accentColor}}>主标语：</strong>
              <span style={{color: '#ccc'}}>{videoData.tagline}</span>
            </div>
            <div style={{marginBottom: 12}}>
              <strong style={{color: config.accentColor}}>接入平台：</strong>
              <span style={{color: '#ccc'}}>{videoData.platforms.join(' · ')}</span>
            </div>
            <div style={{marginBottom: 12}}>
              <strong style={{color: config.accentColor}}>商品刊登：</strong>
              <span style={{color: '#ccc'}}>
                {videoData.listings.count} 件 — {videoData.listings.highlight}
              </span>
            </div>
            <div style={{marginBottom: 12}}>
              <strong style={{color: config.accentColor}}>今日发货：</strong>
              <span style={{color: '#ccc'}}>{videoData.orders.todayCount} 单</span>
            </div>
            {videoData.metrics.map((m, i) => (
              <div key={i} style={{marginBottom: 8}}>
                <strong style={{color: '#64748b'}}>{m.label}：</strong>
                <span style={{color: '#ccc'}}>
                  {m.unit ?? ''}
                  {m.value}
                  {m.growth && <span style={{color: '#22c55e', marginLeft: 8}}>{m.growth}</span>}
                </span>
              </div>
            ))}
            <div style={{marginTop: 16, fontSize: 13, color: '#475569', borderTop: '1px solid #1e293b', paddingTop: 12}}>
              CTA：{videoData.cta}
            </div>
          </div>
        </section>

        {/* 播放器 */}
        <section className="panel player-panel">
          <div className="panel-header">
            <h3>🎥 视频预览</h3>
            <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
              <span className="tag">1920x1080 · 30fps · 40s</span>
              <button
                className="ghost-sm"
                onClick={handleDownload}
                disabled={downloadStage !== 'idle' && downloadStage !== 'error'}
              >
                {downloadStage === 'idle' && '⬇️ 下载 MP4'}
                {downloadStage === 'preparing' && '准备中...'}
                {downloadStage === 'bundling' && `加载中 (${downloadElapsed}s)`}
                {downloadStage === 'rendering' && `渲染 ${downloadProgress}% (${downloadElapsed}s)`}
                {downloadStage === 'downloading' && '下载中...'}
                {downloadStage === 'error' && '⬇️ 重试'}
              </button>
            </div>
          </div>
          {downloadError && (
            <p style={{margin: '0 0 8px', fontSize: '12px', color: '#f87171'}}>⚠️ {downloadError}</p>
          )}
          <div className="player-shell">
            <Player
              component={ERPComposition}
              durationInFrames={compositionProps.durationInFrames}
              fps={compositionProps.fps}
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
