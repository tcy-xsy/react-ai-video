import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Easing,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {type ProductConfig, type ProductVideoData} from '../types/product';

// ── 默认帧数（初始预览用，实际由音频时长决定）─────────────────────────────────
export const PRODUCT_DEFAULT_FRAMES = 900;

// ── 按比例分配场景时间 ─────────────────────────────────────────────────────────
function getSceneTiming(totalFrames: number) {
  const pcts = [0.10, 0.12, 0.17, 0.23, 0.13, 0.13, 0.12];
  const raw = pcts.map((p) => Math.max(30, Math.round(totalFrames * p)));
  const sum = raw.reduce((a, b) => a + b, 0);
  const scale = totalFrames / sum;
  const durs = raw.map((d) => Math.round(d * scale));
  const used = durs.slice(0, -1).reduce((a, b) => a + b, 0);
  durs[durs.length - 1] = totalFrames - used;

  let from = 0;
  return durs.map((dur) => {
    const r = {from, dur};
    from += dur;
    return r;
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// 辅助动画组件
// ══════════════════════════════════════════════════════════════════════════════

/** 粒子光效 */
function Particles({frame, count = 24, color = '#f59e0b', area = 100}: {
  frame: number; count?: number; color?: string; area?: number;
}) {
  return (
    <>
      {Array.from({length: count}, (_, i) => {
        const seed = (i + 1) * 137.508;
        const x = (seed * 7.3) % area;
        const y = (seed * 11.7) % area;
        const size = 2 + (seed % 5);
        const speed = 0.4 + (i % 4) * 0.25;
        const delay = i * 3;
        const cycle = 70;
        const t = ((frame - delay) % cycle + cycle) % cycle;
        const opacity = interpolate(t, [0, 15, 50, cycle], [0, 0.9, 0.5, 0], {
          extrapolateRight: 'clamp',
        });
        const ty = interpolate(t, [0, cycle], [0, -40 * speed]);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: `${x}%`,
              top: `${y}%`,
              width: size,
              height: size,
              borderRadius: '50%',
              background: color,
              opacity: frame < delay ? 0 : opacity,
              transform: `translateY(${ty}px)`,
              boxShadow: `0 0 ${size * 3}px ${color}`,
            }}
          />
        );
      })}
    </>
  );
}

/** 光束横扫 */
function LightSweep({frame, start, duration = 40, color = '#ffffff'}: {
  frame: number; start: number; duration?: number; color?: string;
}) {
  const x = interpolate(frame, [start, start + duration], [-20, 120], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  if (frame < start || frame > start + duration + 10) return null;
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none'}}>
      <div style={{
        position: 'absolute', top: 0, left: `${x}%`,
        width: '18%', height: '100%',
        background: `linear-gradient(90deg, transparent, ${color}15, ${color}30, ${color}15, transparent)`,
        transform: 'skewX(-15deg)',
      }} />
    </div>
  );
}

