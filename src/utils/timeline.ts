export const calcDurationFrames = (durationSeconds: number, fps = 30) => {
  // 确保 durationSeconds 是有效的正数
  const validDuration = Number.isFinite(durationSeconds) && durationSeconds > 0 ? durationSeconds : 8;

  console.log('calcDurationFrames 输入:', durationSeconds, '有效时长:', validDuration);

  // 计算帧数：时长 * fps + 额外的 1 秒缓冲，最少 3 秒
  const frames = Math.max(fps * 3, Math.ceil(validDuration * fps) + fps);

  console.log('calcDurationFrames 输出:', frames);

  return frames;
};
