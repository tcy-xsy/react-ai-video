import React from 'react';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {type ERPConfig, type ERPVideoData, getPlatformColor} from '../types/erp';

// ── 帧时间常量 ────────────────────────────────────────────────────────────────
const SCENE_HERO       = { from: 0,   dur: 90  }; // 3s
const SCENE_PLATFORMS  = { from: 90,  dur: 210 }; // 7s
const SCENE_LISTINGS   = { from: 300, dur: 240 }; // 8s
const SCENE_ORDERS     = { from: 540, dur: 240 }; // 8s
const SCENE_DASHBOARD  = { from: 780, dur: 300 }; // 10s
const SCENE_CTA        = { from: 1080, dur: 120 }; // 4s
export const ERP_TOTAL_FRAMES = 1200; // 40s

// ── 辅助：数字计数动画 ────────────────────────────────────────────────────────
function AnimatedNumber({
  value,
  frame,
  startFrame,
  duration = 60,
  prefix = '',
  suffix = '',
  style,
}: {
  value: number;
  frame: number;
  startFrame: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  style?: React.CSSProperties;
}) {
  const progress = interpolate(frame, [startFrame, startFrame + duration], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const current = Math.round(progress * value);
  return (
    <span style={style}>
      {prefix}{current.toLocaleString()}{suffix}
    </span>
  );
}

// ── 辅助：弹入动画包装 ────────────────────────────────────────────────────────
function SpringIn({
  children,
  frame,
  startFrame,
  delay = 0,
  direction = 'up',
}: {
  children: React.ReactNode;
  frame: number;
  startFrame: number;
  delay?: number;
  direction?: 'up' | 'left' | 'right' | 'scale';
}) {
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - startFrame - delay, fps, config: {damping: 18, stiffness: 120, mass: 0.8}});
  const opacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});

  let transform = '';
  if (direction === 'up') transform = `translateY(${interpolate(s, [0, 1], [40, 0])}px)`;
  else if (direction === 'left') transform = `translateX(${interpolate(s, [0, 1], [-60, 0])}px)`;
  else if (direction === 'right') transform = `translateX(${interpolate(s, [0, 1], [60, 0])}px)`;
  else if (direction === 'scale') transform = `scale(${interpolate(s, [0, 1], [0.6, 1])})`;

  return <div style={{opacity, transform}}>{children}</div>;
}

// ── Scene 1: Hero ─────────────────────────────────────────────────────────────
function HeroScene({data, config}: {data: ERPVideoData; config: ERPConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const bgGlow = interpolate(frame, [0, 90], [0, 1], {extrapolateRight: 'clamp'});
  const logoScale = spring({frame, fps, config: {damping: 16, stiffness: 100}});
  const taglineOpacity = interpolate(frame, [30, 60], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const taglineY = interpolate(frame, [30, 60], [20, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse 80% 60% at 50% 40%, ${config.primaryColor}22, transparent 70%), ${config.bgColor}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* 背景网格 */}
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: `linear-gradient(${config.primaryColor}18 1px, transparent 1px), linear-gradient(90deg, ${config.primaryColor}18 1px, transparent 1px)`,
        backgroundSize: '80px 80px',
        opacity: bgGlow * 0.6,
      }} />

      {/* 品牌名 */}
      <div style={{
        transform: `scale(${logoScale})`,
        textAlign: 'center',
        zIndex: 1,
      }}>
        <div style={{
          fontSize: 96,
          fontWeight: 900,
          letterSpacing: '-2px',
          background: `linear-gradient(135deg, #ffffff, ${config.primaryColor})`,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          lineHeight: 1.1,
        }}>
          数字酋长
        </div>
        <div style={{
          fontSize: 28,
          color: `${config.primaryColor}cc`,
          letterSpacing: '6px',
          marginTop: 8,
          fontWeight: 300,
        }}>
          DATACACIQUES
        </div>
      </div>

      {/* Tagline */}
      <div style={{
        marginTop: 40,
        fontSize: 38,
        color: '#e2e8f0',
        fontWeight: 500,
        opacity: taglineOpacity,
        transform: `translateY(${taglineY}px)`,
        zIndex: 1,
        letterSpacing: '2px',
      }}>
        {data.tagline}
      </div>

      {/* 底部装饰线 */}
      <div style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 3,
        background: `linear-gradient(90deg, transparent, ${config.primaryColor}, ${config.accentColor}, transparent)`,
        opacity: bgGlow,
      }} />
    </AbsoluteFill>
  );
}

