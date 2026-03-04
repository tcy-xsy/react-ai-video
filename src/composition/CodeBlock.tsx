import React, {useMemo} from 'react';
import {useCurrentFrame, useVideoConfig, interpolate} from 'remotion';
import {Highlight, themes} from 'prism-react-renderer';

type CodeBlockProps = {
  code: string;
  language: string;
  highlightLines?: number[];
  startFrame?: number;
  typingSpeed?: number; // 每帧显示多少个字符
  fontSize?: number; // 字体大小
  showLineNumbers?: boolean; // 是否显示行号
  accentColor?: string; // 强调色
};

export const CodeBlock: React.FC<CodeBlockProps> = ({
  code,
  language,
  highlightLines = [],
  startFrame = 0,
  typingSpeed = 2,
  fontSize = 20,
  showLineNumbers = true,
  accentColor = '#4fc3f7',
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  // 计算相对帧数
  const relativeFrame = Math.max(0, frame - startFrame);

  // 打字机效果：逐步显示代码
  const visibleChars = Math.floor(relativeFrame * typingSpeed);
  const visibleCode = code.slice(0, visibleChars);

  // 容器淡入动画
  const opacity = interpolate(relativeFrame, [0, fps * 0.3], [0, 1], {
    extrapolateRight: 'clamp',
  });

  // 轻微的缩放动画
  const scale = interpolate(relativeFrame, [0, fps * 0.5], [0.98, 1], {
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        opacity,
        transform: `scale(${scale})`,
        background: '#1e1e1e',
        borderRadius: 12,
        padding: '24px',
        fontFamily: '"Fira Code", "JetBrains Mono", monospace',
        fontSize,
        lineHeight: 1.6,
        boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
        border: '1px solid rgba(255,255,255,0.1)',
        maxWidth: '90%',
      }}
    >
      <Highlight theme={themes.vsDark} code={visibleCode} language={language}>
        {({className, style, tokens, getLineProps, getTokenProps}) => (
          <pre
            className={className}
            style={{
              ...style,
              margin: 0,
              background: 'transparent',
              overflow: 'hidden',
            }}
          >
            {tokens.map((line, i) => {
              const lineNumber = i + 1;
              const isHighlighted = highlightLines.includes(lineNumber);

              return (
                <div
                  key={i}
                  {...getLineProps({line})}
                  style={{
                    display: 'flex',
                    background: isHighlighted ? 'rgba(255,255,255,0.1)' : 'transparent',
                    margin: '0 -24px',
                    padding: '0 24px',
                    borderLeft: isHighlighted ? `3px solid ${accentColor}` : '3px solid transparent',
                  }}
                >
                  {showLineNumbers && (
                    <span
                      style={{
                        display: 'inline-block',
                        width: 40,
                        userSelect: 'none',
                        color: '#858585',
                        textAlign: 'right',
                        marginRight: 24,
                      }}
                    >
                      {lineNumber}
                    </span>
                  )}
                  <span style={{flex: 1}}>
                    {line.map((token, key) => (
                      <span key={key} {...getTokenProps({token})} />
                    ))}
                  </span>
                </div>
              );
            })}
          </pre>
        )}
      </Highlight>
    </div>
  );
};
