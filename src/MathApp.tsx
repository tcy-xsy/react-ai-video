import {useEffect, useMemo, useRef, useState} from 'react';
import {Player} from '@remotion/player';
import {MathTeachingComposition, type MathTeachingProps} from './composition/MathTeachingComposition';
import {callGeminiMath, callGeminiTTS, callGeminiImage, type MathBrainResult} from './services/api';
import {calcDurationFrames} from './utils/timeline';
import {DEFAULT_MATH_CONFIG, type MathTeachingConfig, type MathProblem} from './types/math';

type PipelineStage = 'idle' | 'brain' | 'tts' | 'image' | 'ready' | 'error';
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

export default function MathApp() {
  const [prompt, setPrompt] = useState('生成一道一年级加法题：小明有 3 个苹果，妈妈又给了他 2 个，一共有几个？');
  const [problem, setProblem] = useState<MathProblem | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [stage, setStage] = useState<PipelineStage>('idle');
  const [error, setError] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(450); // 默认 15 秒
  const [config, setConfig] = useState<MathTeachingConfig>(DEFAULT_MATH_CONFIG);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showConfig, setShowConfig] = useState(true);
  const [enableAIImages, setEnableAIImages] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<{prompt: string; url: string} | null>(null);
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

  const compositionProps: MathTeachingProps | null = useMemo(() => {
    if (!problem) return null;
    return {
      problem,
      audioUrl: audioUrl ?? undefined,
      durationInFrames: duration,
      fps: 30,
      config,
    };
  }, [problem, audioUrl, duration, config]);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setError(null);
    setStage('brain');
    try {
      console.log('开始生成 - Brain 阶段');
      const brain = await callGeminiMath(prompt);
      console.log('Brain 结果:', brain);
      setProblem(brain.problem);
      setStage('tts');

      console.log('开始生成 - TTS 阶段');
      const tts = await callGeminiTTS(brain.ttsText);
      console.log('TTS 结果:', tts);
      setAudioUrl(tts.audioUrl);
      const frames = calcDurationFrames(tts.durationSeconds);
      console.log('计算的帧数:', frames);
      setDuration(frames);

      // 生成图片（只在开启AI图片功能且有imagePrompt时）
      if (enableAIImages && brain.problem.imagePrompt) {
        setStage('image');
        try {
          console.log('开始生成图片:', brain.problem.imagePrompt);
          const image = await callGeminiImage(brain.problem.imagePrompt);
          brain.problem.imageUrl = image.imageUrl;
          // 更新problem状态以包含图片URL
          setProblem({...brain.problem});
          setGeneratedImage({
            prompt: brain.problem.imagePrompt,
            url: image.imageUrl,
          });
          console.log('图片生成成功');
        } catch (imgErr) {
          console.warn('图片生成失败:', imgErr);
        }
      }

      setStage('ready');
      console.log('全部完成！');
    } catch (err: any) {
      console.error('生成过程出错:', err);
      setStage('error');
      setError(err?.message ?? '生成失败');
    }
  };

  const handleDownload = async () => {
    if (!compositionProps) return;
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
          compositionId: 'math-teaching',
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
            <p className="eyebrow">AI · Remotion · 小学数学</p>
            <h1>🎓 小学数学教学视频生成器</h1>
            <p className="sub">AI 生成数学题目 + 步骤分解 + 动画演示 + 语音讲解</p>
            <div className="actions">
              <input
                className="prompt"
                placeholder="输入数学题目描述，如：二年级乘法，3 个小朋友每人 4 个糖果"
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
              <h3>🎨 视觉配置</h3>
              <button className="ghost-sm" onClick={() => setShowConfig(false)}>
                隐藏
              </button>
            </div>
            <div className="config-grid">
              <div className="config-item">
                <label>
                  🎯 主色调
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
                <label>
                  🎨 背景色
                  <input
                    type="color"
                    value={config.backgroundColor}
                    onChange={(e) => setConfig({...config, backgroundColor: e.target.value})}
                  />
                  <span>{config.backgroundColor}</span>
                </label>
              </div>
              <div className="config-item">
                <label>
                  🔢 计数速度
                  <input
                    type="range"
                    min="5"
                    max="30"
                    value={config.countingSpeed}
                    onChange={(e) => setConfig({...config, countingSpeed: Number(e.target.value)})}
                  />
                  <span>{config.countingSpeed} 帧/个</span>
                </label>
              </div>
              <div className="config-item">
                <label>
                  📏 题目字号
                  <input
                    type="range"
                    min="32"
                    max="72"
                    value={config.questionFontSize}
                    onChange={(e) => setConfig({...config, questionFontSize: Number(e.target.value)})}
                  />
                  <span>{config.questionFontSize}px</span>
                </label>
              </div>
              <div className="config-item">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={config.showStepNumbers}
                    onChange={(e) => setConfig({...config, showStepNumbers: e.target.checked})}
                  />
                  显示步骤编号
                </label>
              </div>
              <div className="config-item">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={config.useEmojis}
                    onChange={(e) => setConfig({...config, useEmojis: e.target.checked})}
                  />
                  使用 Emoji 图标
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
                  onClick={() => setConfig(DEFAULT_MATH_CONFIG)}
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
            🎨 显示配置
          </button>
        )}

        {!isFullscreen && problem && (
          <section className="panel scenes-panel">
            <div className="panel-header">
              <h3>📝 题目详情</h3>
              <span className="tag">{problem.steps.length} 个步骤</span>
            </div>
            <div className="script">
              <div style={{marginBottom: '16px', paddingBottom: '16px', borderBottom: '1px solid #333'}}>
                <h4 style={{margin: '0 0 8px 0', color: config.accentColor}}>{problem.title}</h4>
                <p style={{fontSize: '16px', marginBottom: '12px'}}>{problem.question}</p>
                <p style={{fontSize: '14px', color: '#999'}}>
                  类型: {problem.type} | 年级: {problem.grade}
                </p>
              </div>
              {problem.steps.map((step, idx) => (
                <div key={idx} style={{marginBottom: '12px', paddingLeft: '16px', borderLeft: `3px solid ${config.accentColor}`}}>
                  <p style={{margin: '4px 0', fontWeight: 600}}>
                    步骤 {idx + 1}: {step.description}
                  </p>
                  {step.expression && (
                    <p style={{margin: '4px 0', fontSize: '14px', color: '#999'}}>{step.expression}</p>
                  )}
                </div>
              ))}
              <div style={{marginTop: '16px', padding: '12px', background: config.accentColor + '20', borderRadius: '8px'}}>
                <strong>答案：</strong>{problem.answer}
              </div>
            </div>
          </section>
        )}

        {!isFullscreen && generatedImage && (
          <section className="panel images-panel">
            <div className="panel-header">
              <h3>🖼️ AI 生成图片</h3>
            </div>
            <div className="image-gallery">
              <div className="image-card">
                <img src={generatedImage.url} alt={generatedImage.prompt} loading="lazy" />
                <div className="image-overlay">
                  <p>{generatedImage.prompt}</p>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className={isFullscreen ? 'panel-fullscreen' : 'panel player-panel'}>
          <div className="panel-header">
            <h3>🎥 视频预览</h3>
            <div style={{display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap'}}>
              <span className="tag">1920x1080 · 30fps</span>
              {stage === 'ready' && compositionProps && (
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
            {compositionProps ? (
              <Player
                component={MathTeachingComposition}
                durationInFrames={compositionProps.durationInFrames}
                fps={compositionProps.fps}
                compositionWidth={1920}
                compositionHeight={1080}
                controls
                inputProps={compositionProps}
                style={{width: '100%', height: '100%'}}
              />
            ) : (
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#999'}}>
                等待生成视频...
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