/** 逐词飞入 */
function WordByWord({text, frame, startFrame = 0, perWord = 5, style}: {
  text: string; frame: number; startFrame?: number; perWord?: number;
  style?: React.CSSProperties;
}) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <div style={{display: 'flex', flexWrap: 'wrap', gap: '0 0.35em', ...style}}>
      {words.map((w, i) => {
        const wf = startFrame + i * perWord;
        const o = interpolate(frame, [wf, wf + 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
        const y = interpolate(frame, [wf, wf + 8], [24, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
        return (
          <span key={i} style={{opacity: o, transform: `translateY(${y}px)`, display: 'inline-block'}}>
            {w}
          </span>
        );
      })}
    </div>
  );
}

/** 数字滚动计数 */
function CountUp({value, frame, start, duration = 60, prefix = '', suffix = '', style}: {
  value: number; frame: number; start: number; duration?: number;
  prefix?: string; suffix?: string; style?: React.CSSProperties;
}) {
  const p = interpolate(frame, [start, start + duration], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });
  return <span style={style}>{prefix}{Math.round(p * value).toLocaleString()}{suffix}</span>;
}

/** 呼吸脉冲 */
function pulse(frame: number, speed = 0.08, min = 0.85, max = 1) {
  return min + (max - min) * (0.5 + 0.5 * Math.sin(frame * speed));
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 1: 冲击开场
// ══════════════════════════════════════════════════════════════════════════════
function OpenerScene({data, config}: {data: ProductVideoData; config: ProductConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  // 背景闪光
  const flashOpacity = interpolate(frame, [0, 6, 18], [1, 0.9, 0], {extrapolateRight: 'clamp'});

  // 品牌名冲击
  const nameS = spring({frame: frame - 5, fps, config: {damping: 12, stiffness: 200, mass: 0.6}});
  const nameScale = interpolate(nameS, [0, 1], [3, 1]);
  const nameOpacity = interpolate(nameS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'});

  // 副标题
  const subOpacity = interpolate(frame, [30, 50], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      {/* 闪光 */}
      <div style={{position: 'absolute', inset: 0, background: config.primaryColor, opacity: flashOpacity}} />

      {/* 网格背景 */}
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: `linear-gradient(${config.primaryColor}12 1px, transparent 1px), linear-gradient(90deg, ${config.primaryColor}12 1px, transparent 1px)`,
        backgroundSize: '60px 60px',
        opacity: interpolate(frame, [10, 40], [0, 0.5], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
      }} />

      <Particles frame={frame} count={30} color={config.primaryColor} />

      {/* 品牌名 */}
      <div style={{
        position: 'absolute', inset: 0,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
      }}>
        <div style={{
          fontSize: 110, fontWeight: 900, letterSpacing: '-3px',
          color: config.textColor,
          transform: `scale(${nameScale})`,
          opacity: nameOpacity,
          textShadow: `0 0 60px ${config.primaryColor}88`,
        }}>
          {data.brand || data.name}
        </div>

        <div style={{
          marginTop: 20, fontSize: 30, letterSpacing: '6px',
          color: config.primaryColor, opacity: subOpacity, fontWeight: 300,
        }}>
          {data.brand ? data.name : data.tagline}
        </div>
      </div>

      <LightSweep frame={frame} start={15} duration={35} color={config.primaryColor} />
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 2: 痛点共鸣
// ══════════════════════════════════════════════════════════════════════════════
function PainPointScene({data, config}: {data: ProductVideoData; config: ProductConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const painText = data.painPoint || `还在为选择${data.name}而犹豫？`;

  // "解决方案来了" 弹入
  const solveDelay = Math.min(60, painText.length * 5 + 15);
  const solveS = spring({frame: frame - solveDelay, fps, config: {damping: 14, stiffness: 180}});
  const solveScale = interpolate(solveS, [0, 1], [0.5, 1]);
  const solveOpacity = interpolate(solveS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{
      background: `radial-gradient(ellipse 80% 60% at 50% 50%, ${config.accentColor}15, #0a0a0a)`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', padding: '0 160px',
    }}>
      {/* 痛点文字逐词飞入 */}
      <WordByWord
        text={painText}
        frame={frame}
        startFrame={5}
        perWord={5}
        style={{
          fontSize: 52, fontWeight: 700, color: '#e2e8f0',
          textAlign: 'center', lineHeight: 1.5,
        }}
      />

      {/* 分隔线 */}
      <div style={{
        width: interpolate(frame, [solveDelay - 10, solveDelay], [0, 200], {
          extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
        }),
        height: 3, borderRadius: 2, marginTop: 40, marginBottom: 40,
        background: `linear-gradient(90deg, transparent, ${config.primaryColor}, transparent)`,
      }} />

      {/* "解决方案来了" */}
      <div style={{
        fontSize: 64, fontWeight: 900,
        background: `linear-gradient(135deg, ${config.primaryColor}, ${config.accentColor})`,
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        transform: `scale(${solveScale})`, opacity: solveOpacity,
      }}>
        解决方案来了
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 3: 产品登场
// ══════════════════════════════════════════════════════════════════════════════
function RevealScene({data, config, images}: {
  data: ProductVideoData; config: ProductConfig; images: string[];
}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const mainImg = images[0];

  // 产品图从中心爆发放大
  const imgS = spring({frame: frame - 5, fps, config: {damping: 14, stiffness: 100}});
  const imgScale = interpolate(imgS, [0, 1], [0.3, 1]);
  const imgOpacity = interpolate(imgS, [0, 0.15], [0, 1], {extrapolateRight: 'clamp'});

  // 产品名
  const nameS = spring({frame: frame - 25, fps, config: {damping: 16, stiffness: 140}});
  const nameX = interpolate(nameS, [0, 1], [80, 0]);

  // 标语
  const tagOpacity = interpolate(frame, [40, 65], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  // 价格
  const priceS = spring({frame: frame - 55, fps, config: {damping: 10, stiffness: 200, mass: 0.5}});

  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      {/* 背景辐射光 */}
      <div style={{
        position: 'absolute', inset: 0,
        background: `radial-gradient(circle at 50% 50%, ${config.primaryColor}18, transparent 65%)`,
      }} />

      <Particles frame={frame} count={35} color={config.primaryColor} />

      {/* 产品图 */}
      <div style={{
        position: 'absolute', left: '5%', top: '8%', width: '50%', height: '84%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transform: `scale(${imgScale})`, opacity: imgOpacity,
      }}>
        {mainImg ? (
          <Img src={mainImg} style={{
            maxWidth: '100%', maxHeight: '100%', objectFit: 'contain',
            borderRadius: 20,
            boxShadow: `0 20px 80px ${config.primaryColor}44`,
          }} />
        ) : (
          <div style={{
            width: 400, height: 400, borderRadius: 20,
            background: `linear-gradient(135deg, ${config.primaryColor}22, ${config.primaryColor}08)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 120,
          }}>📦</div>
        )}
      </div>

      <LightSweep frame={frame} start={20} duration={50} color={config.primaryColor} />

      {/* 右侧文字 */}
      <div style={{
        position: 'absolute', right: '5%', top: 0, width: '42%', height: '100%',
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        padding: '0 40px',
      }}>
        <div style={{
          fontSize: 72, fontWeight: 900, color: config.textColor,
          lineHeight: 1.15, marginBottom: 16,
          transform: `translateX(${nameX}px)`,
          opacity: interpolate(nameS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
        }}>
          {data.name}
        </div>

        <div style={{
          fontSize: 28, color: '#94a3b8', lineHeight: 1.6, opacity: tagOpacity,
          marginBottom: 24,
        }}>
          {data.tagline}
        </div>

        {data.price && (
          <div style={{
            display: 'flex', alignItems: 'baseline', gap: 16,
            transform: `scale(${interpolate(priceS, [0, 1], [0.6, 1])})`,
            opacity: interpolate(priceS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
            transformOrigin: 'left bottom',
          }}>
            {data.originalPrice && (
              <span style={{
                fontSize: 32, color: '#64748b', textDecoration: 'line-through',
              }}>{data.originalPrice}</span>
            )}
            <span style={{fontSize: 72, fontWeight: 900, color: config.accentColor}}>
              {data.price}
            </span>
            {data.discount && (
              <span style={{
                fontSize: 22, fontWeight: 700, color: '#fff',
                background: config.accentColor, padding: '6px 16px',
                borderRadius: 8, transform: 'rotate(-3deg)', display: 'inline-block',
              }}>{data.discount}</span>
            )}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 4: 卖点轰炸
// ══════════════════════════════════════════════════════════════════════════════
function FeaturesScene({data, config, images}: {
  data: ProductVideoData; config: ProductConfig; images: string[];
}) {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const sideImg = images[1] ?? images[0];

  // 每个卖点动画间隔（根据场景时长自适应）
  const perFeature = Math.max(15, Math.floor((durationInFrames - 40) / Math.max(data.features.length, 1)));

  return (
    <AbsoluteFill style={{
      background: `linear-gradient(160deg, #080808 50%, ${config.bgColor})`,
      display: 'flex',
    }}>
      {/* 左侧图片 */}
      <div style={{width: '38%', position: 'relative', overflow: 'hidden'}}>
        {sideImg ? (
          <>
            <Img src={sideImg} style={{
              width: '100%', height: '100%', objectFit: 'cover',
              transform: `scale(${1 + frame * 0.0003})`,
            }} />
            <div style={{
              position: 'absolute', inset: 0,
              background: 'linear-gradient(90deg, transparent 40%, #080808)',
            }} />
          </>
        ) : (
          <div style={{
            width: '100%', height: '100%',
            background: `linear-gradient(135deg, ${config.primaryColor}11, transparent)`,
          }} />
        )}
      </div>

      {/* 右侧卖点 */}
      <div style={{
        flex: 1, display: 'flex', flexDirection: 'column',
        justifyContent: 'center', padding: '40px 80px 40px 50px', gap: 8,
      }}>
        {/* 标题 */}
        <div style={{
          fontSize: 46, fontWeight: 800, color: config.textColor, marginBottom: 24,
          opacity: interpolate(frame, [0, 20], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
          transform: `translateY(${interpolate(frame, [0, 20], [20, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}px)`,
        }}>
          为什么选择 {data.name}
        </div>

        {data.features.map((feat, i) => {
          const delay = 20 + i * perFeature;
          const s = spring({frame: frame - delay, fps, config: {damping: 16, stiffness: 140}});
          const opacity = interpolate(s, [0, 0.25], [0, 1], {extrapolateRight: 'clamp'});
          const x = interpolate(s, [0, 1], [80, 0]);

          return (
            <div key={i} style={{
              opacity, transform: `translateX(${x}px)`,
              display: 'flex', alignItems: 'center', gap: 24,
              padding: '18px 24px',
              background: `rgba(255,255,255,0.025)`,
              borderLeft: `4px solid ${config.primaryColor}`,
              borderRadius: '0 14px 14px 0',
              marginBottom: 4,
            }}>
              <span style={{
                fontSize: 44, lineHeight: 1, flexShrink: 0,
                transform: `scale(${interpolate(s, [0, 1], [0.4, 1])})`,
              }}>{feat.icon}</span>
              <div>
                <div style={{fontSize: 26, fontWeight: 700, color: config.textColor, marginBottom: 2}}>
                  {feat.title}
                </div>
                <div style={{fontSize: 19, color: '#94a3b8', lineHeight: 1.4}}>{feat.desc}</div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 5: 信任背书
// ══════════════════════════════════════════════════════════════════════════════
function SocialProofScene({data, config}: {data: ProductVideoData; config: ProductConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const ratingVal = parseFloat(data.rating ?? '4.9') || 4.9;
  const soldVal = parseInt((data.soldCount ?? '128000').replace(/,/g, '')) || 128000;
  const fullStars = Math.floor(ratingVal);

  return (
    <AbsoluteFill style={{
      background: `radial-gradient(ellipse 90% 70% at 50% 45%, ${config.primaryColor}12, #0a0a0a)`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: 40,
    }}>
      <Particles frame={frame} count={18} color={config.primaryColor} />

      {/* 标题 */}
      <div style={{
        fontSize: 48, fontWeight: 800, color: config.textColor,
        opacity: interpolate(frame, [0, 20], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
      }}>用户都在买</div>

      {/* 星级 */}
      <div style={{display: 'flex', gap: 12, alignItems: 'center'}}>
        {Array.from({length: 5}, (_, i) => {
          const starS = spring({frame: frame - 15 - i * 8, fps, config: {damping: 10, stiffness: 200}});
          return (
            <span key={i} style={{
              fontSize: 64,
              transform: `scale(${interpolate(starS, [0, 1], [0, 1])}) rotate(${interpolate(starS, [0, 1], [-90, 0])}deg)`,
              opacity: interpolate(starS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
              filter: i < fullStars ? 'none' : 'grayscale(0.8)',
            }}>⭐</span>
          );
        })}
        <span style={{
          fontSize: 56, fontWeight: 900, color: config.primaryColor, marginLeft: 16,
          opacity: interpolate(frame, [55, 70], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        }}>
          {ratingVal}
        </span>
      </div>

      {/* 销量+好评 */}
      <div style={{display: 'flex', gap: 80, marginTop: 16}}>
        <div style={{
          textAlign: 'center',
          opacity: interpolate(frame, [50, 70], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        }}>
          <div style={{fontSize: 72, fontWeight: 900, color: config.textColor, lineHeight: 1}}>
            <CountUp value={soldVal} frame={frame} start={50} duration={80} suffix="+" />
          </div>
          <div style={{fontSize: 24, color: '#64748b', marginTop: 12}}>累计已售</div>
        </div>

        <div style={{
          textAlign: 'center',
          opacity: interpolate(frame, [65, 85], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        }}>
          <div style={{fontSize: 72, fontWeight: 900, color: '#22c55e', lineHeight: 1}}>
            <CountUp value={99} frame={frame} start={65} duration={50} suffix="%" />
          </div>
          <div style={{fontSize: 24, color: '#64748b', marginTop: 12}}>好评率</div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 6: 稀缺紧迫
// ══════════════════════════════════════════════════════════════════════════════
function UrgencyScene({data, config}: {data: ProductVideoData; config: ProductConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const stockNum = parseInt(data.stockLeft ?? '38') || 38;

  // 背景红色脉冲
  const bgPulse = pulse(frame, 0.12, 0.03, 0.08);

  // 库存进度条（逐渐耗尽）
  const barWidth = interpolate(frame, [30, 100], [40, Math.max(5, (stockNum / 200) * 100)], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });

  // 倒计时数字
  const timerS = spring({frame: frame - 10, fps, config: {damping: 16, stiffness: 120}});

  // "仅剩" 弹入
  const stockS = spring({frame: frame - 40, fps, config: {damping: 12, stiffness: 180}});

  return (
    <AbsoluteFill style={{
      background: '#0a0a0a', overflow: 'hidden',
    }}>
      {/* 红色脉冲背景 */}
      <div style={{
        position: 'absolute', inset: 0,
        background: `radial-gradient(ellipse 80% 60% at 50% 50%, ${config.accentColor}, transparent 70%)`,
        opacity: bgPulse,
      }} />

      <div style={{
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        height: '100%', gap: 32, padding: '0 120px',
      }}>
        {/* 🔥 限时特惠 */}
        <div style={{
          fontSize: 56, fontWeight: 900,
          color: config.accentColor,
          opacity: interpolate(timerS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
          transform: `scale(${interpolate(timerS, [0, 1], [0.5, 1])})`,
          textShadow: `0 0 40px ${config.accentColor}66`,
        }}>
          🔥 {data.discount || '限时特惠'} 🔥
        </div>

        {/* 倒计时 */}
        <div style={{
          display: 'flex', gap: 16, marginTop: 8,
          opacity: interpolate(frame, [20, 40], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        }}>
          {['23', '59', '47'].map((n, i) => (
            <React.Fragment key={i}>
              <div style={{
                background: 'rgba(255,255,255,0.08)',
                border: `2px solid ${config.accentColor}55`,
                borderRadius: 16, padding: '16px 24px',
                minWidth: 96, textAlign: 'center',
              }}>
                <div style={{
                  fontSize: 56, fontWeight: 900, color: config.textColor,
                  fontVariantNumeric: 'tabular-nums',
                }}>
                  {String(Math.max(0, parseInt(n) - Math.floor(frame / 30))).padStart(2, '0')}
                </div>
                <div style={{fontSize: 16, color: '#64748b', marginTop: 4}}>
                  {['时', '分', '秒'][i]}
                </div>
              </div>
              {i < 2 && <span style={{fontSize: 48, color: config.accentColor, alignSelf: 'center'}}>:</span>}
            </React.Fragment>
          ))}
        </div>

        {/* 库存进度条 */}
        <div style={{
          width: '60%', marginTop: 24,
          opacity: interpolate(stockS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
          transform: `scale(${interpolate(stockS, [0, 1], [0.8, 1])})`,
        }}>
          <div style={{
            display: 'flex', justifyContent: 'space-between', marginBottom: 12,
          }}>
            <span style={{fontSize: 28, fontWeight: 700, color: config.textColor}}>
              仅剩 <span style={{color: config.accentColor, fontSize: 40}}>{stockNum}</span> 件
            </span>
            <span style={{fontSize: 22, color: '#64748b'}}>库存紧张</span>
          </div>
          <div style={{
            height: 16, borderRadius: 8,
            background: 'rgba(255,255,255,0.08)',
            overflow: 'hidden',
          }}>
            <div style={{
              height: '100%', borderRadius: 8,
              width: `${barWidth}%`,
              background: `linear-gradient(90deg, ${config.accentColor}, ${config.primaryColor})`,
              boxShadow: `0 0 20px ${config.accentColor}88`,
              opacity: pulse(frame, 0.15, 0.7, 1),
            }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 7: 终极行动
// ══════════════════════════════════════════════════════════════════════════════
function CTAScene({data, config, images}: {
  data: ProductVideoData; config: ProductConfig; images: string[];
}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const bgImg = images[0];

  // 产品名
  const nameS = spring({frame, fps, config: {damping: 16, stiffness: 100}});

  // 价格冲击
  const priceS = spring({frame: frame - 15, fps, config: {damping: 10, stiffness: 200, mass: 0.5}});
  const priceScale = interpolate(priceS, [0, 1], [0.4, 1]);

  // CTA 按钮心跳
  const btnScale = pulse(frame, 0.1, 0.95, 1.05);

  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {/* 背景 */}
      {bgImg ? (
        <Img src={bgImg} style={{
          width: '100%', height: '100%', objectFit: 'cover',
          filter: 'brightness(0.2) blur(8px)', transform: 'scale(1.1)',
        }} />
      ) : (
        <div style={{position: 'absolute', inset: 0, background: config.bgColor}} />
      )}

      <div style={{
        position: 'absolute', inset: 0,
        background: `radial-gradient(ellipse 70% 70% at 50% 50%, ${config.primaryColor}20, transparent 70%)`,
      }} />

      <Particles frame={frame} count={20} color={config.primaryColor} />

      {/* 内容 */}
      <div style={{
        position: 'relative', zIndex: 1,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        height: '100%', gap: 20, textAlign: 'center',
      }}>
        <div style={{
          fontSize: 40, color: '#94a3b8',
          opacity: interpolate(nameS, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
        }}>
          {data.brand ?? ''}
        </div>

        <div style={{
          fontSize: 80, fontWeight: 900, color: config.textColor,
          transform: `scale(${interpolate(nameS, [0, 1], [0.8, 1])})`,
          opacity: interpolate(nameS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
          letterSpacing: '-2px',
        }}>
          {data.name}
        </div>

        {/* 价格区 */}
        {data.price && (
          <div style={{
            display: 'flex', alignItems: 'baseline', gap: 20, marginTop: 8,
            transform: `scale(${priceScale})`,
            opacity: interpolate(priceS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
          }}>
            {data.originalPrice && (
              <span style={{fontSize: 36, color: '#64748b', textDecoration: 'line-through'}}>
                {data.originalPrice}
              </span>
            )}
            <span style={{fontSize: 96, fontWeight: 900, color: config.accentColor}}>
              {data.price}
            </span>
          </div>
        )}

        {/* CTA 按钮 */}
        <div style={{
          marginTop: 24,
          padding: '24px 80px',
          background: `linear-gradient(135deg, ${config.primaryColor}, ${config.accentColor})`,
          borderRadius: 18, fontSize: 42, fontWeight: 800,
          color: '#fff', letterSpacing: '3px',
          boxShadow: `0 16px 60px ${config.accentColor}66`,
          transform: `scale(${btnScale})`,
          opacity: interpolate(frame, [30, 50], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        }}>
          {data.cta}
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// 主 Composition
// ══════════════════════════════════════════════════════════════════════════════
export type ProductCompositionProps = {
  data: ProductVideoData;
  config: ProductConfig;
  images: string[];
  audioUrl?: string;
  durationInFrames: number;
  fps: number;
};

export const ProductComposition: React.FC<ProductCompositionProps> = ({
  data, config, images, audioUrl, durationInFrames,
}) => {
  const scenes = getSceneTiming(durationInFrames);

  return (
    <AbsoluteFill style={{
      background: config.bgColor,
      fontFamily: '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
    }}>
      {audioUrl && <Audio src={audioUrl} />}

      <Sequence from={scenes[0].from} durationInFrames={scenes[0].dur}>
        <OpenerScene data={data} config={config} />
      </Sequence>

      <Sequence from={scenes[1].from} durationInFrames={scenes[1].dur}>
        <PainPointScene data={data} config={config} />
      </Sequence>

      <Sequence from={scenes[2].from} durationInFrames={scenes[2].dur}>
        <RevealScene data={data} config={config} images={images} />
      </Sequence>

      <Sequence from={scenes[3].from} durationInFrames={scenes[3].dur}>
        <FeaturesScene data={data} config={config} images={images} />
      </Sequence>

      <Sequence from={scenes[4].from} durationInFrames={scenes[4].dur}>
        <SocialProofScene data={data} config={config} />
      </Sequence>

      <Sequence from={scenes[5].from} durationInFrames={scenes[5].dur}>
        <UrgencyScene data={data} config={config} />
      </Sequence>

      <Sequence from={scenes[6].from} durationInFrames={scenes[6].dur}>
        <CTAScene data={data} config={config} images={images} />
      </Sequence>
    </AbsoluteFill>
  );
};
