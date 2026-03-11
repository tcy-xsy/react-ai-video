import {useEffect, useMemo, useRef, useState} from 'react';
import {Player} from '@remotion/player';
import {
  ProductComposition,
  PRODUCT_DEFAULT_FRAMES,
  type ProductCompositionProps,
} from './composition/ProductComposition';
import {callGeminiProduct, callGeminiTTS} from './services/api';
import {calcDurationFrames} from './utils/timeline';
import {DEFAULT_PRODUCT_CONFIG, type ProductConfig, type ProductVideoData} from './types/product';

type PipelineStage = 'idle' | 'brain' | 'tts' | 'ready' | 'error';
type DownloadStage = 'idle' | 'preparing' | 'bundling' | 'rendering' | 'downloading' | 'error';

const RENDER_SERVER = 'http://localhost:3001';

// ── 工具：文件 → base64 ────────────────────────────────────────────────────────
async function fileToBase64(file: File): Promise<{base64: string; mimeType: string}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const [header, base64] = dataUrl.split(',');
      const mimeType = header.match(/:(.*?);/)?.[1] ?? 'image/jpeg';
      resolve({base64, mimeType});
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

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

// ── 默认数据 ───────────────────────────────────────────────────────────────────
const defaultData: ProductVideoData = {
  name: '示例商品',
  tagline: '品质生活，从这里开始',
  painPoint: '还在为选择合适的产品而烦恼？',
  price: '¥299',
  originalPrice: '¥599',
  discount: '限时5折',
  brand: '品牌名',
  features: [
    {icon: '✨', title: '高品质材料', desc: '采用优质材料，耐用舒适'},
    {icon: '🎨', title: '精美设计', desc: '简约时尚，百搭风格'},
    {icon: '🚀', title: '卓越性能', desc: '超越期待的使用体验'},
  ],
  specs: [],
  soldCount: '128,000',
  rating: '4.9',
  stockLeft: '38',
  cta: '立即购买',
  ttsText: '上传商品图片并输入描述后点击生成视频',
};

