import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type {SalesStatsData, SalesConfig} from '../types/sales';

/** 安全的 Audio 组件：先预加载验证，通过后才渲染 Remotion <Audio> */
function SafeAudio({src}: {src: string}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const audio = new window.Audio();
    audio.src = src;
    const onCanPlay = () => setReady(true);
    const onError = () => {
      console.warn('[SafeAudio] 音频加载失败，跳过:', src);
      // 不渲染 <Audio>，避免其内部 delayRender 阻塞
    };
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('error', onError);
    // 超时保护
    const timer = setTimeout(() => {
      if (!ready) {
        console.warn('[SafeAudio] 音频加载超时，跳过:', src);
      }
    }, 10000);
    return () => {
      clearTimeout(timer);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('error', onError);
    };
  }, [src]);

  if (!ready) return null;
  return <Audio src={src} />;
}

// ── 场景时间轴 ────────────────────────────────────────────────────────────────
export const SALES_TOTAL_FRAMES = 1350; // 45s @30fps 默认时长

// 各场景比例权重（对应 90/150/240/210/180/210/150/120 帧，合计 1350）
const SCENE_WEIGHTS = [0.0667, 0.1111, 0.1778, 0.1556, 0.1333, 0.1556, 0.1111, 0.0889];

/** 根据总帧数计算8个场景的 from/dur，保持比例不变 */
function getSceneTiming(totalFrames: number) {
  const raws = SCENE_WEIGHTS.map((w) => Math.max(30, Math.round(totalFrames * w)));
  const sum = raws.reduce((a, b) => a + b, 0);
  const scale = totalFrames / sum;
  const durs = raws.map((d) => Math.round(d * scale));
  // 末场景吸收舍入误差
  durs[durs.length - 1] = totalFrames - durs.slice(0, -1).reduce((a, b) => a + b, 0);
  let from = 0;
  return durs.map((dur) => {
    const s = {from, dur};
    from += dur;
    return s;
  });
}

const MONTHS = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];

// ══════════════════════════════════════════════════════════════════════════════
// 通用辅助组件
// ══════════════════════════════════════════════════════════════════════════════

/** 数字滚动计数 */
function CountUp({
  value, frame, start, duration = 80, prefix = '', suffix = '',
  decimals = 0, style,
}: {
  value: number; frame: number; start: number; duration?: number;
  prefix?: string; suffix?: string; decimals?: number; style?: React.CSSProperties;
}) {
  const p = interpolate(frame, [start, start + duration], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });
  const current = p * value;
  const display = decimals > 0
    ? current.toFixed(decimals)
    : Math.round(current).toLocaleString();
  return <span style={style}>{prefix}{display}{suffix}</span>;
}

/** 弹入动画包装 */
function SpringIn({
  children, frame, startFrame, delay = 0, direction = 'up',
}: {
  children: React.ReactNode; frame: number; startFrame: number;
  delay?: number; direction?: 'up' | 'down' | 'left' | 'right' | 'scale';
}) {
  const {fps} = useVideoConfig();
  const s = spring({
    frame: frame - startFrame - delay, fps,
    config: {damping: 18, stiffness: 120, mass: 0.8},
  });
  const opacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});
  let transform = '';
  if (direction === 'up')    transform = `translateY(${interpolate(s, [0, 1], [50, 0])}px)`;
  if (direction === 'down')  transform = `translateY(${interpolate(s, [0, 1], [-50, 0])}px)`;
  if (direction === 'left')  transform = `translateX(${interpolate(s, [0, 1], [-70, 0])}px)`;
  if (direction === 'right') transform = `translateX(${interpolate(s, [0, 1], [70, 0])}px)`;
  if (direction === 'scale') transform = `scale(${interpolate(s, [0, 1], [0.5, 1])})`;
  return <div style={{opacity, transform}}>{children}</div>;
}

