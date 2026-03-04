import React, {useMemo} from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {CodeBlock} from './CodeBlock';
import type {TechScene} from '../services/api';
import type {VideoConfig} from '../types/config';
import {DEFAULT_CONFIG} from '../types/config';

export type TechShareProps = {
  title: string;
  scenes: TechScene[];
  audioUrl?: string;
  durationInFrames: number;
  fps: number;
  config?: VideoConfig;
};

type SceneSegment = {
  scene: TechScene;
  startFrame: number;
  durationInFrames: number;
};

export const TechShareComposition: React.FC<TechShareProps> = ({
  title,
  scenes,
  audioUrl,
  durationInFrames,
  config = DEFAULT_CONFIG,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();

  // 构建场景时间轴
  const segments = useMemo(() => buildSceneSegments(scenes, durationInFrames, fps), [scenes, durationInFrames, fps]);

  const progress = Math.min(1, frame / durationInFrames);

  return (
    <AbsoluteFill
      style={{
        width,
        height,
        backgroundColor: '#0a0a0a',
        overflow: 'hidden',
        fontFamily: 'Inter, -apple-system, sans-serif',
        color: '#e2e8f0',
      }}
    >
      {/* 背景网格 */}
      <BackgroundGrid frame={frame} />

      {/* 片头标题 */}
      {frame < fps * 2 && <OpeningTitle title={title} frame={frame} fps={fps} config={config} />}

      {/* 场景内容 */}
      <AbsoluteFill style={{padding: 80, paddingTop: 120}}>
        {segments.map((segment, idx) => (
          <Sequence key={idx} from={segment.startFrame} durationInFrames={segment.durationInFrames}>
            <SceneContent segment={segment} fps={fps} config={config} />
          </Sequence>
        ))}
      </AbsoluteFill>

      {/* 进度条 */}
      <ProgressBar progress={progress} config={config} />

      {/* 音频 */}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
};

// 片头标题组件
const OpeningTitle: React.FC<{title: string; frame: number; fps: number; config: VideoConfig}> = ({
  title,
  frame,
  fps,
  config,
}) => {
  const entrance = config.enableAnimations
    ? spring({frame, fps, config: {damping: 15}})
    : 1;
  const exit = config.enableAnimations
    ? spring({frame: frame - fps * 1.5, fps, config: {damping: 20}})
    : 0;

  const opacity = interpolate(entrance - exit, [0, 1], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const scale = config.enableAnimations ? interpolate(entrance, [0, 1], [0.9, 1]) : 1;

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundImage: `linear-gradient(135deg, ${config.primaryColor} 0%, #764ba2 100%)`,
        opacity,
      }}
    >
      <h1
        style={{
          fontSize: 72,
          fontWeight: 900,
          margin: 0,
          textAlign: 'center',
          color: '#fff',
          transform: `scale(${scale})`,
          textShadow: '0 10px 40px rgba(0,0,0,0.3)',
        }}
      >
        {title}
      </h1>
    </AbsoluteFill>
  );
};

// 背景网格
const BackgroundGrid: React.FC<{frame: number}> = ({frame}) => {
  const offset = (frame * 0.5) % 40;

  return (
    <AbsoluteFill>
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="rgba(255,255,255,0.03)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" x={offset} y={offset} />
      </svg>
    </AbsoluteFill>
  );
};

// 单个场景内容
const SceneContent: React.FC<{segment: SceneSegment; fps: number; config: VideoConfig}> = ({segment, fps, config}) => {
  const frame = useCurrentFrame();
  const {scene} = segment;

  // 入场动画
  const entrance = config.enableAnimations
    ? spring({frame, fps, config: {damping: 20 * (1 / config.sceneTransitionSpeed)}})
    : 1;
  const opacity = config.enableAnimations ? interpolate(entrance, [0, 1], [0, 1]) : 1;
  const slideY = config.enableAnimations ? interpolate(entrance, [0, 1], [30, 0]) : 0;

  return (
    <div
      style={{
        opacity,
        transform: `translateY(${slideY}px)`,
        display: 'flex',
        flexDirection: scene.imageUrl ? 'row' : 'column',
        gap: 40,
        height: '100%',
      }}
    >
      {/* 左侧内容区域 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 40,
          flex: scene.imageUrl ? 1 : undefined,
        }}
      >
        {/* 场景标题 */}
        <h2
          style={{
            fontSize: config.titleFontSize,
            fontWeight: 800,
            margin: 0,
            color: '#fff',
            backgroundImage: `linear-gradient(90deg, ${config.accentColor}, ${config.primaryColor})`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}
        >
          {scene.title}
        </h2>

        {/* 代码展示 */}
        {scene.code && (
          <CodeBlock
            code={scene.code}
            language={scene.language || 'typescript'}
            highlightLines={scene.highlightLines}
            startFrame={fps * 0.5}
            typingSpeed={config.typingSpeed}
            fontSize={config.codeFontSize}
            showLineNumbers={config.showLineNumbers}
            accentColor={config.accentColor}
          />
        )}

        {/* 讲解文字 */}
        <p
          style={{
            fontSize: config.explanationFontSize,
            lineHeight: 1.6,
            margin: 0,
            color: '#cbd5e0',
            maxWidth: scene.code ? '80%' : '100%',
          }}
        >
          {scene.explanation}
        </p>
      </div>

      {/* AI生成的图片 */}
      {scene.imageUrl && (
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <img
            src={scene.imageUrl}
            alt={scene.title}
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              borderRadius: 16,
              boxShadow: `0 20px 60px rgba(0,0,0,0.4), 0 0 0 1px ${config.accentColor}33`,
              objectFit: 'contain',
            }}
          />
        </div>
      )}
    </div>
  );
};

// 进度条
const ProgressBar: React.FC<{progress: number; config: VideoConfig}> = ({progress, config}) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: 8,
      background: 'rgba(255,255,255,0.05)',
    }}
  >
    <div
      style={{
        width: `${progress * 100}%`,
        height: '100%',
        backgroundImage: `linear-gradient(90deg, ${config.accentColor}, ${config.primaryColor})`,
        boxShadow: `0 0 20px ${config.accentColor}99`,
        transition: 'width 0.1s',
      }}
    />
  </div>
);

// 构建场景时间轴
const buildSceneSegments = (scenes: TechScene[], totalFrames: number, fps: number): SceneSegment[] => {
  console.log('构建技术分享场景时间轴');
  console.log('场景数量:', scenes.length, '总帧数:', totalFrames);

  // 片头占 2 秒
  const openingDuration = fps * 2;
  const contentFrames = totalFrames - openingDuration;

  // 平均分配时间给各场景
  const minDuration = fps * 3; // 每个场景最少 3 秒
  const baseDuration = Math.max(minDuration, Math.floor(contentFrames / scenes.length));

  let cursor = openingDuration;
  const segments: SceneSegment[] = scenes.map((scene, idx) => {
    const isLast = idx === scenes.length - 1;
    const duration = isLast ? Math.max(minDuration, totalFrames - cursor) : baseDuration;

    const segment: SceneSegment = {
      scene,
      startFrame: cursor,
      durationInFrames: duration,
    };

    console.log(`场景 ${idx}: ${scene.title}`, {
      startFrame: cursor,
      duration,
      endFrame: cursor + duration,
    });

    cursor += duration;
    return segment;
  });

  return segments;
};
