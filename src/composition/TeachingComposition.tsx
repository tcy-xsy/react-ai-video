import React from 'react';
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
import type {TeachingVideoData, TeachingConfig, TeachingTask, TeachingStep} from '../types/teaching';
import {DEFAULT_TEACHING_CONFIG} from '../types/teaching';

export const TEACHING_DEFAULT_FRAMES = 900;

// ── 时间轴 ──────────────────────────────────────────────────────────────────
type Segment = {
  type: 'cover' | 'overview' | 'task-title' | 'step' | 'summary';
  from: number;
  dur: number;
  taskIndex?: number;
  stepIndex?: number;
};

function buildTimeline(tasks: TeachingTask[], totalFrames: number, fps: number): Segment[] {
  const coverDur = fps * 3;
  const overviewDur = fps * 3;
  const titleDurEach = fps * 2;
  const summaryDur = fps * 3;
  const totalSteps = tasks.reduce((s, t) => s + t.steps.length, 0);
  const fixedFrames = coverDur + overviewDur + tasks.length * titleDurEach + summaryDur;
  const contentFrames = Math.max(0, totalFrames - fixedFrames);
  const stepDur = totalSteps > 0 ? Math.max(fps * 3, Math.floor(contentFrames / totalSteps)) : fps * 3;

  const segs: Segment[] = [];
  let from = 0;
  segs.push({type: 'cover', from, dur: coverDur}); from += coverDur;
  segs.push({type: 'overview', from, dur: overviewDur}); from += overviewDur;
  tasks.forEach((task, ti) => {
    segs.push({type: 'task-title', from, dur: titleDurEach, taskIndex: ti}); from += titleDurEach;
    task.steps.forEach((_, si) => {
      const isLast = ti === tasks.length - 1 && si === task.steps.length - 1;
      const d = isLast ? Math.max(stepDur, totalFrames - from - summaryDur) : stepDur;
      segs.push({type: 'step', from, dur: d, taskIndex: ti, stepIndex: si}); from += d;
    });
  });
  segs.push({type: 'summary', from, dur: Math.max(summaryDur, totalFrames - from)});
  return segs;
}

// 任务配色（循环使用）
const TASK_COLORS = [
  {main: '#06b6d4', glow: '#06b6d422'},  // cyan
  {main: '#8b5cf6', glow: '#8b5cf622'},  // violet
  {main: '#10b981', glow: '#10b98122'},  // emerald
  {main: '#f59e0b', glow: '#f59e0b22'},  // amber
  {main: '#ec4899', glow: '#ec489922'},  // pink
  {main: '#3b82f6', glow: '#3b82f622'},  // blue
];
const getTaskColor = (i: number) => TASK_COLORS[i % TASK_COLORS.length];

// ══════════════════════════════════════════════════════════════════════════════
// 辅助组件
// ══════════════════════════════════════════════════════════════════════════════

/** 动态浮动粒子背景 */
function FloatingParticles({color, count = 8}: {color: string; count?: number}) {
  const frame = useCurrentFrame();
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none'}}>
      {Array.from({length: count}).map((_, i) => {
        const x = (i * 237 + 100) % 1920;
        const baseY = (i * 173 + 200) % 1080;
        const size = 4 + (i % 4) * 3;
        const speed = 0.3 + (i % 3) * 0.2;
        const y = baseY + Math.sin((frame * speed + i * 50) * 0.02) * 40;
        const opacity = 0.15 + Math.sin((frame * 0.03 + i * 0.8)) * 0.1;
        return (
          <div key={i} style={{
            position: 'absolute', left: x, top: y,
            width: size, height: size, borderRadius: '50%',
            background: color, opacity,
            boxShadow: `0 0 ${size * 3}px ${color}`,
          }} />
        );
      })}
    </div>
  );
}

/** 装饰性连接线 SVG */
function CircuitLines({color}: {color: string}) {
  const frame = useCurrentFrame();
  const dashOffset = frame * 0.5;
  return (
    <svg style={{position: 'absolute', inset: 0, opacity: 0.06, pointerEvents: 'none'}}
      viewBox="0 0 1920 1080" preserveAspectRatio="none">
      <line x1="0" y1="200" x2="1920" y2="200" stroke={color} strokeWidth="1"
        strokeDasharray="12 8" strokeDashoffset={dashOffset} />
      <line x1="0" y1="880" x2="1920" y2="880" stroke={color} strokeWidth="1"
        strokeDasharray="12 8" strokeDashoffset={-dashOffset} />
      <line x1="300" y1="0" x2="300" y2="1080" stroke={color} strokeWidth="1"
        strokeDasharray="8 12" strokeDashoffset={dashOffset * 0.7} />
      <circle cx="300" cy="200" r="4" fill={color} opacity="0.5" />
      <circle cx="300" cy="880" r="4" fill={color} opacity="0.5" />
    </svg>
  );
}

