import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import type {MathProblem, MathTeachingConfig, MathStep} from '../types/math';
import {DEFAULT_MATH_CONFIG} from '../types/math';
import {
  BigNumber,
  CountingAnimation,
  GroupingAnimation,
  MathExpression,
  StepIndicator,
} from './MathAnimations';

export type MathTeachingProps = {
  problem: MathProblem;
  audioUrl?: string;
  durationInFrames: number;
  fps: number;
  config?: MathTeachingConfig;
};

type StepSegment = {
  step: MathStep;
  stepNumber: number;
  startFrame: number;
  durationInFrames: number;
};

export const MathTeachingComposition: React.FC<MathTeachingProps> = ({
  problem,
  audioUrl,
  durationInFrames,
  config = DEFAULT_MATH_CONFIG,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();

  // 构建步骤时间轴
  const segments = useMemo(() => buildStepSegments(problem, durationInFrames, fps), [problem, durationInFrames, fps]);

  const progress = Math.min(1, frame / durationInFrames);

  return (
    <AbsoluteFill
      style={{
        width,
        height,
        backgroundColor: config.backgroundColor,
        overflow: 'hidden',
        fontFamily: '"Comic Sans MS", "Arial Rounded MT Bold", cursive, sans-serif',
      }}
    >
      {/* 装饰背景 */}
      <DecorativeBackground />

      {/* 片头 - 显示题目 */}
      {frame < fps * 3 && <OpeningQuestion problem={problem} frame={frame} fps={fps} config={config} />}

      {/* AI生成的配图（背景装饰） */}
      {problem.imageUrl && frame >= fps * 3 && (
        <AbsoluteFill
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'flex-end',
            padding: 40,
            pointerEvents: 'none',
          }}
        >
          <img
            src={problem.imageUrl}
            alt={problem.title}
            style={{
              width: 400,
              height: 400,
              objectFit: 'contain',
              opacity: 0.25,
              filter: 'blur(2px)',
            }}
          />
        </AbsoluteFill>
      )}

      {/* 解题步骤 */}
      <AbsoluteFill style={{padding: 60, paddingTop: fps * 3 > frame ? height : 100}}>
        {segments.map((segment, idx) => (
          <Sequence key={idx} from={segment.startFrame} durationInFrames={segment.durationInFrames}>
            <StepScene segment={segment} fps={fps} config={config} problem={problem} />
          </Sequence>
        ))}
      </AbsoluteFill>

      {/* 底部进度指示 */}
      <ProgressDots total={problem.steps.length + 1} current={Math.floor((progress * (problem.steps.length + 1)))} />

      {/* 音频 */}
      {audioUrl && <Audio src={audioUrl} />}
    </AbsoluteFill>
  );
};

// 装饰背景
const DecorativeBackground: React.FC = () => {
  return (
    <AbsoluteFill style={{opacity: 0.3}}>
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="dots" width="60" height="60" patternUnits="userSpaceOnUse">
            <circle cx="30" cy="30" r="3" fill="#4ecdc4" opacity="0.4" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dots)" />
      </svg>
    </AbsoluteFill>
  );
};

// 片头 - 题目展示
const OpeningQuestion: React.FC<{
  problem: MathProblem;
  frame: number;
  fps: number;
  config: MathTeachingConfig;
}> = ({problem, frame, fps, config}) => {
  const entrance = spring({frame, fps, config: {damping: 15}});
  const exit = spring({frame: frame - fps * 2, fps, config: {damping: 20}});

  const opacity = interpolate(entrance - exit, [0, 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scale = interpolate(entrance, [0, 1], [0.9, 1]);

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundImage: `linear-gradient(135deg, ${config.primaryColor}, ${config.accentColor})`,
        opacity,
        gap: 32,
      }}
    >
      <div
        style={{
          fontSize: 40,
          fontWeight: 800,
          color: '#fff',
          background: 'rgba(0,0,0,0.2)',
          padding: '16px 32px',
          borderRadius: 16,
        }}
      >
        {problem.title}
      </div>
      <div
        style={{
          fontSize: config.questionFontSize,
          fontWeight: 900,
          color: '#fff',
          textAlign: 'center',
          maxWidth: '80%',
          transform: `scale(${scale})`,
          textShadow: '0 6px 20px rgba(0,0,0,0.3)',
          lineHeight: 1.4,
        }}
      >
        {problem.question}
      </div>
      <div
        style={{
          fontSize: 32,
          color: '#fff',
          opacity: 0.9,
        }}
      >
        让我们一起来解答吧！🎉
      </div>
    </AbsoluteFill>
  );
};