/** 背景网格 */
function GridBg({color, opacity = 0.12}: {color: string; opacity?: number}) {
  return (
    <div style={{
      position: 'absolute', inset: 0,
      backgroundImage: `linear-gradient(${color}${Math.round(opacity * 255).toString(16).padStart(2,'0')} 1px, transparent 1px),
                        linear-gradient(90deg, ${color}${Math.round(opacity * 255).toString(16).padStart(2,'0')} 1px, transparent 1px)`,
      backgroundSize: '80px 80px',
    }} />
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 1: 封面开场
// ══════════════════════════════════════════════════════════════════════════════
function HeroScene({data, config}: {data: SalesStatsData; config: SalesConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const bgReveal = interpolate(frame, [0, 60], [0, 1], {extrapolateRight: 'clamp'});
  const titleS = spring({frame, fps, config: {damping: 16, stiffness: 100}});
  const brandOpacity = interpolate(frame, [25, 50], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const periodOpacity = interpolate(frame, [40, 65], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{
      background: `radial-gradient(ellipse 90% 70% at 50% 40%, ${config.primaryColor}20, transparent 70%), ${config.bgColor}`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden',
    }}>
      <GridBg color={config.primaryColor} opacity={0.08 * bgReveal} />

      {/* 顶部装饰条 */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 4,
        background: `linear-gradient(90deg, transparent, ${config.primaryColor}, ${config.accentColor}, transparent)`,
        opacity: bgReveal,
      }} />

      {/* 品牌名 */}
      <div style={{
        fontSize: 32, letterSpacing: '8px', color: `${config.primaryColor}cc`,
        fontWeight: 300, marginBottom: 24,
        opacity: brandOpacity,
        transform: `translateY(${interpolate(brandOpacity, [0, 1], [10, 0])}px)`,
      }}>
        {data.brand.toUpperCase()}
      </div>

      {/* 主标题 */}
      <div style={{
        fontSize: 108, fontWeight: 900, letterSpacing: '-3px',
        background: `linear-gradient(135deg, #ffffff 40%, ${config.primaryColor})`,
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        transform: `scale(${interpolate(titleS, [0, 1], [0.8, 1])})`,
        opacity: interpolate(titleS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
        textAlign: 'center', lineHeight: 1.1,
      }}>
        {data.title}
      </div>

      {/* 期间标签 */}
      <div style={{
        marginTop: 32, fontSize: 30, color: config.textColor,
        opacity: periodOpacity,
        background: `rgba(255,255,255,0.06)`,
        border: `1px solid ${config.primaryColor}44`,
        padding: '10px 36px', borderRadius: 100,
        letterSpacing: '4px',
      }}>
        {data.period}
      </div>

      {/* 底部装饰条 */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0, height: 4,
        background: `linear-gradient(90deg, transparent, ${config.accentColor}, ${config.primaryColor}, transparent)`,
        opacity: bgReveal,
      }} />
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 2: 核心 KPI 卡片
// ══════════════════════════════════════════════════════════════════════════════
function KPIScene({data, config}: {data: SalesStatsData; config: SalesConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  return (
    <AbsoluteFill style={{
      background: `linear-gradient(160deg, ${config.bgColor}, #0a1628)`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: '0 120px', gap: 48,
    }}>
      <GridBg color={config.primaryColor} opacity={0.06} />

      <SpringIn frame={frame} startFrame={0} direction="up">
        <div style={{textAlign: 'center'}}>
          <div style={{fontSize: 52, fontWeight: 800, color: config.textColor}}>核心业务指标</div>
          <div style={{fontSize: 24, color: '#64748b', marginTop: 8, letterSpacing: '2px'}}>
            KEY PERFORMANCE INDICATORS
          </div>
        </div>
      </SpringIn>

      {/* KPI 卡片 2x2 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 32, width: '100%', maxWidth: 1400}}>
        {data.kpis.map((kpi, i) => {
          const s = spring({
            frame: frame - 20 - i * 18, fps,
            config: {damping: 16, stiffness: 120, mass: 0.8},
          });
          const opacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});
          const y = interpolate(s, [0, 1], [40, 0]);
          const growthColor = kpi.positive === false ? '#ef4444' : '#22c55e';

          return (
            <div key={i} style={{
              opacity, transform: `translateY(${y}px)`,
              background: `rgba(255,255,255,0.03)`,
              border: `1px solid ${config.primaryColor}33`,
              borderRadius: 24, padding: '36px 48px',
              position: 'relative', overflow: 'hidden',
            }}>
              {/* 左侧色条 */}
              <div style={{
                position: 'absolute', left: 0, top: 0, bottom: 0, width: 5,
                background: `linear-gradient(180deg, ${config.primaryColor}, ${config.accentColor})`,
                borderRadius: '24px 0 0 24px',
              }} />

              <div style={{fontSize: 22, color: '#64748b', marginBottom: 12, letterSpacing: '1px'}}>
                {kpi.label}
              </div>
              <div style={{
                fontSize: 72, fontWeight: 900, color: config.textColor,
                lineHeight: 1, marginBottom: 16,
              }}>
                <CountUp
                  value={kpi.rawValue}
                  frame={frame}
                  start={25 + i * 18}
                  duration={90}
                  prefix={kpi.unit ?? ''}
                  suffix={kpi.suffix ?? ''}
                  decimals={kpi.rawValue < 100 && !Number.isInteger(kpi.rawValue) ? 1 : 0}
                />
              </div>
              <div style={{
                display: 'inline-block',
                fontSize: 22, fontWeight: 700, color: growthColor,
                background: `${growthColor}18`,
                padding: '5px 16px', borderRadius: 8,
                opacity: interpolate(frame, [60 + i * 18, 80 + i * 18], [0, 1], {
                  extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
                }),
              }}>
                {kpi.growth}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 3: 月度 GMV 柱状图
// ══════════════════════════════════════════════════════════════════════════════
function BarChartScene({data, config}: {data: SalesStatsData; config: SalesConfig}) {
  const frame = useCurrentFrame();

  const maxVal = Math.max(...data.monthlyGMV);
  const chartH = 380;
  const barCount = data.monthlyGMV.length;
  const totalW = 1600;
  const barWidth = Math.floor((totalW - (barCount - 1) * 18) / barCount);

  return (
    <AbsoluteFill style={{
      background: `linear-gradient(180deg, #020617 40%, ${config.bgColor})`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', padding: '60px 100px 0',
    }}>
      <GridBg color={config.primaryColor} opacity={0.05} />

      <SpringIn frame={frame} startFrame={0} direction="up">
        <div style={{textAlign: 'center', marginBottom: 48}}>
          <div style={{fontSize: 52, fontWeight: 800, color: config.textColor}}>月度 GMV 趋势</div>
          <div style={{fontSize: 22, color: '#64748b', marginTop: 8}}>单位：万元</div>
        </div>
      </SpringIn>

      {/* 图表区 */}
      <div style={{
        display: 'flex', alignItems: 'flex-end', gap: 18,
        height: chartH + 80, width: '100%', maxWidth: totalW,
        position: 'relative',
      }}>
        {/* Y 轴参考线 */}
        {[0, 0.25, 0.5, 0.75, 1].map((pct) => (
          <div key={pct} style={{
            position: 'absolute',
            left: 0, right: 0,
            bottom: 56 + pct * chartH,
            height: 1,
            background: 'rgba(255,255,255,0.06)',
            zIndex: 0,
          }}>
            <span style={{
              position: 'absolute', left: -68, top: -12,
              fontSize: 18, color: '#475569',
            }}>
              {Math.round(maxVal * pct)}
            </span>
          </div>
        ))}

        {data.monthlyGMV.map((val, i) => {
          const isQ4 = i >= 10;
          const isPeak = i === 10; // 双十一
          const delay = 20 + i * 8;
          const targetH = (val / maxVal) * chartH;
          const currentH = interpolate(frame, [delay, delay + 45], [0, targetH], {
            extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
            easing: Easing.out(Easing.cubic),
          });
          const labelOpacity = interpolate(frame, [delay + 40, delay + 55], [0, 1], {
            extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
          });

          return (
            <div key={i} style={{
              flex: 1, display: 'flex', flexDirection: 'column',
              alignItems: 'center', height: '100%', justifyContent: 'flex-end',
              position: 'relative', zIndex: 1,
            }}>
              {/* 数值标签 */}
              <div style={{
                fontSize: isPeak ? 20 : 17,
                fontWeight: isPeak ? 700 : 400,
                color: isQ4 ? config.accentColor : config.primaryColor,
                marginBottom: 6, opacity: labelOpacity,
                textAlign: 'center',
              }}>
                {val}
              </div>

              {/* 双十一标注 */}
              {isPeak && (
                <div style={{
                  position: 'absolute',
                  top: chartH - currentH - 48,
                  fontSize: 16, color: config.accentColor,
                  fontWeight: 700, whiteSpace: 'nowrap',
                  opacity: labelOpacity,
                }}>
                  🔥 双十一
                </div>
              )}

              {/* 柱体 */}
              <div style={{
                width: '100%',
                height: currentH,
                background: isQ4
                  ? `linear-gradient(180deg, ${config.accentColor}, ${config.accentColor}88)`
                  : `linear-gradient(180deg, ${config.primaryColor}, ${config.primaryColor}66)`,
                borderRadius: '6px 6px 0 0',
                boxShadow: isQ4 ? `0 -6px 24px ${config.accentColor}44` : 'none',
                minHeight: currentH > 0 ? 4 : 0,
              }} />

              {/* 月份标签 */}
              <div style={{
                fontSize: 17,
                marginTop: 10, height: 40,
                display: 'flex', alignItems: 'center',
                fontWeight: isQ4 ? 600 : 400,
                color: isQ4 ? '#94a3b8' : '#475569',
              }}>
                {MONTHS[i]}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 4: 品类销售环形图
// ══════════════════════════════════════════════════════════════════════════════
function DonutScene({data, config}: {data: SalesStatsData; config: SalesConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const CX = 310, CY = 310, R = 180, SW = 70;
  const C = 2 * Math.PI * R;

  let cumulativeLen = 0;
  const segments = data.categories.map((cat, i) => {
    const targetLen = (cat.pct / 100) * C;
    const startLen = cumulativeLen;
    cumulativeLen += targetLen;
    return {cat, i, targetLen, startLen};
  });

  const centerOpacity = interpolate(frame, [110, 140], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const gmvValue = data.kpis[0];

  return (
    <AbsoluteFill style={{
      background: `radial-gradient(ellipse 80% 60% at 30% 55%, ${config.primaryColor}10, transparent 60%), ${config.bgColor}`,
      display: 'flex', alignItems: 'center',
      padding: '60px 80px',
    }}>
      {/* 标题 */}
      <div style={{
        position: 'absolute', top: 60, left: 0, right: 0,
        textAlign: 'center',
      }}>
        <SpringIn frame={frame} startFrame={0} direction="down">
          <div style={{fontSize: 52, fontWeight: 800, color: config.textColor}}>品类销售占比</div>
        </SpringIn>
      </div>

      {/* 环形图 */}
      <div style={{flex: '0 0 auto', marginTop: 60}}>
        <svg width={620} height={620} style={{overflow: 'visible'}}>
          {/* 背景圆环 */}
          <circle cx={CX} cy={CY} r={R} fill="none"
            stroke="rgba(255,255,255,0.05)" strokeWidth={SW} />

          {segments.map(({cat, i, targetLen, startLen}) => {
            const delay = 15 + i * 22;
            const animP = interpolate(frame, [delay, delay + 55], [0, 1], {
              extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
              easing: Easing.out(Easing.cubic),
            });
            const currentLen = animP * targetLen;
            const glow = i === 0 ? `drop-shadow(0 0 12px ${cat.color}88)` : 'none';

            return (
              <circle
                key={i}
                cx={CX} cy={CY} r={R}
                fill="none"
                stroke={cat.color}
                strokeWidth={SW}
                strokeDasharray={`${currentLen} ${C}`}
                strokeDashoffset={C - startLen}
                transform={`rotate(-90 ${CX} ${CY})`}
                style={{filter: glow}}
              />
            );
          })}

          {/* 中心文字 */}
          <text x={CX} y={CY - 28}
            textAnchor="middle" fill="#94a3b8"
            fontSize="24" fontWeight="400"
            style={{opacity: centerOpacity}}>
            总 GMV
          </text>
          <text x={CX} y={CY + 20}
            textAnchor="middle" fill={config.accentColor}
            fontSize="48" fontWeight="900"
            style={{opacity: centerOpacity}}>
            {gmvValue?.rawValue ?? 0}万
          </text>
          <text x={CX} y={CY + 60}
            textAnchor="middle" fill="#64748b"
            fontSize="22"
            style={{opacity: centerOpacity}}>
            元
          </text>
        </svg>
      </div>

      {/* 图例 */}
      <div style={{
        flex: 1, paddingLeft: 80, paddingTop: 100,
        display: 'flex', flexDirection: 'column', gap: 28,
      }}>
        {data.categories.map((cat, i) => {
          const s = spring({
            frame: frame - 30 - i * 20, fps,
            config: {damping: 16, stiffness: 110},
          });
          const opacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});
          const x = interpolate(s, [0, 1], [60, 0]);

          return (
            <div key={i} style={{
              opacity, transform: `translateX(${x}px)`,
              display: 'flex', alignItems: 'center', gap: 24,
            }}>
              <div style={{
                width: 20, height: 44, borderRadius: 4,
                background: cat.color,
                flexShrink: 0,
                boxShadow: `0 0 12px ${cat.color}66`,
              }} />
              <div style={{flex: 1}}>
                <div style={{fontSize: 30, fontWeight: 700, color: config.textColor}}>
                  {cat.name}
                </div>
              </div>
              <div style={{
                fontSize: 40, fontWeight: 900,
                color: cat.color,
                minWidth: 100, textAlign: 'right',
              }}>
                {cat.pct}%
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 5: 平台 GMV 对比（横向条形图）
// ══════════════════════════════════════════════════════════════════════════════
function PlatformScene({data, config}: {data: SalesStatsData; config: SalesConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const maxGMV = Math.max(...data.platforms.map((p) => p.gmv));

  return (
    <AbsoluteFill style={{
      background: `linear-gradient(160deg, ${config.bgColor}, #0a1628)`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: '0 140px',
    }}>
      <GridBg color={config.primaryColor} opacity={0.05} />

      <SpringIn frame={frame} startFrame={0} direction="up">
        <div style={{textAlign: 'center', marginBottom: 56}}>
          <div style={{fontSize: 52, fontWeight: 800, color: config.textColor}}>平台 GMV 对比</div>
          <div style={{fontSize: 22, color: '#64748b', marginTop: 8}}>各平台年度销售额（万元）</div>
        </div>
      </SpringIn>

      <div style={{width: '100%', display: 'flex', flexDirection: 'column', gap: 28}}>
        {data.platforms.map((platform, i) => {
          const isFirst = i === 0;
          const delay = 15 + i * 20;
          const targetWidth = (platform.gmv / maxGMV) * 100;
          const currentWidth = interpolate(frame, [delay, delay + 60], [0, targetWidth], {
            extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
            easing: Easing.out(Easing.quad),
          });
          const s = spring({
            frame: frame - delay + 5, fps,
            config: {damping: 18, stiffness: 110},
          });
          const rowOpacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});

          return (
            <div key={i} style={{opacity: rowOpacity}}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 24, marginBottom: 10,
              }}>
                {/* 平台名 */}
                <div style={{
                  fontSize: 28, fontWeight: 700, color: config.textColor,
                  width: 120, flexShrink: 0, textAlign: 'right',
                }}>
                  {platform.name}
                </div>

                {/* 条形 */}
                <div style={{
                  flex: 1, height: 52, borderRadius: 8,
                  background: 'rgba(255,255,255,0.04)',
                  position: 'relative', overflow: 'hidden',
                }}>
                  <div style={{
                    height: '100%',
                    width: `${currentWidth}%`,
                    background: isFirst
                      ? `linear-gradient(90deg, ${config.accentColor}, ${config.primaryColor})`
                      : `linear-gradient(90deg, ${config.primaryColor}, ${config.primaryColor}88)`,
                    borderRadius: 8,
                    boxShadow: isFirst ? `4px 0 20px ${config.accentColor}44` : 'none',
                    transition: 'none',
                  }} />
                  {/* 冠军标签 */}
                  {isFirst && (
                    <div style={{
                      position: 'absolute', right: 16, top: '50%',
                      transform: 'translateY(-50%)',
                      fontSize: 18, fontWeight: 700,
                      color: config.accentColor,
                      opacity: interpolate(frame, [delay + 55, delay + 75], [0, 1], {
                        extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
                      }),
                    }}>
                      👑 第一
                    </div>
                  )}
                </div>

                {/* 数值 */}
                <div style={{
                  fontSize: 30, fontWeight: 800,
                  color: isFirst ? config.accentColor : config.textColor,
                  minWidth: 130, textAlign: 'left',
                }}>
                  <CountUp
                    value={platform.gmv}
                    frame={frame}
                    start={delay}
                    duration={60}
                    suffix=" 万"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 6: 热销商品 TOP5
// ══════════════════════════════════════════════════════════════════════════════
function Top5Scene({data, config}: {data: SalesStatsData; config: SalesConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const MEDAL = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  const RANK_COLORS = [config.accentColor, '#94a3b8', '#cd7f32', '#64748b', '#475569'];

  return (
    <AbsoluteFill style={{
      background: `radial-gradient(ellipse 80% 60% at 50% 40%, ${config.accentColor}0e, transparent 65%), ${config.bgColor}`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: '0 120px',
    }}>
      <SpringIn frame={frame} startFrame={0} direction="up">
        <div style={{textAlign: 'center', marginBottom: 48}}>
          <div style={{fontSize: 52, fontWeight: 800, color: config.textColor}}>热销商品 TOP 5</div>
          <div style={{fontSize: 22, color: '#64748b', marginTop: 8, letterSpacing: '2px'}}>
            BEST SELLING PRODUCTS
          </div>
        </div>
      </SpringIn>

      <div style={{width: '100%', display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 1500}}>
        {data.topProducts.map((product, i) => {
          const delay = 15 + i * 22;
          const s = spring({
            frame: frame - delay, fps,
            config: {damping: 16, stiffness: 130, mass: 0.8},
          });
          const opacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});
          const x = interpolate(s, [0, 1], [100, 0]);
          const isFirst = i === 0;
          const rankColor = RANK_COLORS[i];

          return (
            <div key={i} style={{
              opacity, transform: `translateX(${x}px)`,
              display: 'flex', alignItems: 'center', gap: 28,
              padding: isFirst ? '22px 32px' : '18px 32px',
              background: isFirst
                ? `linear-gradient(90deg, ${config.accentColor}18, rgba(255,255,255,0.03))`
                : 'rgba(255,255,255,0.025)',
              border: `1px solid ${isFirst ? config.accentColor + '44' : 'rgba(255,255,255,0.06)'}`,
              borderRadius: 16,
              boxShadow: isFirst ? `0 4px 32px ${config.accentColor}22` : 'none',
            }}>
              {/* 排名 */}
              <div style={{
                fontSize: isFirst ? 44 : 36,
                width: 64, textAlign: 'center', flexShrink: 0,
              }}>
                {MEDAL[i]}
              </div>

              {/* 商品名 */}
              <div style={{flex: 1}}>
                <div style={{
                  fontSize: isFirst ? 32 : 27,
                  fontWeight: isFirst ? 800 : 600,
                  color: config.textColor,
                }}>
                  {product.name}
                </div>
                <div style={{fontSize: 20, color: '#64748b', marginTop: 4}}>
                  销量：{product.salesCount.toLocaleString()} 件
                </div>
              </div>

              {/* 营收 */}
              <div style={{
                fontSize: isFirst ? 38 : 32,
                fontWeight: 800,
                color: isFirst ? config.accentColor : config.textColor,
                minWidth: 150, textAlign: 'right',
              }}>
                {product.revenue}
              </div>

              {/* 增长 */}
              <div style={{
                fontSize: 22, fontWeight: 700,
                color: '#22c55e',
                background: 'rgba(34,197,94,0.12)',
                padding: '6px 16px', borderRadius: 8,
                minWidth: 110, textAlign: 'center',
              }}>
                {product.growth}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 7: 同比折线图
// ══════════════════════════════════════════════════════════════════════════════
function LineChartScene({data, config}: {data: SalesStatsData; config: SalesConfig}) {
  const frame = useCurrentFrame();

  const SVG_W = 1600, SVG_H = 420;
  const PAD_L = 90, PAD_R = 50, PAD_T = 50, PAD_B = 60;
  const chartW = SVG_W - PAD_L - PAD_R;
  const chartH = SVG_H - PAD_T - PAD_B;

  const allVals = [...data.yoy.current, ...data.yoy.prev];
  const maxVal = Math.max(...allVals) * 1.08;

  const toXY = (values: number[]) =>
    values.map((v, i) => {
      const x = PAD_L + (i / (values.length - 1)) * chartW;
      const y = PAD_T + chartH - (v / maxVal) * chartH;
      return {x, y};
    });

  const currentPts = toXY(data.yoy.current);
  const prevPts    = toXY(data.yoy.prev);

  const toPolyline = (pts: {x: number; y: number}[]) =>
    pts.map((p) => `${p.x},${p.y}`).join(' ');

  const toAreaPolygon = (pts: {x: number; y: number}[]) => {
    const lineStr = pts.map((p) => `${p.x},${p.y}`).join(' ');
    const bl = `${PAD_L},${PAD_T + chartH}`;
    const br = `${PAD_L + chartW},${PAD_T + chartH}`;
    return `${bl} ${lineStr} ${br}`;
  };

  // 从左到右的揭示宽度
  const revealW = interpolate(frame, [20, 120], [0, chartW], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });

  // Y轴参考线数值
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((p) => ({
    pct: p,
    val: Math.round(maxVal * p),
    y: PAD_T + chartH - p * chartH,
  }));

  const titleOpacity = interpolate(frame, [0, 20], [0, 1], {extrapolateRight: 'clamp'});
  const legendOpacity = interpolate(frame, [100, 130], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{
      background: `linear-gradient(180deg, ${config.bgColor}, #0a1628)`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', padding: '56px 120px 40px',
    }}>
      <GridBg color={config.primaryColor} opacity={0.05} />

      {/* 标题 */}
      <div style={{
        textAlign: 'center', marginBottom: 36,
        opacity: titleOpacity,
        transform: `translateY(${interpolate(titleOpacity, [0, 1], [16, 0])}px)`,
      }}>
        <div style={{fontSize: 52, fontWeight: 800, color: config.textColor}}>
          2024 vs 2023 同比对比
        </div>
        <div style={{fontSize: 22, color: '#64748b', marginTop: 8}}>单位：万元</div>
      </div>

      {/* SVG 折线图 */}
      <svg width={SVG_W} height={SVG_H} style={{overflow: 'visible'}}>
        <defs>
          <clipPath id="sales-line-reveal">
            <rect x={PAD_L} y={0} width={revealW} height={SVG_H} />
          </clipPath>
          <linearGradient id="sales-area-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={config.primaryColor} stopOpacity="0.25" />
            <stop offset="100%" stopColor={config.primaryColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Y轴参考线 + 标签 */}
        {yTicks.map(({pct, val, y}) => (
          <g key={pct}>
            <line x1={PAD_L} y1={y} x2={PAD_L + chartW} y2={y}
              stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
            {pct > 0 && (
              <text x={PAD_L - 12} y={y + 6}
                textAnchor="end" fill="#475569" fontSize="18">
                {val}
              </text>
            )}
          </g>
        ))}

        {/* X轴月份标签 */}
        {currentPts.map((pt, i) => (
          <text key={i} x={pt.x} y={PAD_T + chartH + 34}
            textAnchor="middle" fill="#475569" fontSize="17">
            {MONTHS[i]}
          </text>
        ))}

        {/* X轴基线 */}
        <line x1={PAD_L} y1={PAD_T + chartH} x2={PAD_L + chartW} y2={PAD_T + chartH}
          stroke="rgba(255,255,255,0.12)" strokeWidth={1} />

        <g clipPath="url(#sales-line-reveal)">
          {/* 面积填充（今年） */}
          <polygon
            points={toAreaPolygon(currentPts)}
            fill="url(#sales-area-grad)"
          />

          {/* 去年折线（虚线） */}
          <polyline
            points={toPolyline(prevPts)}
            fill="none"
            stroke="#475569"
            strokeWidth={2.5}
            strokeDasharray="10 6"
          />

          {/* 今年折线 */}
          <polyline
            points={toPolyline(currentPts)}
            fill="none"
            stroke={config.primaryColor}
            strokeWidth={4}
          />

          {/* 数据点 */}
          {currentPts.map((pt, i) => (
            <circle key={i} cx={pt.x} cy={pt.y} r={6}
              fill={config.primaryColor} stroke={config.bgColor} strokeWidth={2} />
          ))}
          {prevPts.map((pt, i) => (
            <circle key={i} cx={pt.x} cy={pt.y} r={4}
              fill="#475569" stroke={config.bgColor} strokeWidth={2} />
          ))}
        </g>
      </svg>

      {/* 图例 */}
      <div style={{
        display: 'flex', gap: 48, marginTop: 8,
        opacity: legendOpacity,
      }}>
        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
          <div style={{width: 40, height: 4, background: config.primaryColor, borderRadius: 2}} />
          <span style={{fontSize: 22, color: '#94a3b8'}}>2024 年（今年）</span>
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
          <div style={{
            width: 40, height: 3,
            background: '#475569',
            borderRadius: 2,
            backgroundImage: 'repeating-linear-gradient(90deg, #475569 0, #475569 10px, transparent 10px, transparent 16px)',
          }} />
          <span style={{fontSize: 22, color: '#64748b'}}>2023 年（去年）</span>
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 8: 年度总结 & 展望
// ══════════════════════════════════════════════════════════════════════════════
function SummaryScene({data, config}: {data: SalesStatsData; config: SalesConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const pulse = (speed = 0.08, min = 0.9, max = 1.05) =>
    min + (max - min) * (0.5 + 0.5 * Math.sin(frame * speed));

  const titleS = spring({frame, fps, config: {damping: 16, stiffness: 100}});
  const ctaOpacity = interpolate(frame, [40, 65], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const goalOpacity = interpolate(frame, [55, 80], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{
      background: `radial-gradient(ellipse 90% 80% at 50% 50%, ${config.primaryColor}22, transparent 70%), ${config.bgColor}`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      gap: 36, textAlign: 'center', padding: '0 160px',
    }}>
      {/* 光晕 */}
      <div style={{
        position: 'absolute',
        width: 700, height: 700, borderRadius: '50%',
        background: `radial-gradient(circle, ${config.primaryColor}10, transparent 70%)`,
        transform: `scale(${pulse(0.06, 0.9, 1.1)})`,
      }} />

      {/* 品牌 */}
      <div style={{
        fontSize: 32, letterSpacing: '8px', color: `${config.primaryColor}cc`,
        fontWeight: 300, zIndex: 1,
        opacity: interpolate(titleS, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
      }}>
        {data.brand.toUpperCase()}
      </div>

      {/* 主文案 */}
      <div style={{
        fontSize: 90, fontWeight: 900,
        background: `linear-gradient(135deg, #ffffff, ${config.primaryColor})`,
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        lineHeight: 1.15, zIndex: 1,
        transform: `scale(${interpolate(titleS, [0, 1], [0.85, 1])})`,
        opacity: interpolate(titleS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
      }}>
        {data.cta}
      </div>

      {/* 分割线 */}
      <div style={{
        width: interpolate(frame, [30, 60], [0, 400], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        height: 2, borderRadius: 1,
        background: `linear-gradient(90deg, transparent, ${config.accentColor}, transparent)`,
        zIndex: 1,
      }} />

      {/* 2025 目标 */}
      <div style={{
        fontSize: 36, fontWeight: 700, color: config.textColor,
        opacity: goalOpacity, zIndex: 1,
        background: `linear-gradient(90deg, ${config.accentColor}22, ${config.primaryColor}22)`,
        border: `1px solid ${config.accentColor}44`,
        padding: '16px 48px', borderRadius: 16,
        transform: `scale(${pulse(0.1, 0.97, 1.03)})`,
        boxShadow: `0 8px 40px ${config.accentColor}22`,
      }}>
        🎯 {data.goal}
      </div>

      {/* 期间 */}
      <div style={{
        fontSize: 24, color: '#475569', letterSpacing: '3px',
        opacity: ctaOpacity, zIndex: 1,
      }}>
        {data.period}
      </div>

      {/* 底部装饰条 */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0, height: 4,
        background: `linear-gradient(90deg, transparent, ${config.primaryColor}, ${config.accentColor}, transparent)`,
        opacity: ctaOpacity,
      }} />
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// 主 Composition
// ══════════════════════════════════════════════════════════════════════════════
export type SalesStatsCompositionProps = {
  data: SalesStatsData;
  config: SalesConfig;
  audioUrl?: string;
  durationInFrames: number;
  fps: number;
};

export const SalesStatsComposition: React.FC<SalesStatsCompositionProps> = ({
  data, config, audioUrl, durationInFrames,
}) => {
  const scenes = getSceneTiming(durationInFrames);

  return (
    <AbsoluteFill style={{
      background: config.bgColor,
      fontFamily: '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
    }}>
      {audioUrl && <SafeAudio src={audioUrl} />}

      <Sequence from={scenes[0].from} durationInFrames={scenes[0].dur}>
        <HeroScene data={data} config={config} />
      </Sequence>

      <Sequence from={scenes[1].from} durationInFrames={scenes[1].dur}>
        <KPIScene data={data} config={config} />
      </Sequence>

      <Sequence from={scenes[2].from} durationInFrames={scenes[2].dur}>
        <BarChartScene data={data} config={config} />
      </Sequence>

      <Sequence from={scenes[3].from} durationInFrames={scenes[3].dur}>
        <DonutScene data={data} config={config} />
      </Sequence>

      <Sequence from={scenes[4].from} durationInFrames={scenes[4].dur}>
        <PlatformScene data={data} config={config} />
      </Sequence>

      <Sequence from={scenes[5].from} durationInFrames={scenes[5].dur}>
        <Top5Scene data={data} config={config} />
      </Sequence>

      <Sequence from={scenes[6].from} durationInFrames={scenes[6].dur}>
        <LineChartScene data={data} config={config} />
      </Sequence>

      <Sequence from={scenes[7].from} durationInFrames={scenes[7].dur}>
        <SummaryScene data={data} config={config} />
      </Sequence>
    </AbsoluteFill>
  );
};