// ── Scene 2: Platforms ────────────────────────────────────────────────────────
function PlatformsScene({data, config}: {data: ERPVideoData; config: ERPConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const titleS = spring({frame, fps, config: {damping: 18, stiffness: 120}});
  const titleOpacity = interpolate(titleS, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});
  const titleY = interpolate(titleS, [0, 1], [30, 0]);

  return (
    <AbsoluteFill
      style={{
        background: config.bgColor,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 120px',
      }}
    >
      {/* 标题 */}
      <div style={{
        fontSize: 56,
        fontWeight: 800,
        color: '#fff',
        opacity: titleOpacity,
        transform: `translateY(${titleY}px)`,
        marginBottom: 16,
      }}>
        多平台同步管理
      </div>
      <div style={{
        fontSize: 28,
        color: `${config.primaryColor}cc`,
        marginBottom: 72,
        opacity: titleOpacity,
      }}>
        一个后台，管理所有电商渠道
      </div>

      {/* 平台徽章 */}
      <div style={{display: 'flex', gap: 28, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 72}}>
        {data.platforms.map((platform, i) => {
          const {bg, text} = getPlatformColor(platform);
          const s = spring({
            frame: frame - 20 - i * 12,
            fps,
            config: {damping: 16, stiffness: 140, mass: 0.7},
          });
          const opacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});
          const scale = interpolate(s, [0, 1], [0.5, 1]);
          return (
            <div
              key={platform}
              style={{
                opacity,
                transform: `scale(${scale})`,
                background: bg,
                color: text,
                padding: '18px 40px',
                borderRadius: 16,
                fontSize: 28,
                fontWeight: 700,
                letterSpacing: '1px',
                boxShadow: `0 8px 32px ${bg}55`,
              }}
            >
              {platform}
            </div>
          );
        })}
      </div>

      {/* 接入平台数字 */}
      <div style={{
        fontSize: 32,
        color: '#94a3b8',
        opacity: interpolate(frame, [60, 90], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
      }}>
        已接入{' '}
        <span style={{fontSize: 56, fontWeight: 900, color: config.accentColor}}>
          {data.platforms.length}
        </span>
        {' '}大电商平台
      </div>
    </AbsoluteFill>
  );
}