/** 光晕背景 */
function GlowOrb({color, x, y, size, frame}: {color: string; x: string; y: string; size: number; frame: number}) {
  const scale = 1 + Math.sin(frame * 0.04) * 0.15;
  return (
    <div style={{
      position: 'absolute', left: x, top: y,
      width: size, height: size, borderRadius: '50%',
      background: `radial-gradient(circle, ${color}20, transparent 70%)`,
      transform: `translate(-50%, -50%) scale(${scale})`,
      pointerEvents: 'none',
    }} />
  );
}

function SpringIn({
  children, frame, delay = 0, direction = 'up',
}: {
  children: React.ReactNode; frame: number;
  delay?: number; direction?: 'up' | 'down' | 'left' | 'right' | 'scale';
}) {
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - delay, fps, config: {damping: 18, stiffness: 120, mass: 0.8}});
  const opacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});
  let transform = '';
  if (direction === 'up')    transform = `translateY(${interpolate(s, [0, 1], [60, 0])}px)`;
  if (direction === 'down')  transform = `translateY(${interpolate(s, [0, 1], [-60, 0])}px)`;
  if (direction === 'left')  transform = `translateX(${interpolate(s, [0, 1], [-80, 0])}px)`;
  if (direction === 'right') transform = `translateX(${interpolate(s, [0, 1], [80, 0])}px)`;
  if (direction === 'scale') transform = `scale(${interpolate(s, [0, 1], [0.4, 1])})`;
  return <div style={{opacity, transform}}>{children}</div>;
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 1: 封面
// ══════════════════════════════════════════════════════════════════════════════
function CoverScene({data, config}: {data: TeachingVideoData; config: TeachingConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const titleS = spring({frame, fps, config: {damping: 14, stiffness: 90}});
  const subOpacity = interpolate(frame, [25, 50], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const lineW = interpolate(frame, [15, 55], [0, 600], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});

  return (
    <AbsoluteFill style={{
      background: `radial-gradient(ellipse 100% 80% at 50% 35%, ${config.primaryColor}15, transparent 65%), ${config.bgColor}`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
    }}>
      <FloatingParticles color={config.primaryColor} count={12} />
      <GlowOrb color={config.primaryColor} x="30%" y="30%" size={500} frame={frame} />
      <GlowOrb color={config.accentColor} x="70%" y="65%" size={400} frame={frame} />
      <CircuitLines color={config.primaryColor} />

      {/* 顶部装饰 */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 5,
        background: `linear-gradient(90deg, transparent 5%, ${config.primaryColor}, ${config.accentColor}, transparent 95%)`,
        opacity: interpolate(frame, [0, 30], [0, 1], {extrapolateRight: 'clamp'}),
      }} />

      {/* 学科标签 */}
      <SpringIn frame={frame} delay={5} direction="down">
        <div style={{
          fontSize: 28, letterSpacing: '8px', color: `${config.primaryColor}bb`,
          fontWeight: 400, marginBottom: 24,
          padding: '8px 28px', borderRadius: 100,
          border: `1px solid ${config.primaryColor}33`,
          background: `${config.primaryColor}0a`,
        }}>
          {data.subject}
        </div>
      </SpringIn>

      {/* 课程标题 */}
      <div style={{
        fontSize: 100, fontWeight: 900, letterSpacing: '-3px',
        background: `linear-gradient(135deg, #ffffff 30%, ${config.primaryColor} 70%, ${config.accentColor})`,
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        transform: `scale(${interpolate(titleS, [0, 1], [0.75, 1])})`,
        opacity: interpolate(titleS, [0, 0.15], [0, 1], {extrapolateRight: 'clamp'}),
        textAlign: 'center', lineHeight: 1.2,
        textShadow: 'none',
      }}>
        {data.courseTitle}
      </div>

      {/* 分割线 */}
      <div style={{
        width: lineW, height: 3, borderRadius: 2, marginTop: 28,
        background: `linear-gradient(90deg, transparent, ${config.accentColor}, ${config.primaryColor}, transparent)`,
      }} />

      {/* 讲师 & 任务数 */}
      <div style={{
        display: 'flex', gap: 32, marginTop: 32, opacity: subOpacity,
      }}>
        {data.instructor && (
          <div style={{
            fontSize: 24, color: '#94a3b8',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <span style={{fontSize: 28}}>👨‍🏫</span> {data.instructor}
          </div>
        )}
        <div style={{
          fontSize: 24, color: config.textColor,
          background: 'rgba(255,255,255,0.06)',
          border: `1px solid ${config.primaryColor}33`,
          padding: '8px 28px', borderRadius: 100,
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <span style={{fontSize: 22}}>📚</span> 共 {data.tasks.length} 个教学任务
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 2: 任务总览（卡片式布局）
// ══════════════════════════════════════════════════════════════════════════════
function TaskOverviewScene({data, config}: {data: TeachingVideoData; config: TeachingConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  return (
    <AbsoluteFill style={{
      background: `linear-gradient(160deg, ${config.bgColor}, #0c1a2e)`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: '0 100px', gap: 36,
    }}>
      <FloatingParticles color={config.primaryColor} count={6} />
      <CircuitLines color={config.primaryColor} />

      <SpringIn frame={frame} direction="up">
        <div style={{textAlign: 'center', marginBottom: 8}}>
          <div style={{fontSize: 52, fontWeight: 800, color: config.textColor}}>教学任务总览</div>
          <div style={{fontSize: 20, color: '#64748b', marginTop: 6, letterSpacing: '3px'}}>
            LEARNING ROADMAP
          </div>
        </div>
      </SpringIn>

      {/* 横向卡片 或 2x2 网格 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: data.tasks.length <= 4 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)',
        gap: 24, width: '100%', maxWidth: 1500,
      }}>
        {data.tasks.map((task, i) => {
          const tc = getTaskColor(i);
          const s = spring({
            frame: frame - 15 - i * 12, fps,
            config: {damping: 16, stiffness: 130, mass: 0.8},
          });
          const opacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});
          const y = interpolate(s, [0, 1], [50, 0]);

          return (
            <div key={i} style={{
              opacity, transform: `translateY(${y}px)`,
              padding: '28px 32px',
              background: `linear-gradient(135deg, ${tc.glow}, rgba(255,255,255,0.02))`,
              border: `1px solid ${tc.main}44`,
              borderRadius: 20,
              position: 'relative', overflow: 'hidden',
            }}>
              {/* 左侧色条 */}
              <div style={{
                position: 'absolute', left: 0, top: 0, bottom: 0, width: 5,
                background: `linear-gradient(180deg, ${tc.main}, ${tc.main}66)`,
                borderRadius: '20px 0 0 20px',
              }} />

              <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
                {/* 编号圆 */}
                {config.showTaskNumbers && (
                  <div style={{
                    width: 52, height: 52, borderRadius: '50%',
                    background: `linear-gradient(135deg, ${tc.main}, ${tc.main}88)`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 24, fontWeight: 800, color: '#fff',
                    flexShrink: 0,
                    boxShadow: `0 4px 20px ${tc.main}44`,
                  }}>
                    {task.taskNumber}
                  </div>
                )}
                <div>
                  <div style={{fontSize: 28, fontWeight: 700, color: config.textColor, lineHeight: 1.3}}>
                    {task.title}
                  </div>
                  <div style={{fontSize: 16, color: '#64748b', marginTop: 6, display: 'flex', gap: 12}}>
                    {config.showPageRefs && task.pageRef && <span>📖 {task.pageRef}</span>}
                    <span>📝 {task.steps.length} 个步骤</span>
                  </div>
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
// Scene 3: 任务标题卡（全屏冲击感）
// ══════════════════════════════════════════════════════════════════════════════
function TaskTitleCard({task, config, totalTasks}: {task: TeachingTask; config: TeachingConfig; totalTasks: number}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tc = getTaskColor(task.taskNumber - 1);
  const badgeS = spring({frame, fps, config: {damping: 12, stiffness: 140}});
  const titleS = spring({frame: frame - 8, fps, config: {damping: 16, stiffness: 110}});
  const objOpacity = interpolate(frame, [20, 45], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  // 顶部任务进度指示器
  const progressDots = Array.from({length: totalTasks});

  return (
    <AbsoluteFill style={{
      background: `radial-gradient(ellipse 80% 60% at 50% 45%, ${tc.main}12, transparent 60%), ${config.bgColor}`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: 24,
    }}>
      <FloatingParticles color={tc.main} count={10} />
      <GlowOrb color={tc.main} x="50%" y="40%" size={600} frame={frame} />

      {/* 任务进度指示 */}
      <div style={{
        position: 'absolute', top: 50, display: 'flex', gap: 16, alignItems: 'center',
        opacity: interpolate(frame, [0, 20], [0, 1], {extrapolateRight: 'clamp'}),
      }}>
        {progressDots.map((_, i) => (
          <div key={i} style={{display: 'flex', alignItems: 'center', gap: 16}}>
            <div style={{
              width: i === task.taskNumber - 1 ? 44 : 32,
              height: i === task.taskNumber - 1 ? 44 : 32,
              borderRadius: '50%',
              background: i < task.taskNumber
                ? `linear-gradient(135deg, ${getTaskColor(i).main}, ${getTaskColor(i).main}88)`
                : 'rgba(255,255,255,0.08)',
              border: i === task.taskNumber - 1 ? `3px solid ${tc.main}` : 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: i === task.taskNumber - 1 ? 20 : 16,
              fontWeight: 700, color: i < task.taskNumber ? '#fff' : '#475569',
              boxShadow: i === task.taskNumber - 1 ? `0 0 20px ${tc.main}44` : 'none',
              transition: 'none',
            }}>
              {i < task.taskNumber - 1 ? '✓' : i + 1}
            </div>
            {i < progressDots.length - 1 && (
              <div style={{
                width: 40, height: 2,
                background: i < task.taskNumber - 1 ? tc.main : 'rgba(255,255,255,0.1)',
              }} />
            )}
          </div>
        ))}
      </div>

      {/* 大编号 */}
      {config.showTaskNumbers && (
        <div style={{
          width: 140, height: 140, borderRadius: '50%',
          background: `linear-gradient(135deg, ${tc.main}, ${tc.main}cc)`,
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column',
          transform: `scale(${interpolate(badgeS, [0, 1], [0, 1])})`,
          boxShadow: `0 12px 60px ${tc.main}55, inset 0 -4px 12px rgba(0,0,0,0.2)`,
        }}>
          <div style={{fontSize: 16, color: 'rgba(255,255,255,0.75)', fontWeight: 500, letterSpacing: '2px'}}>
            TASK
          </div>
          <div style={{fontSize: 56, fontWeight: 900, color: '#fff', lineHeight: 1}}>
            {task.taskNumber}
          </div>
        </div>
      )}

      {/* 标题 */}
      <div style={{
        fontSize: 68, fontWeight: 900, textAlign: 'center',
        background: `linear-gradient(135deg, ${config.textColor}, ${tc.main})`,
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        opacity: interpolate(titleS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
        transform: `translateY(${interpolate(titleS, [0, 1], [30, 0])}px)`,
        lineHeight: 1.2,
      }}>
        {task.title}
      </div>

      {/* 页码 + 目标 */}
      <div style={{opacity: objOpacity, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center', maxWidth: 1000}}>
        {config.showPageRefs && task.pageRef && (
          <div style={{fontSize: 22, color: '#64748b', display: 'flex', alignItems: 'center', gap: 8}}>
            <span>📖</span> 教材 {task.pageRef}
          </div>
        )}
        <div style={{display: 'flex', gap: 20, flexWrap: 'wrap', justifyContent: 'center'}}>
          {task.objectives.map((obj, i) => (
            <div key={i} style={{
              padding: '10px 24px', borderRadius: 12,
              background: `${tc.main}12`, border: `1px solid ${tc.main}33`,
              fontSize: 22, color: '#94a3b8',
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <span style={{color: tc.main}}>🎯</span> {obj}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 4: 步骤详情（左右双栏布局）
// ══════════════════════════════════════════════════════════════════════════════
function StepScene({
  task, step, stepIndex, config,
}: {
  task: TeachingTask; step: TeachingStep; stepIndex: number; config: TeachingConfig;
}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tc = getTaskColor(task.taskNumber - 1);

  const headerS = spring({frame, fps, config: {damping: 18, stiffness: 120}});
  const contentS = spring({frame: frame - 10, fps, config: {damping: 18, stiffness: 110}});
  const extrasS = spring({frame: frame - 25, fps, config: {damping: 20, stiffness: 100}});

  // 打字机效果：内容逐字显示
  const typedChars = Math.floor(interpolate(frame, [18, 18 + step.content.length * 0.6], [0, step.content.length], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  }));
  const visibleContent = step.content.slice(0, typedChars);
  const showCursor = typedChars < step.content.length;

  return (
    <AbsoluteFill style={{
      background: `linear-gradient(160deg, ${config.bgColor}, #0c1a2e)`,
      display: 'flex', flexDirection: 'row',
      padding: '0',
    }}>
      <FloatingParticles color={tc.main} count={5} />

      {/* ── 左侧面板：步骤导航 ── */}
      <div style={{
        width: 340, flexShrink: 0,
        background: `linear-gradient(180deg, ${tc.main}0a, ${tc.main}05)`,
        borderRight: `1px solid ${tc.main}22`,
        padding: '60px 32px',
        display: 'flex', flexDirection: 'column', gap: 20,
        opacity: interpolate(headerS, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
      }}>
        {/* 任务标签 */}
        <div style={{
          fontSize: 16, fontWeight: 600, color: tc.main,
          letterSpacing: '2px', marginBottom: 8,
        }}>
          {config.showTaskNumbers ? `任务 ${task.taskNumber}` : task.title}
        </div>
        <div style={{fontSize: 26, fontWeight: 700, color: config.textColor, lineHeight: 1.3, marginBottom: 16}}>
          {task.title}
        </div>

        {/* 步骤列表（timeline 风格） */}
        {task.steps.map((s, si) => {
          const isCurrent = si === stepIndex;
          const isPast = si < stepIndex;
          return (
            <div key={si} style={{display: 'flex', gap: 14, alignItems: 'flex-start'}}>
              {/* 竖线 + 圆点 */}
              <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0}}>
                <div style={{
                  width: isCurrent ? 28 : 20, height: isCurrent ? 28 : 20,
                  borderRadius: '50%',
                  background: isCurrent
                    ? `linear-gradient(135deg, ${tc.main}, ${tc.main}cc)`
                    : isPast ? tc.main : 'rgba(255,255,255,0.1)',
                  border: isCurrent ? `3px solid ${tc.main}66` : 'none',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 12, fontWeight: 700, color: '#fff',
                  boxShadow: isCurrent ? `0 0 16px ${tc.main}55` : 'none',
                }}>
                  {isPast ? '✓' : si + 1}
                </div>
                {si < task.steps.length - 1 && (
                  <div style={{
                    width: 2, height: 32,
                    background: isPast ? `${tc.main}66` : 'rgba(255,255,255,0.08)',
                  }} />
                )}
              </div>
              <div style={{
                fontSize: isCurrent ? 18 : 16,
                fontWeight: isCurrent ? 700 : 400,
                color: isCurrent ? config.textColor : isPast ? '#64748b' : '#475569',
                paddingTop: isCurrent ? 2 : 0,
                lineHeight: 1.4,
              }}>
                {s.title}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── 右侧主内容 ── */}
      <div style={{
        flex: 1, padding: '60px 80px',
        display: 'flex', flexDirection: 'column',
      }}>
        {/* 步骤进度条 */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 14, marginBottom: 40,
          opacity: interpolate(headerS, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
        }}>
          <div style={{
            padding: '5px 16px', borderRadius: 6,
            background: `${tc.main}22`, border: `1px solid ${tc.main}44`,
            fontSize: 16, fontWeight: 700, color: tc.main,
          }}>
            步骤 {stepIndex + 1}/{task.steps.length}
          </div>
          <div style={{flex: 1, height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.06)'}}>
            <div style={{
              height: '100%', borderRadius: 2,
              width: `${((stepIndex + 1) / task.steps.length) * 100}%`,
              background: `linear-gradient(90deg, ${tc.main}, ${tc.main}88)`,
              boxShadow: `0 0 8px ${tc.main}44`,
            }} />
          </div>
        </div>

        {/* 步骤标题 */}
        <SpringIn frame={frame} delay={5} direction="up">
          <div style={{
            fontSize: 48, fontWeight: 800,
            color: config.textColor, marginBottom: 32,
            lineHeight: 1.3, position: 'relative',
          }}>
            {step.title}
            {/* 标题下划线装饰 */}
            <div style={{
              position: 'absolute', bottom: -8, left: 0,
              width: interpolate(frame, [12, 40], [0, 200], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
              height: 4, borderRadius: 2,
              background: `linear-gradient(90deg, ${tc.main}, transparent)`,
            }} />
          </div>
        </SpringIn>

        {/* 内容区（打字机效果 + 卡片容器） */}
        <div style={{
          opacity: interpolate(contentS, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
          transform: `translateY(${interpolate(contentS, [0, 1], [15, 0])}px)`,
        }}>
          <div style={{
            fontSize: config.stepFontSize + 2, color: '#e2e8f0',
            lineHeight: 2, maxWidth: 1100,
            padding: '28px 36px', borderRadius: 16,
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.06)',
          }}>
            {visibleContent}
            {showCursor && (
              <span style={{
                display: 'inline-block', width: 3, height: '1em',
                background: tc.main, marginLeft: 2,
                opacity: Math.sin(frame * 0.15) > 0 ? 1 : 0,
                verticalAlign: 'text-bottom',
              }} />
            )}
          </div>
        </div>

        {/* 底部：关键术语 + 提示 */}
        <div style={{
          marginTop: 'auto', display: 'flex', gap: 28, alignItems: 'flex-end',
          opacity: interpolate(extrasS, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
          transform: `translateY(${interpolate(extrasS, [0, 1], [15, 0])}px)`,
        }}>
          {step.keyTerms && step.keyTerms.length > 0 && (
            <div style={{flex: 1, display: 'flex', flexWrap: 'wrap', gap: 10}}>
              <span style={{fontSize: 16, color: '#64748b', marginRight: 4, alignSelf: 'center'}}>关键词</span>
              {step.keyTerms.map((term, i) => {
                const termS = spring({frame: frame - 30 - i * 8, fps, config: {damping: 16, stiffness: 140}});
                return (
                  <div key={i} style={{
                    padding: '8px 20px', borderRadius: 10,
                    background: `${tc.main}18`, border: `1px solid ${tc.main}44`,
                    fontSize: 20, fontWeight: 600, color: tc.main,
                    transform: `scale(${interpolate(termS, [0, 1], [0.6, 1])})`,
                    opacity: interpolate(termS, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
                  }}>
                    {term}
                  </div>
                );
              })}
            </div>
          )}

          {config.showTips && step.tips && (
            <div style={{
              padding: '18px 28px', borderRadius: 14,
              background: `linear-gradient(135deg, ${config.accentColor}12, ${config.accentColor}08)`,
              border: `1px solid ${config.accentColor}44`,
              fontSize: 20, color: config.accentColor,
              maxWidth: 480, flexShrink: 0,
              display: 'flex', alignItems: 'flex-start', gap: 12,
              boxShadow: `0 4px 20px ${config.accentColor}11`,
            }}>
              <span style={{
                fontSize: 28,
                transform: `rotate(${Math.sin(frame * 0.08) * 10}deg)`,
                display: 'inline-block',
              }}>💡</span>
              <div>
                <div style={{fontSize: 14, fontWeight: 700, marginBottom: 4, opacity: 0.7}}>小贴士</div>
                {step.tips}
              </div>
            </div>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Scene 5: 总结
// ══════════════════════════════════════════════════════════════════════════════
function SummaryScene({data, config}: {data: TeachingVideoData; config: TeachingConfig}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const titleS = spring({frame, fps, config: {damping: 14, stiffness: 90}});

  return (
    <AbsoluteFill style={{
      background: `radial-gradient(ellipse 90% 80% at 50% 50%, ${config.primaryColor}15, transparent 65%), ${config.bgColor}`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      gap: 32, padding: '0 140px',
    }}>
      <FloatingParticles color={config.primaryColor} count={10} />
      <GlowOrb color={config.accentColor} x="50%" y="35%" size={500} frame={frame} />

      {/* 完成图标 */}
      <SpringIn frame={frame} direction="scale">
        <div style={{
          width: 100, height: 100, borderRadius: '50%',
          background: `linear-gradient(135deg, ${config.accentColor}, ${config.primaryColor})`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 48, boxShadow: `0 12px 50px ${config.primaryColor}44`,
        }}>
          🎉
        </div>
      </SpringIn>

      <div style={{
        fontSize: 72, fontWeight: 900,
        background: `linear-gradient(135deg, #ffffff, ${config.primaryColor})`,
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        transform: `scale(${interpolate(titleS, [0, 1], [0.85, 1])})`,
        opacity: interpolate(titleS, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
      }}>
        课程学习完成
      </div>

      <div style={{
        width: interpolate(frame, [15, 45], [0, 500], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        height: 3, borderRadius: 2,
        background: `linear-gradient(90deg, transparent, ${config.accentColor}, ${config.primaryColor}, transparent)`,
      }} />

      {/* 任务清单 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: data.tasks.length <= 4 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)',
        gap: 16, maxWidth: 1200,
      }}>
        {data.tasks.map((task, i) => {
          const tc = getTaskColor(i);
          const s = spring({frame: frame - 20 - i * 10, fps, config: {damping: 16, stiffness: 120}});
          const opacity = interpolate(s, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'});
          const y = interpolate(s, [0, 1], [30, 0]);
          return (
            <div key={i} style={{
              opacity, transform: `translateY(${y}px)`,
              display: 'flex', alignItems: 'center', gap: 14,
              padding: '16px 24px', borderRadius: 14,
              background: `${tc.main}0a`, border: `1px solid ${tc.main}33`,
            }}>
              <div style={{
                width: 34, height: 34, borderRadius: '50%',
                background: `${tc.main}22`, border: `2px solid ${tc.main}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 16, color: tc.main, fontWeight: 700, flexShrink: 0,
              }}>
                ✓
              </div>
              <div>
                {config.showTaskNumbers && (
                  <span style={{fontSize: 14, color: tc.main, fontWeight: 700}}>
                    任务 {task.taskNumber} ·{' '}
                  </span>
                )}
                <span style={{fontSize: 22, color: config.textColor, fontWeight: 600}}>
                  {task.title}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{
        marginTop: 8, fontSize: 22, color: '#475569',
        opacity: interpolate(frame, [50, 70], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
      }}>
        {data.courseTitle} · {data.subject}
      </div>
    </AbsoluteFill>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// 进度条
// ══════════════════════════════════════════════════════════════════════════════
function ProgressBar({config}: {config: TeachingConfig}) {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const progress = frame / durationInFrames;
  return (
    <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 4, background: 'rgba(255,255,255,0.04)'}}>
      <div style={{
        height: '100%', width: `${progress * 100}%`,
        background: `linear-gradient(90deg, ${config.primaryColor}, ${config.accentColor})`,
        boxShadow: `0 -2px 8px ${config.primaryColor}33`,
      }} />
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// 主 Composition
// ══════════════════════════════════════════════════════════════════════════════
export type TeachingCompositionProps = {
  data: TeachingVideoData;
  audioUrl?: string;
  durationInFrames: number;
  fps: number;
  config?: TeachingConfig;
};

export const TeachingComposition: React.FC<TeachingCompositionProps> = ({
  data, audioUrl, durationInFrames, config: configProp,
}) => {
  const config = configProp || DEFAULT_TEACHING_CONFIG;
  const {fps} = useVideoConfig();
  const segments = buildTimeline(data.tasks, durationInFrames, fps);

  return (
    <AbsoluteFill style={{
      background: config.bgColor,
      fontFamily: '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
    }}>
      {audioUrl && <Audio src={audioUrl} />}

      {segments.map((seg, i) => (
        <Sequence key={i} from={seg.from} durationInFrames={seg.dur}>
          {seg.type === 'cover' && <CoverScene data={data} config={config} />}
          {seg.type === 'overview' && <TaskOverviewScene data={data} config={config} />}
          {seg.type === 'task-title' && seg.taskIndex != null && (
            <TaskTitleCard task={data.tasks[seg.taskIndex]} config={config} totalTasks={data.tasks.length} />
          )}
          {seg.type === 'step' && seg.taskIndex != null && seg.stepIndex != null && (
            <StepScene
              task={data.tasks[seg.taskIndex]}
              step={data.tasks[seg.taskIndex].steps[seg.stepIndex]}
              stepIndex={seg.stepIndex}
              config={config}
            />
          )}
          {seg.type === 'summary' && <SummaryScene data={data} config={config} />}
        </Sequence>
      ))}

      <ProgressBar config={config} />
    </AbsoluteFill>
  );
};