// 单个步骤场景
const StepScene: React.FC<{
  segment: StepSegment;
  fps: number;
  config: MathTeachingConfig;
  problem: MathProblem;
}> = ({segment, fps, config}) => {
  const frame = useCurrentFrame();
  const {step, stepNumber} = segment;

  const entrance = spring({frame, fps, config: {damping: 20}});
  const opacity = interpolate(entrance, [0, 1], [0, 1]);

  return (
    <div
      style={{
        opacity,
        display: 'flex',
        flexDirection: 'column',
        gap: 48,
        height: '100%',
      }}
    >
      {/* 步骤指示器 */}
      {config.showStepNumbers && (
        <StepIndicator stepNumber={stepNumber} description={step.description} color={config.accentColor} />
      )}

      {/* 算式展示 */}
      {step.expression && (
        <div style={{display: 'flex', justifyContent: 'center', marginTop: 24}}>
          <MathExpression
            expression={step.expression}
            highlightPart={step.highlight}
            color={config.primaryColor}
            fontSize={config.stepFontSize + 20}
          />
        </div>
      )}

      {/* 可视化展示 */}
      {step.visualization && (
        <div style={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          {step.visualization.type === 'counting' && step.visualization.items && (
            <CountingAnimation
              count={step.visualization.items}
              icon={step.visualization.icon || '🍎'}
              color={config.accentColor}
              startFrame={fps * 0.5}
              speed={config.countingSpeed}
            />
          )}

          {step.visualization.type === 'grouping' && step.visualization.groups && (
            <GroupingAnimation
              groups={step.visualization.groups}
              icon={step.visualization.icon || '⭐'}
              startFrame={fps * 0.5}
            />
          )}
        </div>
      )}
    </div>
  );
};

// 进度点指示器
const ProgressDots: React.FC<{total: number; current: number}> = ({total, current}) => {
  return (
    <div
      style={{
        position: 'absolute',
        bottom: 40,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        gap: 12,
      }}
    >
      {Array.from({length: total}).map((_, idx) => {
        const isActive = idx <= current;
        return (
          <div
            key={idx}
            style={{
              width: isActive ? 16 : 12,
              height: isActive ? 16 : 12,
              borderRadius: '50%',
              background: isActive ? '#4ecdc4' : 'rgba(78, 205, 196, 0.3)',
              transition: 'all 0.3s',
              boxShadow: isActive ? '0 4px 12px rgba(78, 205, 196, 0.5)' : 'none',
            }}
          />
        );
      })}
    </div>
  );
};

// 构建步骤时间轴
const buildStepSegments = (problem: MathProblem, totalFrames: number, fps: number): StepSegment[] => {
  console.log('构建数学教学场景时间轴');

  // 片头占 3 秒
  const openingDuration = fps * 3;
  const contentFrames = totalFrames - openingDuration;

  // 步骤 + 答案揭晓
  const totalSteps = problem.steps.length + 1; // 最后加一个答案场景
  const minDuration = fps * 4; // 每个步骤最少 4 秒
  const baseDuration = Math.max(minDuration, Math.floor(contentFrames / totalSteps));

  let cursor = openingDuration;
  const segments: StepSegment[] = [];

  // 添加解题步骤
  problem.steps.forEach((step, idx) => {
    const isLast = idx === problem.steps.length - 1;
    const duration = isLast ? Math.max(minDuration, totalFrames - cursor - baseDuration) : baseDuration;

    segments.push({
      step,
      stepNumber: idx + 1,
      startFrame: cursor,
      durationInFrames: duration,
    });

    cursor += duration;
  });

  // 添加答案揭晓场景
  segments.push({
    step: {
      description: '答案揭晓！',
      expression: problem.answer,
    },
    stepNumber: problem.steps.length + 1,
    startFrame: cursor,
    durationInFrames: Math.max(minDuration, totalFrames - cursor),
  });

  console.log('生成了', segments.length, '个场景');
  return segments;
};