// ── Scene 3: Listings ─────────────────────────────────────────────────────────
function ListingsScene({data, config}: {data: ERPVideoData; config: ERPConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const rawCount = parseInt(data.listings.count.replace(/,/g, '')) || 10000;

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(160deg, ${config.bgColor} 60%, #0a1628)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 120px',
        gap: 100,
      }}
    >
      {/* 左侧：模拟商品卡片 */}
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 20}}>
        {[
          {name: '商品刊登管理', sku: 'SKU #A2891', platforms: ['Amazon', 'eBay']},
          {name: '批量上架工具', sku: 'SKU #B1043', platforms: ['速卖通', 'Shopify']},
          {name: '库存同步中心', sku: 'SKU #C5512', platforms: ['Walmart', 'Mercado']},
        ].map((card, i) => {
          const s = spring({frame: frame - i * 15, fps, config: {damping: 18, stiffness: 110}});
          const opacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});
          const x = interpolate(s, [0, 1], [-80, 0]);
          return (
            <div
              key={i}
              style={{
                opacity,
                transform: `translateX(${x}px)`,
                background: `rgba(71,120,184,0.08)`,
                border: `1px solid ${config.primaryColor}33`,
                borderRadius: 16,
                padding: '24px 32px',
                display: 'flex',
                alignItems: 'center',
                gap: 24,
              }}
            >
              {/* 商品图占位 */}
              <div style={{
                width: 72, height: 72, borderRadius: 12,
                background: `linear-gradient(135deg, ${config.primaryColor}44, ${config.primaryColor}22)`,
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 28,
              }}>
                📦
              </div>
              <div style={{flex: 1}}>
                <div style={{fontSize: 24, fontWeight: 700, color: '#e2e8f0', marginBottom: 6}}>{card.name}</div>
                <div style={{fontSize: 18, color: '#64748b'}}>{card.sku}</div>
              </div>
              <div style={{display: 'flex', gap: 8}}>
                {card.platforms.map(p => {
                  const {bg, text} = getPlatformColor(p);
                  return (
                    <div key={p} style={{
                      background: bg, color: text,
                      padding: '4px 12px', borderRadius: 6,
                      fontSize: 14, fontWeight: 600,
                    }}>{p}</div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* 右侧：数字统计 */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 24,
        opacity: interpolate(frame, [30, 60], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
      }}>
        <div style={{fontSize: 40, fontWeight: 700, color: '#fff', textAlign: 'center'}}>
          智能商品刊登
        </div>
        <div style={{
          fontSize: 100,
          fontWeight: 900,
          background: `linear-gradient(135deg, ${config.primaryColor}, #93c5fd)`,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          lineHeight: 1,
        }}>
          <AnimatedNumber
            value={rawCount}
            frame={frame}
            startFrame={30}
            duration={120}
          />
        </div>
        <div style={{fontSize: 28, color: '#94a3b8'}}>件商品跨平台在售</div>
        <div style={{
          marginTop: 12,
          padding: '16px 32px',
          background: `${config.accentColor}22`,
          border: `1px solid ${config.accentColor}55`,
          borderRadius: 12,
          fontSize: 24,
          color: config.accentColor,
          fontWeight: 600,
          textAlign: 'center',
          opacity: interpolate(frame, [80, 110], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        }}>
          ✦ {data.listings.highlight}
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ── Scene 4: Orders ───────────────────────────────────────────────────────────
function OrdersScene({data, config}: {data: ERPVideoData; config: ERPConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const rawCount = parseInt(data.orders.todayCount.replace(/,/g, '')) || 500;
  const steps = data.orders.flow;

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(160deg, #0a1628 40%, ${config.bgColor})`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 120px',
      }}
    >
      {/* 标题 */}
      <SpringIn frame={frame} startFrame={0} direction="up">
        <div style={{fontSize: 52, fontWeight: 800, color: '#fff', marginBottom: 8, textAlign: 'center'}}>
          订单履约管理
        </div>
        <div style={{fontSize: 26, color: '#64748b', textAlign: 'center', marginBottom: 72}}>
          从下单到签收，全流程可视化追踪
        </div>
      </SpringIn>

      {/* 履约流程 */}
      <div style={{display: 'flex', alignItems: 'center', gap: 0, marginBottom: 80, width: '100%', justifyContent: 'center'}}>
        {steps.map((step, i) => {
          const activateFrame = 30 + i * 40;
          const isActive = frame >= activateFrame;
          const s = spring({frame: frame - activateFrame, fps, config: {damping: 15, stiffness: 120}});
          const opacity = isActive ? interpolate(s, [0, 0.3], [0.3, 1], {extrapolateRight: 'clamp'}) : 0.2;
          const scale = isActive ? interpolate(s, [0, 1], [0.8, 1]) : 1;

          return (
            <React.Fragment key={step}>
              {/* 步骤节点 */}
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 16,
                opacity,
                transform: `scale(${scale})`,
              }}>
                <div style={{
                  width: 90,
                  height: 90,
                  borderRadius: '50%',
                  background: isActive
                    ? `linear-gradient(135deg, ${config.primaryColor}, #93c5fd)`
                    : 'rgba(255,255,255,0.05)',
                  border: `3px solid ${isActive ? config.primaryColor : '#334155'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 32,
                  boxShadow: isActive ? `0 0 32px ${config.primaryColor}66` : 'none',
                }}>
                  {['📋', '📦', '🚚', '✅'][i] ?? '●'}
                </div>
                <div style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: isActive ? '#e2e8f0' : '#475569',
                  textAlign: 'center',
                }}>
                  {step}
                </div>
              </div>

              {/* 连接线 */}
              {i < steps.length - 1 && (
                <div style={{
                  flex: 1,
                  height: 3,
                  margin: '0 8px',
                  marginBottom: 46,
                  background: frame >= 30 + (i + 1) * 40
                    ? `linear-gradient(90deg, ${config.primaryColor}, ${config.primaryColor}88)`
                    : '#1e293b',
                  transition: 'background 0.3s',
                }} />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* 今日发货数 */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        opacity: interpolate(frame, [150, 180], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
      }}>
        <div style={{fontSize: 28, color: '#94a3b8'}}>今日已发货</div>
        <div style={{display: 'flex', alignItems: 'baseline', gap: 8}}>
          <span style={{
            fontSize: 96,
            fontWeight: 900,
            background: `linear-gradient(135deg, ${config.accentColor}, #fbbf24)`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            lineHeight: 1,
          }}>
            <AnimatedNumber value={rawCount} frame={frame} startFrame={150} duration={80} />
          </span>
          <span style={{fontSize: 36, color: '#94a3b8'}}>单</span>
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ── Scene 5: Dashboard ────────────────────────────────────────────────────────
function DashboardScene({data, config}: {data: ERPVideoData; config: ERPConfig}) {
  const frame = useCurrentFrame();

  const chartMax = Math.max(...data.chartData, 1);
  const chartHeight = 200;
  const barGap = 16;

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse 100% 80% at 50% 100%, ${config.primaryColor}15, transparent 60%), ${config.bgColor}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '60px 100px 50px',
      }}
    >
      {/* 标题 */}
      <SpringIn frame={frame} startFrame={0} direction="up">
        <div style={{fontSize: 52, fontWeight: 800, color: '#fff', textAlign: 'center', marginBottom: 8}}>
          实时销售看板
        </div>
        <div style={{fontSize: 24, color: '#64748b', textAlign: 'center', marginBottom: 50}}>
          数据驱动增长，一目了然
        </div>
      </SpringIn>

      {/* 指标卡片 */}
      <div style={{display: 'flex', gap: 32, marginBottom: 52, width: '100%'}}>
        {data.metrics.map((m, i) => {
          const rawVal = parseInt(m.value.replace(/,/g, '').replace(/[¥$]/g, '')) || 0;
          const cardOpacity = interpolate(frame, [20 + i * 20, 50 + i * 20], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          const cardY = interpolate(frame, [20 + i * 20, 50 + i * 20], [30, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          return (
            <div key={i} style={{
              flex: 1,
              background: `rgba(71,120,184,0.08)`,
              border: `1px solid ${config.primaryColor}44`,
              borderRadius: 20,
              padding: '28px 32px',
              opacity: cardOpacity,
              transform: `translateY(${cardY}px)`,
            }}>
              <div style={{fontSize: 20, color: '#64748b', marginBottom: 12}}>{m.label}</div>
              <div style={{
                fontSize: 44,
                fontWeight: 900,
                color: '#fff',
                lineHeight: 1,
                marginBottom: 10,
              }}>
                {m.unit ?? ''}
                <AnimatedNumber value={rawVal} frame={frame} startFrame={30 + i * 20} duration={90} />
              </div>
              {m.growth && (
                <div style={{
                  display: 'inline-block',
                  fontSize: 20,
                  fontWeight: 700,
                  color: '#22c55e',
                  background: 'rgba(34,197,94,0.12)',
                  padding: '4px 12px',
                  borderRadius: 8,
                }}>
                  {m.growth}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 柱状图 */}
      <div style={{
        width: '100%',
        background: 'rgba(255,255,255,0.02)',
        border: `1px solid ${config.primaryColor}22`,
        borderRadius: 20,
        padding: '32px 40px 24px',
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}>
        <div style={{fontSize: 20, color: '#64748b', marginBottom: 4}}>近12个月 GMV 趋势</div>
        <div style={{flex: 1, display: 'flex', alignItems: 'flex-end', gap: `${barGap}px`}}>
          {data.chartData.map((val, i) => {
            const barReveal = interpolate(
              frame,
              [60 + i * 10, 90 + i * 10],
              [0, 1],
              {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
            );
            const heightPct = (val / chartMax) * chartHeight;
            const isLast3 = i >= data.chartData.length - 3;
            return (
              <div key={i} style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                height: '100%',
                justifyContent: 'flex-end',
              }}>
                <div style={{
                  width: '100%',
                  height: `${heightPct * barReveal}px`,
                  background: isLast3
                    ? `linear-gradient(180deg, ${config.accentColor}, ${config.accentColor}88)`
                    : `linear-gradient(180deg, ${config.primaryColor}, ${config.primaryColor}66)`,
                  borderRadius: '6px 6px 0 0',
                  boxShadow: isLast3 ? `0 -4px 20px ${config.accentColor}55` : 'none',
                  minHeight: barReveal > 0 ? 4 : 0,
                }} />
                <div style={{
                  fontSize: 14,
                  color: i % 3 === 0 ? '#64748b' : 'transparent',
                }}>
                  {['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'][i]}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ── Scene 6: CTA ──────────────────────────────────────────────────────────────
function CTAScene({data, config}: {data: ERPVideoData; config: ERPConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const s = spring({frame, fps, config: {damping: 16, stiffness: 100}});
  const opacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});
  const scale = interpolate(s, [0, 1], [0.85, 1]);

  const urlOpacity = interpolate(frame, [40, 70], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse 80% 80% at 50% 50%, ${config.primaryColor}28, transparent 70%), ${config.bgColor}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* 光晕装饰 */}
      <div style={{
        position: 'absolute',
        width: 600,
        height: 600,
        borderRadius: '50%',
        background: `radial-gradient(circle, ${config.primaryColor}18, transparent 70%)`,
        opacity,
      }} />

      <div style={{opacity, transform: `scale(${scale})`, textAlign: 'center', zIndex: 1}}>
        <div style={{fontSize: 44, color: '#94a3b8', marginBottom: 24}}>数字酋长 ERP</div>
        <div style={{
          fontSize: 72,
          fontWeight: 900,
          color: '#fff',
          marginBottom: 48,
          letterSpacing: '-1px',
        }}>
          {data.cta}
        </div>
        <div style={{
          display: 'inline-block',
          padding: '20px 60px',
          background: `linear-gradient(135deg, ${config.primaryColor}, #2563eb)`,
          borderRadius: 16,
          fontSize: 36,
          fontWeight: 700,
          color: '#fff',
          boxShadow: `0 16px 48px ${config.primaryColor}55`,
          letterSpacing: '1px',
        }}>
          免费开始使用 →
        </div>
      </div>

      <div style={{
        position: 'absolute',
        bottom: 60,
        fontSize: 26,
        color: '#475569',
        letterSpacing: '2px',
        opacity: urlOpacity,
      }}>
        erp.datacaciques.com
      </div>
    </AbsoluteFill>
  );
}

// ── 主 Composition ────────────────────────────────────────────────────────────
export type ERPCompositionProps = {
  data: ERPVideoData;
  config: ERPConfig;
  audioUrl?: string;
  durationInFrames: number;
  fps: number;
};

export const ERPComposition: React.FC<ERPCompositionProps> = ({data, config, audioUrl}) => {
  return (
    <AbsoluteFill style={{background: config.bgColor, fontFamily: '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif'}}>
      {audioUrl && <Audio src={audioUrl} />}

      <Sequence from={SCENE_HERO.from} durationInFrames={SCENE_HERO.dur}>
        <HeroScene data={data} config={config} />
      </Sequence>

      <Sequence from={SCENE_PLATFORMS.from} durationInFrames={SCENE_PLATFORMS.dur}>
        <PlatformsScene data={data} config={config} />
      </Sequence>

      <Sequence from={SCENE_LISTINGS.from} durationInFrames={SCENE_LISTINGS.dur}>
        <ListingsScene data={data} config={config} />
      </Sequence>

      <Sequence from={SCENE_ORDERS.from} durationInFrames={SCENE_ORDERS.dur}>
        <OrdersScene data={data} config={config} />
      </Sequence>

      <Sequence from={SCENE_DASHBOARD.from} durationInFrames={SCENE_DASHBOARD.dur}>
        <DashboardScene data={data} config={config} />
      </Sequence>

      <Sequence from={SCENE_CTA.from} durationInFrames={SCENE_CTA.dur}>
        <CTAScene data={data} config={config} />
      </Sequence>
    </AbsoluteFill>
  );
};
