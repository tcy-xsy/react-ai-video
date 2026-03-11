import {useEffect, useMemo, useRef, useState} from 'react';
import {Player} from '@remotion/player';
import {TechShareComposition, type TechShareProps} from './composition/TechShareComposition';
import {callGeminiBrain, callGeminiTTS, callGeminiImage, type TechScene} from './services/api';
import {calcDurationFrames} from './utils/timeline';
import {defaultPrompt} from './constants';
import {DEFAULT_CONFIG, type VideoConfig} from './types/config';

type PipelineStage = 'idle' | 'brain' | 'tts' | 'image' | 'ready' | 'rendering' | 'error';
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

export default function App() {
  const [prompt, setPrompt] = useState(defaultPrompt);
  const [title, setTitle] = useState<string>('前端技术分享');
  const [scenes, setScenes] = useState<TechScene[]>([]);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [generatedImages, setGeneratedImages] = useState<{prompt: string; url: string}[]>([]);
  const [stage, setStage] = useState<PipelineStage>('idle');
  const [error, setError] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(270); // 默认 9 秒
  const [config, setConfig] = useState<VideoConfig>(DEFAULT_CONFIG);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showConfig, setShowConfig] = useState(true);
  const [enableAIImages, setEnableAIImages] = useState(false);
  const [downloadStage, setDownloadStage] = useState<DownloadStage>('idle');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [, setDownloadDetail] = useState<string>('');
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
  const compositionProps: TechShareProps = useMemo(
    () => ({
      title,
      scenes,
      audioUrl: audioUrl ?? undefined,
      durationInFrames: duration,
      fps: 30,
      config,
    }),
    [audioUrl, scenes, title, duration, config],
  );

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setError(null);
    setStage('brain');
    try {
      console.log('开始生成 - Brain 阶段');
      const brain = await callGeminiBrain(prompt);
      console.log('Brain 结果:', brain);
      setTitle(brain.title);
      setScenes(brain.scenes);
      setStage('tts');

      console.log('开始生成 - TTS 阶段');
      const tts = await callGeminiTTS(brain.ttsText);
      console.log('TTS 结果:', tts);
      console.log('音频时长(秒):', tts.durationSeconds);
      setAudioUrl(tts.audioUrl);
      const frames = calcDurationFrames(tts.durationSeconds);
      console.log('计算的帧数:', frames);
      setDuration(frames);

      // 生成图片（只在开启AI图片功能时）
      if (enableAIImages) {
        setStage('image');
        console.log('开始生成 - Image 阶段');
        const images: {prompt: string; url: string}[] = [];

        for (const scene of brain.scenes) {
          if (scene.imagePrompt) {
            try {
              console.log('生成图片:', scene.imagePrompt);
              const image = await callGeminiImage(scene.imagePrompt);
              // 将图片URL关联到场景对象
              scene.imageUrl = image.imageUrl;
              images.push({
                prompt: scene.imagePrompt,
                url: image.imageUrl,
              });
              console.log('图片生成成功');
            } catch (imgErr) {
              console.warn('图片生成失败:', imgErr);
              // 继续生成其他图片
            }
          }
        }

        setGeneratedImages(images);
        console.log('共生成', images.length, '张图片');
      }

      setStage('ready');
      console.log('全部完成！');
    } catch (err: any) {
      console.error('生成过程出错:', err);
      console.error('错误堆栈:', err?.stack);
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
          compositionId: 'tech-share',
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
          const data = JSON.parse(e.data);
          if (data.status === 'bundling') {
            if (data.detail) setDownloadDetail(data.detail);
          } else if (data.status === 'rendering') {
            setDownloadStage('rendering');
            setDownloadProgress(data.progress ?? 0);
          } else if (data.status === 'done') {
            sse.close();
            resolve();
          } else if (data.status === 'error') {
            sse.close();
            reject(new Error(data.error));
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
      link.download = 'video.mp4';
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
      {!isFullscreen && (
        <header className="hero">
          <div>
            <p className="eyebrow">AI · Remotion · Browser Render</p>
            <h1>前端技术分享视频生成器</h1>
            <p className="sub">
              AI 生成技术分享脚本 + 代码展示 + 语音讲解，Remotion 实时渲染专业视频
            </p>
            <div className="actions">
              <input
                className="prompt"
                placeholder="输入技术主题，如：React Hooks 使用指南"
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
      )}

      <main className={isFullscreen ? 'content-fullscreen' : 'content'}>
        {!isFullscreen && showConfig && (
          <section className="panel config-panel">
            <div className="panel-header">
              <h3>⚙️ 实时配置</h3>
              <button className="ghost-sm" onClick={() => setShowConfig(false)}>
                隐藏
              </button>
            </div>
            <div className="config-grid">
              <div className="config-item">
                <label>
                  ⌨️ 打字速度
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={config.typingSpeed}
                    onChange={(e) => setConfig({...config, typingSpeed: Number(e.target.value)})}
                  />
                  <span>{config.typingSpeed} 字符/帧</span>
                </label>
              </div>
              <div className="config-item">
                <label>
                  🎬 场景切换速度
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.1"
                    value={config.sceneTransitionSpeed}
                    onChange={(e) => setConfig({...config, sceneTransitionSpeed: Number(e.target.value)})}
                  />
                  <span>{config.sceneTransitionSpeed}x</span>
                </label>
              </div>
              <div className="config-item">
                <label>
                  📝 代码字体大小
                  <input
                    type="range"
                    min="14"
                    max="32"
                    value={config.codeFontSize}
                    onChange={(e) => setConfig({...config, codeFontSize: Number(e.target.value)})}
                  />
                  <span>{config.codeFontSize}px</span>
                </label>
              </div>
              <div className="config-item">
                <label>
                  🎨 主色调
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
                  ✨ 强调色
                  <input
                    type="color"
                    value={config.accentColor}
                    onChange={(e) => setConfig({...config, accentColor: e.target.value})}
                  />
                  <span>{config.accentColor}</span>
                </label>
              </div>
              <div className="config-item">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={config.showLineNumbers}
                    onChange={(e) => setConfig({...config, showLineNumbers: e.target.checked})}
                  />
                  显示代码行号
                </label>
              </div>
              <div className="config-item">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={config.enableAnimations}
                    onChange={(e) => setConfig({...config, enableAnimations: e.target.checked})}
                  />
                  启用动画效果
                </label>
              </div>
              <div className="config-item">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={enableAIImages}
                    onChange={(e) => setEnableAIImages(e.target.checked)}
                  />
                  🖼️ 启用AI图片生成
                </label>
              </div>
              <div className="config-item">
                <button
                  className="ghost-sm"
                  onClick={() => setConfig(DEFAULT_CONFIG)}
                  style={{width: '100%'}}
                >
                  🔄 恢复默认
                </button>
              </div>
            </div>
          </section>
        )}

        {!isFullscreen && !showConfig && (
          <button className="show-config-btn" onClick={() => setShowConfig(true)}>
            ⚙️ 显示配置
          </button>
        )}

        {!isFullscreen && (
          <section className="panel scenes-panel">
            <div className="panel-header">
              <h3>📝 场景列表</h3>
              <span className="tag">{scenes.length} 个场景</span>
            </div>
            <div className="script">
              {scenes.length > 0 ? (
                scenes.map((scene, idx) => (
                  <div key={idx} style={{marginBottom: '16px', paddingBottom: '16px', borderBottom: '1px solid #333'}}>
                    <h4 style={{margin: '0 0 8px 0', color: config.accentColor}}>
                      {idx + 1}. {scene.title}
                    </h4>
                    <p style={{margin: '0 0 8px 0', fontSize: '14px', color: '#999'}}>
                      {scene.explanation}
                    </p>
                    {scene.code && (
                      <pre style={{fontSize: '12px', background: '#1e1e1e', padding: '8px', borderRadius: '4px', overflow: 'auto'}}>
                        {scene.code.split('\n').slice(0, 3).join('\n')}
                        {scene.code.split('\n').length > 3 && '\n...'}
                      </pre>
                    )}
                  </div>
                ))
              ) : (
                <p>等待生成场景...</p>
              )}
            </div>
          </section>
        )}

        {!isFullscreen && generatedImages.length > 0 && (
          <section className="panel images-panel">
            <div className="panel-header">
              <h3>🖼️ AI 生成图片</h3>
              <span className="tag">{generatedImages.length} 张</span>
            </div>
            <div className="image-gallery">
              {generatedImages.map((img, idx) => (
                <div key={idx} className="image-card">
                  <img src={img.url} alt={img.prompt} loading="lazy" />
                  <div className="image-overlay">
                    <p>{img.prompt}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className={isFullscreen ? 'panel-fullscreen' : 'panel player-panel'}>
          <div className="panel-header">
            <h3>🎥 视频预览</h3>
            <div style={{display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap'}}>
              <span className="tag">1920x1080 · 30fps</span>
              {stage === 'ready' && (
                <button
                  className="ghost-sm"
                  onClick={handleDownload}
                  disabled={downloadStage !== 'idle' && downloadStage !== 'error'}
                >
                  {downloadStage === 'idle' && '⬇️ 下载 MP4'}
                  {downloadStage === 'preparing' && '准备中...'}
                  {downloadStage === 'bundling' && `加载合成中 (${downloadElapsed}s)`}
                  {downloadStage === 'rendering' && `渲染 ${downloadProgress}% (${downloadElapsed}s)`}
                  {downloadStage === 'downloading' && '下载中...'}
                  {downloadStage === 'error' && '⬇️ 重试下载'}
                </button>
              )}
              <button className="ghost-sm" onClick={() => setIsFullscreen(!isFullscreen)}>
                {isFullscreen ? '🗗 退出全屏' : '⛶ 全屏'}
              </button>
            </div>
          </div>
          {downloadError && (
            <p style={{margin: '0 0 8px', fontSize: '12px', color: '#f87171'}}>⚠️ {downloadError}</p>
          )}
          <div className={isFullscreen ? 'player-shell-fullscreen' : 'player-shell'}>
            <Player
              component={TechShareComposition}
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
