export type VideoConfig = {
  // 代码相关
  typingSpeed: number; // 打字机速度 (字符/帧)
  codeFontSize: number; // 代码字体大小
  showLineNumbers: boolean; // 是否显示行号

  // 动画相关
  enableAnimations: boolean; // 是否启用动画
  sceneTransitionSpeed: number; // 场景切换速度 (0-1)

  // 颜色主题
  primaryColor: string; // 主色调
  accentColor: string; // 强调色

  // 文字相关
  titleFontSize: number; // 标题字体大小
  explanationFontSize: number; // 讲解字体大小
};

export const DEFAULT_CONFIG: VideoConfig = {
  typingSpeed: 3,
  codeFontSize: 20,
  showLineNumbers: true,
  enableAnimations: true,
  sceneTransitionSpeed: 0.5,
  primaryColor: '#667eea',
  accentColor: '#4fc3f7',
  titleFontSize: 48,
  explanationFontSize: 28,
};
