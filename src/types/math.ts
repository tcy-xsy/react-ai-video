// 数学题目类型
export type MathProblemType = 'addition' | 'subtraction' | 'multiplication' | 'division' | 'word-problem';

// 解题步骤
export type MathStep = {
  description: string; // 步骤说明
  expression?: string; // 算式（如 "3 + 2"）
  visualization?: {
    type: 'counting' | 'grouping' | 'diagram'; // 可视化类型
    items?: number; // 物品数量
    groups?: number[]; // 分组（如 [3, 2] 表示 3 个一组和 2 个一组）
    icon?: string; // 图标（🍎、⭐、🎈等）
  };
  highlight?: string; // 需要高亮的部分
};

// 数学题目
export type MathProblem = {
  title: string; // 题目标题
  question: string; // 题目内容
  steps: MathStep[]; // 解题步骤
  answer: string; // 最终答案
  type: MathProblemType; // 题目类型
  grade: number; // 年级 (1-6)
  imagePrompt?: string; // AI图片提示词（可选）
  imageUrl?: string; // AI生成的图片URL（可选）
};

// 数学教学视频配置
export type MathTeachingConfig = {
  // 视觉风格
  primaryColor: string; // 主色调
  accentColor: string; // 强调色
  backgroundColor: string; // 背景色

  // 字体大小
  questionFontSize: number; // 题目字号
  stepFontSize: number; // 步骤字号
  numberFontSize: number; // 数字字号

  // 动画速度
  animationSpeed: number; // 动画速度 (0.5-2)
  countingSpeed: number; // 计数速度 (帧/个)

  // 教学元素
  showStepNumbers: boolean; // 显示步骤编号
  useEmojis: boolean; // 使用表情符号
  voiceGender: 'male' | 'female'; // 语音性别
};

export const DEFAULT_MATH_CONFIG: MathTeachingConfig = {
  primaryColor: '#ff6b6b',
  accentColor: '#4ecdc4',
  backgroundColor: '#ffe66d',
  questionFontSize: 48,
  stepFontSize: 36,
  numberFontSize: 72,
  animationSpeed: 1,
  countingSpeed: 15,
  showStepNumbers: true,
  useEmojis: true,
  voiceGender: 'female',
};