export default function ProductApp() {
  const [prompt, setPrompt] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [videoData, setVideoData] = useState<ProductVideoData>(defaultData);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [stage, setStage] = useState<PipelineStage>('idle');
  const [error, setError] = useState<string | null>(null);
  const [config, setConfig] = useState<ProductConfig>(DEFAULT_PRODUCT_CONFIG);

  const [downloadStage, setDownloadStage] = useState<DownloadStage>('idle');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadElapsed, setDownloadElapsed] = useState(0);
  const downloadStartRef = useRef<number | null>(null);

  // 计时器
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

  // 清理预览 URL
  useEffect(() => {
    return () => {
      previewUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [previewUrls]);

  const [duration, setDuration] = useState(PRODUCT_DEFAULT_FRAMES);
  const isBusy = stage !== 'idle' && stage !== 'ready' && stage !== 'error';

  const compositionProps: ProductCompositionProps = useMemo(
    () => ({
      data: videoData,
      config,
      images: previewUrls,
      audioUrl: audioUrl ?? undefined,
      durationInFrames: duration,
      fps: 30,
    }),
    [videoData, config, previewUrls, audioUrl, duration],
  );

  // ── 处理图片上传 ─────────────────────────────────────────────────────────────
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 6); // 最多 6 张
    if (files.length === 0) return;

    // 清理旧预览
    previewUrls.forEach((u) => URL.revokeObjectURL(u));

    const urls = files.map((f) => URL.createObjectURL(f));
    setUploadedFiles(files);
    setPreviewUrls(urls);
  };

  const removeImage = (idx: number) => {
    URL.revokeObjectURL(previewUrls[idx]);
    setUploadedFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  // ── 生成视频 ─────────────────────────────────────────────────────────────────
  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setError(null);
    setStage('brain');
    try {
      const data = await callGeminiProduct(prompt);
      setVideoData(data);
      setStage('tts');
      const tts = await callGeminiTTS(data.ttsText);
      setAudioUrl(tts.audioUrl);
      const frames = calcDurationFrames(tts.durationSeconds);
      setDuration(frames);
      setStage('ready');
    } catch (err: any) {
      setStage('error');
      setError(err?.message ?? '生成失败');
    }
  };

  // ── 下载 MP4 ──────────────────────────────────────────────────────────────────
  const handleDownload = async () => {
    setDownloadStage('preparing');
    setDownloadError(null);
    try {
      // 转换音频
      let audioBase64: string | undefined;
      let audioMimeType: string | undefined;
      if (audioUrl?.startsWith('blob:')) {
        const result = await blobUrlToBase64(audioUrl);
        audioBase64 = result.base64;
        audioMimeType = result.mimeType;
      }

      // 转换图片（上传文件优先，否则用预览 blob）
      const imagesPayload: {base64: string; mimeType: string}[] = [];
      if (uploadedFiles.length > 0) {
        for (const file of uploadedFiles) {
          imagesPayload.push(await fileToBase64(file));
        }
      } else {
        for (const url of previewUrls) {
          imagesPayload.push(await blobUrlToBase64(url));
        }
      }

      const startRes = await fetch(`${RENDER_SERVER}/api/render/start`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          compositionId: 'product-demo',
          inputProps: {
            ...compositionProps,
            audioUrl: undefined,
            images: [],           // 图片 URL 由 server 重写
          },
          audioBase64,
          audioMimeType,
          imagesBase64: imagesPayload,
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
      link.download = 'product-video.mp4';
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
          <p className="eyebrow">AI · Remotion · 商品视频</p>
          <h1>商品介绍视频生成器</h1>
          <p className="sub">上传商品图片 + 输入描述，AI 生成专业宣传视频</p>

          {/* 图片上传区 */}
          <div
            style={{
              margin: '16px 0',
              padding: '20px',
              border: '2px dashed rgba(245, 158, 11, 0.3)',
              borderRadius: '12px',
              background: 'rgba(245, 158, 11, 0.04)',
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap'}}>
              <label
                style={{
                  padding: '10px 24px',
                  background: 'rgba(245,158,11,0.15)',
                  border: '1px solid rgba(245,158,11,0.4)',
                  borderRadius: '8px',
                  color: '#f59e0b',
                  cursor: 'pointer',
                  fontSize: '15px',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}
              >
                📷 上传图片（最多6张）
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  style={{display: 'none'}}
                  onChange={handleImageUpload}
                  disabled={isBusy}
                />
              </label>

              {/* 图片缩略图 */}
              {previewUrls.map((url, i) => (
                <div
                  key={i}
                  style={{position: 'relative', width: 72, height: 52, flexShrink: 0}}
                >
                  <img
                    src={url}
                    alt={`图片${i + 1}`}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      borderRadius: 8,
                      border: '2px solid rgba(245,158,11,0.4)',
                    }}
                  />
                  <button
                    onClick={() => removeImage(i)}
                    style={{
                      position: 'absolute',
                      top: -8,
                      right: -8,
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: '#ef4444',
                      border: 'none',
                      color: '#fff',
                      fontSize: 12,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 0,
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))}

              {previewUrls.length === 0 && (
                <span style={{color: '#475569', fontSize: 14}}>
                  未上传图片（视频将使用占位符）
                </span>
              )}
            </div>
          </div>

          <div className="actions">
            <input
              className="prompt"
              placeholder="输入商品描述，如：这是一款高端不锈钢保温杯，容量500ml，保温12小时..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={isBusy}
            />
            <button onClick={handleGenerate} disabled={isBusy || !prompt.trim()}>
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
        {/* 配色 */}
        <section className="panel config-panel">
          <div className="panel-header">
            <h3>🎨 视频配色</h3>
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
                强调色（价格/按钮）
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

        {/* 商品数据预览 */}
        <section className="panel scenes-panel">
          <div className="panel-header">
            <h3>📦 商品信息</h3>
          </div>
          <div className="script">
            <div style={{marginBottom: 10}}>
              <strong style={{color: config.primaryColor}}>商品名：</strong>
              <span style={{color: '#ccc'}}>{videoData.name}</span>
            </div>
            {videoData.brand && (
              <div style={{marginBottom: 10}}>
                <strong style={{color: config.primaryColor}}>品牌：</strong>
                <span style={{color: '#ccc'}}>{videoData.brand}</span>
              </div>
            )}
            <div style={{marginBottom: 10}}>
              <strong style={{color: config.primaryColor}}>标语：</strong>
              <span style={{color: '#ccc'}}>{videoData.tagline}</span>
            </div>
            {videoData.painPoint && (
              <div style={{marginBottom: 10}}>
                <strong style={{color: config.primaryColor}}>痛点：</strong>
                <span style={{color: '#ccc'}}>{videoData.painPoint}</span>
              </div>
            )}
            {videoData.price && (
              <div style={{marginBottom: 10}}>
                <strong style={{color: config.primaryColor}}>价格：</strong>
                <span style={{color: config.accentColor, fontWeight: 700}}>{videoData.price}</span>
                {videoData.originalPrice && (
                  <span style={{color: '#64748b', textDecoration: 'line-through', marginLeft: 8, fontSize: 13}}>
                    {videoData.originalPrice}
                  </span>
                )}
                {videoData.discount && (
                  <span style={{
                    marginLeft: 8, fontSize: 12, background: config.accentColor,
                    color: '#fff', padding: '2px 8px', borderRadius: 4,
                  }}>{videoData.discount}</span>
                )}
              </div>
            )}
            <div style={{marginBottom: 8, borderTop: '1px solid #1e293b', paddingTop: 10}}>
              <strong style={{color: config.primaryColor}}>卖点：</strong>
            </div>
            {videoData.features.map((f, i) => (
              <div key={i} style={{marginBottom: 6, paddingLeft: 12, fontSize: 14}}>
                <span style={{marginRight: 8}}>{f.icon}</span>
                <strong style={{color: '#e2e8f0'}}>{f.title}</strong>
                <span style={{color: '#64748b', marginLeft: 8}}>{f.desc}</span>
              </div>
            ))}
            {(videoData.specs ?? []).length > 0 && (
              <>
                <div style={{marginTop: 10, borderTop: '1px solid #1e293b', paddingTop: 10}}>
                  <strong style={{color: config.primaryColor}}>规格：</strong>
                </div>
                {videoData.specs!.map((s, i) => (
                  <div key={i} style={{marginBottom: 4, paddingLeft: 12, fontSize: 14}}>
                    <span style={{color: '#64748b'}}>{s.label}：</span>
                    <span style={{color: '#ccc'}}>{s.value}</span>
                  </div>
                ))}
              </>
            )}
            {(videoData.soldCount || videoData.rating || videoData.stockLeft) && (
              <div style={{marginTop: 10, borderTop: '1px solid #1e293b', paddingTop: 10, display: 'flex', gap: 16, fontSize: 13}}>
                {videoData.soldCount && <span style={{color: '#94a3b8'}}>已售 <strong style={{color: config.primaryColor}}>{videoData.soldCount}</strong></span>}
                {videoData.rating && <span style={{color: '#94a3b8'}}>评分 <strong style={{color: '#22c55e'}}>{videoData.rating}</strong></span>}
                {videoData.stockLeft && <span style={{color: '#94a3b8'}}>剩余 <strong style={{color: config.accentColor}}>{videoData.stockLeft}件</strong></span>}
              </div>
            )}
          </div>
        </section>

        {/* 播放器 */}
        <section className="panel player-panel">
          <div className="panel-header">
            <h3>🎥 视频预览</h3>
            <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
              <span className="tag">1920x1080 · 30fps · {Math.round(duration / 30)}s</span>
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
              component={ProductComposition}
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
