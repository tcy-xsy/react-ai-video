import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';

// 计数动画组件 - 显示多个图标并逐个出现
export const CountingAnimation: React.FC<{
  count: number;
  icon?: string;
  color?: string;
  startFrame?: number;
  speed?: number; // 每个图标出现的帧数间隔
}> = ({count, icon = '🍎', color = '#ff6b6b', startFrame = 0, speed = 15}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const relativeFrame = Math.max(0, frame - startFrame);

  // 计算已经显示的数量
  const visibleCount = Math.min(count, Math.floor(relativeFrame / speed) + 1);

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 16,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
      }}
    >
      {Array.from({length: count}).map((_, idx) => {
        const isVisible = idx < visibleCount;
        const itemFrame = Math.max(0, relativeFrame - idx * speed);
        const scale = isVisible
          ? spring({
              frame: itemFrame,
              fps,
              config: {damping: 12, stiffness: 200},
            })
          : 0;

        return (
          <div
            key={idx}
            style={{
              fontSize: 48,
              transform: `scale(${scale})`,
              opacity: isVisible ? 1 : 0,
              transition: 'opacity 0.2s',
            }}
          >
            {icon}
          </div>
        );
      })}
    </div>
  );
};

// 大数字显示组件
export const BigNumber: React.FC<{
  number: number | string;
  color?: string;
  fontSize?: number;
  animated?: boolean;
}> = ({number, color = '#2d3561', fontSize = 120, animated = true}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const scale = animated
    ? spring({
        frame,
        fps,
        config: {damping: 10, stiffness: 100},
      })
    : 1;

  return (
    <div
      style={{
        fontSize,
        fontWeight: 900,
        color,
        transform: `scale(${scale})`,
        textShadow: '0 4px 12px rgba(0,0,0,0.15)',
      }}
    >
      {number}
    </div>
  );
};

// 算式显示组件
export const MathExpression: React.FC<{
  expression: string;
  highlightPart?: string;
  color?: string;
  fontSize?: number;
}> = ({expression, highlightPart, color = '#2d3561', fontSize = 64}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const entrance = spring({frame, fps, config: {damping: 15}});
  const opacity = interpolate(entrance, [0, 1], [0, 1]);

  // 分割算式并高亮部分
  const parts = highlightPart ? expression.split(highlightPart) : [expression];

  return (
    <div
      style={{
        fontSize,
        fontWeight: 800,
        color,
        opacity,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        fontFamily: '"SF Pro Display", -apple-system, sans-serif',
      }}
    >
      {parts.map((part, idx) => (
        <React.Fragment key={idx}>
          <span>{part}</span>
          {idx < parts.length - 1 && highlightPart && (
            <span
              style={{
                color: '#ff6b6b',
                background: 'rgba(255, 107, 107, 0.15)',
                padding: '8px 16px',
                borderRadius: 12,
                animation: 'pulse 1.5s infinite',
              }}
            >
              {highlightPart}
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

// 步骤指示器
export const StepIndicator: React.FC<{
  stepNumber: number;
  description: string;
  color?: string;
}> = ({stepNumber, description, color = '#4ecdc4'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const entrance = spring({frame, fps, config: {damping: 20}});
  const slideX = interpolate(entrance, [0, 1], [-30, 0]);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        transform: `translateX(${slideX}px)`,
        opacity: entrance,
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: '50%',
          background: color,
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 24,
          fontWeight: 800,
        }}
      >
        {stepNumber}
      </div>
      <div
        style={{
          fontSize: 28,
          color: '#2d3561',
          fontWeight: 600,
        }}
      >
        {description}
      </div>
    </div>
  );
};

// 分组显示（用于乘法、除法）
export const GroupingAnimation: React.FC<{
  groups: number[];
  icon?: string;
  startFrame?: number;
}> = ({groups, icon = '⭐', startFrame = 0}) => {
  const frame = useCurrentFrame();
  const relativeFrame = Math.max(0, frame - startFrame);

  return (
    <div
      style={{
        display: 'flex',
        gap: 32,
        justifyContent: 'center',
        alignItems: 'center',
        flexWrap: 'wrap',
      }}
    >
      {groups.map((groupSize, groupIdx) => {
        const groupStartFrame = groupIdx * 30;
        const isVisible = relativeFrame > groupStartFrame;

        return (
          <div
            key={groupIdx}
            style={{
              padding: 16,
              borderRadius: 16,
              border: '3px dashed rgba(78, 205, 196, 0.5)',
              background: 'rgba(78, 205, 196, 0.1)',
              opacity: isVisible ? 1 : 0,
              transform: isVisible ? 'scale(1)' : 'scale(0.8)',
              transition: 'all 0.3s',
            }}
          >
            <CountingAnimation
              count={groupSize}
              icon={icon}
              startFrame={startFrame + groupStartFrame + 10}
              speed={10}
            />
          </div>
        );
      })}
    </div>
  );
};
