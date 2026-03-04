import React, {useMemo} from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export type CompositionProps = {
  title: string;
  audioUrl?: string;
  backgroundUrl?: string;
  durationInFrames: number;
  fps: number;
};

type Segment = {
  text: string;
  startFrame: number;
  durationInFrames: number;
};

export const StudioComposition: React.FC<CompositionProps> = ({
  title,
  audioUrl,
  backgroundUrl,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();

  const scale = interpolate(frame, [0, fps * 2], [1.08, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const overlayOpacity = interpolate(frame, [0, fps], [0, 0.3], {extrapolateRight: 'clamp'});

  const segments = useMemo(() => {
    console.log('构建场景片段 - 剧本:', title);
    console.log('总帧数:', durationInFrames, 'fps:', fps);
    const result = buildSegments(title, durationInFrames, fps);
    console.log('生成的片段:', result);
    return result;
  }, [title, durationInFrames, fps]);

  const progress = Math.min(1, frame / durationInFrames);

  return (
    <AbsoluteFill
      style={{
        width,
        height,
        backgroundColor: '#0f172a',
        overflow: 'hidden',
        fontFamily: 'Inter, -apple-system, sans-serif',
        color: '#e2e8f0',
      }}
    >
      <Img
        src={backgroundUrl ?? staticFile('fallback.jpg')}
        style={{
          position: 'absolute',
          inset: 0,
          objectFit: 'cover',
          transform: `scale(${scale})`,
          filter: 'brightness(0.8) blur(0px)',
        }}
      />

      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 30% 30%, rgba(94,234,212,0.15), transparent 40%), rgba(15,23,42,${overlayOpacity})`,
        }}
      />

      <AbsoluteFill style={{padding: 96, display: 'flex', flexDirection: 'column', gap: 32}}>
        <TopBadge frame={frame} fps={fps} />

        <div style={{display: 'flex', flexDirection: 'column', gap: 18, maxWidth: '72%'}}>
          {segments.map((segment, idx) => (
            <Sequence key={idx} from={segment.startFrame} durationInFrames={segment.durationInFrames}>
              <SentenceCard segment={segment} fps={fps} />
            </Sequence>
          ))}
        </div>
      </AbsoluteFill>

      <ProgressBar progress={progress} />

      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
};

const TopBadge: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  const bounce = spring({fps, frame, config: {damping: 8, mass: 0.6}});
  return (
    <div
      style={{
        display: 'inline-flex',
        alignSelf: 'flex-start',
        padding: '9px 16px',
        borderRadius: 999,
        background: 'rgba(15,23,42,0.7)',
        color: '#a5b4fc',
        border: '1px solid rgba(255,255,255,0.08)',
        fontSize: 18,
        letterSpacing: 0.4,
        transform: `translateY(${(1 - bounce) * 10}px)`,
        boxShadow: '0 16px 40px rgba(0,0,0,0.4)',
      }}
    >
      AI Studio · Remotion · Gemini
    </div>
  );
};

const SentenceCard: React.FC<{segment: Segment; fps: number}> = ({segment, fps}) => {
  const frame = useCurrentFrame();
  const relative = Math.max(0, frame - segment.startFrame);
  const appear = spring({frame: relative, fps, config: {damping: 12, stiffness: 120}});
  const words = useMemo(() => splitWords(segment.text), [segment.text]);
  const highlightIndex = Math.floor((relative / segment.durationInFrames) * words.length);

  return (
    <div
      style={{
        padding: 20,
        borderRadius: 18,
        background: 'rgba(15,23,42,0.65)',
        border: '1px solid rgba(255,255,255,0.08)',
        backdropFilter: 'blur(6px)',
        transform: `translateY(${(1 - appear) * 18}px)`,
        opacity: appear,
        boxShadow: '0 30px 80px rgba(0,0,0,0.35)',
      }}
    >
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10}}>
        <span style={{fontSize: 14, color: '#94a3b8'}}>场景 · {segment.startFrame / fps}s</span>
        <span
          style={{
            padding: '6px 10px',
            borderRadius: 999,
            background: 'linear-gradient(120deg,#22d3ee55,#a855f755)',
            color: '#e0f2fe',
            fontSize: 12,
          }}
        >
          动态字幕 + 节奏
        </span>
      </div>
      <p style={{margin: 0, fontSize: 30, lineHeight: 1.3, color: '#e2e8f0'}}>
        {words.map((w, idx) => (
          <span
            key={idx}
            style={{
              marginRight: 10,
              padding: '4px 6px',
              borderRadius: 8,
              background: idx <= highlightIndex ? 'rgba(34,211,238,0.15)' : 'transparent',
              color: idx <= highlightIndex ? '#e0f2fe' : '#cbd5f5',
              transition: 'background 0.2s',
              boxShadow: idx === highlightIndex ? '0 8px 24px rgba(34,211,238,0.35)' : undefined,
            }}
          >
            {w}
          </span>
        ))}
      </p>
    </div>
  );
};

const ProgressBar: React.FC<{progress: number}> = ({progress}) => (
  <div
    style={{
      position: 'absolute',
      left: 96,
      right: 96,
      bottom: 48,
      height: 10,
      borderRadius: 999,
      background: 'rgba(255,255,255,0.08)',
      overflow: 'hidden',
      border: '1px solid rgba(255,255,255,0.08)',
    }}
  >
    <div
      style={{
        width: `${progress * 100}%`,
        height: '100%',
        background: 'linear-gradient(120deg,#22d3ee,#a855f7)',
        boxShadow: '0 0 20px rgba(168,85,247,0.6)',
        transition: 'width 0.2s',
      }}
    />
  </div>
);

const splitWords = (text: string) => {
  const bySpace = text.split(/\s+/).filter(Boolean);
  if (bySpace.length > 1) return bySpace;
  return text.split('').filter(Boolean);
};

const buildSegments = (script: string, totalFrames: number, fps: number): Segment[] => {
  console.log('buildSegments 输入 - script:', script);
  console.log('buildSegments 输入 - totalFrames:', totalFrames, 'fps:', fps);

  // 按标点符号分句
  const raw = script
    .split(/(?<=[。！？!?；;])/)
    .map((s) => s.trim())
    .filter(Boolean);

  console.log('分句结果:', raw);

  const sentences = raw.length > 0 ? raw : [script];
  const minDuration = fps * 2; // 最少 2 秒
  const base = Math.max(minDuration, Math.floor(totalFrames / sentences.length));

  console.log('句子数量:', sentences.length, '每个片段基础时长(帧):', base);

  let cursor = 0;
  const segments: Segment[] = sentences.map((text, idx) => {
    const isLast = idx === sentences.length - 1;
    // 最后一个片段填满剩余时间，其他片段使用 base
    const duration = isLast ? Math.max(minDuration, totalFrames - cursor) : base;
    const seg: Segment = {text, startFrame: cursor, durationInFrames: duration};

    console.log(`片段 ${idx}:`, {
      text: text.substring(0, 20) + '...',
      startFrame: cursor,
      duration,
      endFrame: cursor + duration,
    });

    cursor += duration; // 修复：使用实际的 duration 而不是 base
    return seg;
  });

  console.log('buildSegments 输出:', segments.length, '个片段');
  return segments;
};
