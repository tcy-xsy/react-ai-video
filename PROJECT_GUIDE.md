# AI + Remotion 视频生成器项目指南

## 📋 项目概述

这是一个基于 **React + Remotion + AI** 的智能视频生成系统，支持两种场景：
- 💻 **前端技术分享视频**：代码展示 + 语法高亮 + 动画效果
- 🎓 **小学数学教学视频**：题目分解 + 可视化演示 + 动画计数

### 核心特性

✨ **AI 智能生成**
- 使用 Qwen AI 生成结构化内容
- 自动拆分场景/步骤
- 生成配套语音讲解

🎬 **Remotion 渲染**
- 程序化视频创作
- 实时预览无需等待
- 完全可定制的动画效果

⚙️ **实时配置**
- 所见即所得的参数调整
- 颜色、字体、动画速度实时变化
- 一键恢复默认设置

🚀 **批量生成**
- 修改参数自动更新
- 适合批量生产同类视频
- 支持导出 MP4

---

## 🏗️ 技术架构

### 技术栈

```
前端框架：React 18 + TypeScript
视频引擎：Remotion 4.0
AI 服务：阿里云通义千问 (Qwen)
构建工具：Vite 5
代码高亮：prism-react-renderer
```

### 目录结构

```
react-ai-video/
├── src/
│   ├── composition/              # Remotion 视频组件
│   │   ├── CodeBlock.tsx         # 代码展示组件（技术分享）
│   │   ├── TechShareComposition.tsx    # 技术分享主组件
│   │   ├── MathAnimations.tsx    # 数学动画组件
│   │   └── MathTeachingComposition.tsx # 数学教学主组件
│   │
│   ├── types/                    # 类型定义
│   │   ├── config.ts             # 技术分享配置类型
│   │   └── math.ts               # 数学教学配置类型
│   │
│   ├── services/                 # API 服务
│   │   └── api.ts                # AI 调用封装
│   │
│   ├── utils/                    # 工具函数
│   │   └── timeline.ts           # 时间轴计算
│   │
│   ├── remotion/                 # Remotion 配置
│   │   └── Root.tsx              # 注册所有 Composition
│   │
│   ├── App.tsx                   # 技术分享应用主界面
│   ├── MathApp.tsx               # 数学教学应用主界面
│   ├── main.tsx                  # 应用入口（模式选择）
│   ├── styles.css                # 全局样式
│   └── constants.ts              # 常量配置
│
├── scripts/
│   └── render.mjs                # 本地渲染脚本
│
├── public/
│   └── fallback.jpg              # 默认背景图
│
├── .env.local                    # 环境变量（API Key）
├── vite.config.ts                # Vite 配置（包含代理）
├── remotion.config.ts            # Remotion 配置
└── package.json                  # 项目依赖
```

---

## 🔄 工作流程

### 整体流程图

```
用户输入
    ↓
AI 生成内容
    ├─ 剧本/题目
    ├─ 步骤分解
    └─ 讲解文字
    ↓
生成语音 (TTS)
    ├─ 文字 → 音频
    └─ 计算时长
    ↓
Remotion 渲染
    ├─ 构建时间轴
    ├─ 渲染每一帧
    └─ 合成视频
    ↓
实时预览
    ├─ 调整参数
    └─ 即时生效
    ↓
导出 MP4 (可选)
```

### 详细流程

#### 1️⃣ 用户输入阶段

```typescript
// 用户输入示例
技术分享："React Hooks 使用指南"
数学教学："一年级加法：3 + 2"
```

#### 2️⃣ AI 生成阶段

**前端代码：**
```typescript
const brain = await callGeminiBrain(prompt);
// 或
const brain = await callGeminiMath(prompt);
```

**API 调用：**
```
前端 → Vite 代理 → DashScope API
           ↓
      Qwen AI 模型
           ↓
      结构化 JSON
```

**技术分享输出：**
```json
{
  "title": "React Hooks 完全指南",
  "scenes": [
    {
      "title": "什么是 Hooks",
      "code": "const [count, setCount] = useState(0);",
      "language": "typescript",
      "explanation": "useState 让函数组件也能使用状态"
    }
  ],
  "ttsText": "今天我们来学习 React Hooks..."
}
```

**数学教学输出：**
```json
{
  "problem": {
    "title": "加法练习",
    "question": "小明有 3 个苹果，妈妈又给了 2 个...",
    "steps": [
      {
        "description": "首先，看看小明原来有几个",
        "expression": "3",
        "visualization": {
          "type": "counting",
          "items": 3,
          "icon": "🍎"
        }
      }
    ],
    "answer": "3 + 2 = 5"
  },
  "ttsText": "让我们一起来解答这道题..."
}
```

#### 3️⃣ 语音生成阶段

```typescript
const tts = await callGeminiTTS(brain.ttsText);
// 返回：{ audioUrl: "blob:...", durationSeconds: 29.5 }
```

**流程：**
```
TTS 文本 → Qwen TTS API → OSS 临时 URL
              ↓
         下载音频文件
              ↓
       转换为 Blob URL
              ↓
      测量音频时长
```

#### 4️⃣ 时间轴计算

```typescript
const frames = calcDurationFrames(tts.durationSeconds);
// 29.5 秒 × 30 fps + 30 帧缓冲 = 915 帧
```

**场景分配：**
```
技术分享：
  - 片头：2 秒 (60 帧)
  - 场景 1：8 秒 (240 帧)
  - 场景 2：8 秒 (240 帧)
  - 场景 3：11.5 秒 (345 帧)

数学教学：
  - 片头：3 秒 (90 帧)
  - 步骤 1：5 秒 (150 帧)
  - 步骤 2：5 秒 (150 帧)
  - 答案：6 秒 (180 帧)
```

#### 5️⃣ Remotion 渲染

**核心原理：**
```typescript
// Remotion 会渲染每一帧
for (frame = 0; frame < durationInFrames; frame++) {
  // 获取当前帧号
  const currentFrame = useCurrentFrame();

  // 根据帧号计算动画状态
  const opacity = interpolate(frame, [0, 30], [0, 1]);

  // 渲染这一帧的画面
  return <div style={{ opacity }}>{content}</div>;
}
```

**场景切换：**
```typescript
<Sequence from={0} durationInFrames={60}>
  <Scene1 /> {/* 0-59 帧显示 */}
</Sequence>
<Sequence from={60} durationInFrames={240}>
  <Scene2 /> {/* 60-299 帧显示 */}
</Sequence>
```

#### 6️⃣ 实时预览

```typescript
// Player 组件实时预览
<Player
  component={TechShareComposition}
  inputProps={{
    scenes: scenes,      // 改变这个
    config: config,      // 或这个
  }}
/>
// ↑ 修改 props → React 重新渲染 → 立即看到效果
```

#### 7️⃣ 导出视频 (可选)

```bash
# 本地渲染命令
npm run render:demo

# 底层实现
node scripts/render.mjs
  ↓
@remotion/renderer
  ↓
无头浏览器渲染每一帧
  ↓
FFmpeg 合成视频
  ↓
out.mp4
```

---

## 🎯 核心功能详解

### 1. 技术分享视频

**特色功能：**
- ✅ 代码语法高亮（VS Code 主题）
- ✅ 打字机效果（逐字显示代码）
- ✅ 行号显示
- ✅ 重点行高亮
- ✅ 多场景切换
- ✅ 渐变色标题

**动画效果：**
```typescript
// 打字机效果
const visibleChars = Math.floor(frame * typingSpeed);
const visibleCode = code.slice(0, visibleChars);

// 场景入场
const entrance = spring({frame, fps, config: {damping: 20}});
const opacity = interpolate(entrance, [0, 1], [0, 1]);
```

**可配置项：**
- 打字速度 (1-10 字符/帧)
- 代码字体大小 (14-32px)
- 场景切换速度 (0.1-1x)
- 主色调 / 强调色
- 显示/隐藏行号
- 启用/禁用动画

### 2. 数学教学视频

**特色功能：**
- ✅ 计数动画（🍎🍎🍎 逐个弹出）
- ✅ 分组展示（乘法/除法）
- ✅ 大数字显示
- ✅ 步骤指示器
- ✅ 算式高亮
- ✅ 进度点提示

**动画效果：**
```typescript
// 计数动画
const visibleCount = Math.min(count, Math.floor(frame / speed) + 1);

Array.from({length: count}).map((_, idx) => {
  const scale = idx < visibleCount
    ? spring({frame, fps})
    : 0;

  return <div style={{ transform: `scale(${scale})` }}>🍎</div>;
});
```

**可配置项：**
- 主色调 / 强调色 / 背景色
- 计数速度 (5-30 帧/个)
- 题目/步骤字号
- 显示/隐藏步骤编号
- 使用/不使用 Emoji

---

## 🚀 使用指南

### 环境准备

1. **安装依赖**
```bash
npm install
```

2. **配置 API Key**

编辑 `.env.local`：
```env
VITE_DASHSCOPE_API_KEY=sk-your-api-key-here
```

获取 API Key：https://dashscope.console.aliyun.com/

3. **启动开发服务器**
```bash
npm run dev
```

访问：http://localhost:5173

### 使用流程

#### 选择模式

打开浏览器会看到模式选择界面：
- 💻 前端技术分享
- 🎓 小学数学教学

#### 生成视频

1. **输入内容描述**
   ```
   技术分享：React Hooks 使用指南
   数学教学：二年级乘法 3 × 4
   ```

2. **点击「生成视频」**
   - AI 生成内容（5-10秒）
   - 生成语音（3-8秒）
   - 自动计算时长

3. **实时预览**
   - 自动播放视频预览
   - 可以暂停/播放/拖动进度

4. **调整配置**
   - 打开配置面板
   - 拖动滑块/选择颜色
   - 实时看到效果变化

5. **全屏观看**
   - 点击「全屏」按钮
   - 沉浸式观看体验

### 本地渲染 MP4

```bash
npm run render:demo
```

输出文件：`out.mp4`

自定义渲染：
```javascript
// 编辑 scripts/render.mjs
const inputProps = {
  // 修改这里的参数
  title: '你的视频标题',
  scenes: [...],
};
```

---

## 🔌 API 说明

### callGeminiBrain (技术分享)

**输入：**
```typescript
const brain = await callGeminiBrain('React Hooks 使用指南');
```

**输出：**
```typescript
{
  title: string;
  scenes: TechScene[];
  ttsText: string;
}
```

### callGeminiMath (数学教学)

**输入：**
```typescript
const brain = await callGeminiMath('一年级加法 3 + 2');
```

**输出：**
```typescript
{
  problem: MathProblem;
  ttsText: string;
}
```

### callGeminiTTS (语音生成)

**输入：**
```typescript
const tts = await callGeminiTTS('你好，欢迎学习...');
```

**输出：**
```typescript
{
  audioUrl: string;      // blob:http://...
  durationSeconds: number;
}
```

---

## 🎨 Remotion 原理

### 核心概念

**Remotion = React 组件 + 时间轴**

```typescript
// 视频就是一系列帧
const frame = useCurrentFrame(); // 0, 1, 2, 3, ...

// 每一帧都是一次 React 渲染
return <div>{frame}</div>;

// 30fps 视频，10秒 = 300 帧
// Remotion 会渲染 300 次这个组件
```

### 时间轴控制

```typescript
// 1. 插值动画
const opacity = interpolate(frame, [0, 30], [0, 1]);
// frame=0 → opacity=0
// frame=15 → opacity=0.5
// frame=30 → opacity=1

// 2. 弹性动画
const scale = spring({frame, fps});
// 自然的弹性效果

// 3. 场景切换
<Sequence from={60} durationInFrames={90}>
  <Scene /> {/* 第 60-149 帧显示 */}
</Sequence>
```

### 为什么能实时预览？

```
传统视频编辑：
  修改 → 重新渲染 → 等待几分钟 → 看到效果

Remotion：
  修改 Props → React 重新渲染 → 立即看到效果
               (浏览器实时渲染)
```

### 导出视频原理

```javascript
// 简化版实现
for (let frame = 0; frame < durationInFrames; frame++) {
  // 1. 在无头浏览器渲染这一帧
  const screenshot = await renderFrame(frame);

  // 2. 保存截图
  frames.push(screenshot);
}

// 3. FFmpeg 合成视频
ffmpeg -framerate 30 -i frame_%04d.png output.mp4

// 4. 添加音频
ffmpeg -i output.mp4 -i audio.wav final.mp4
```

---

## 🛠️ 开发指南

### 添加新功能

#### 1. 新增动画组件

```typescript
// src/composition/MyAnimation.tsx
export const MyAnimation: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const scale = spring({frame, fps});

  return (
    <div style={{ transform: `scale(${scale})` }}>
      你的内容
    </div>
  );
};
```

#### 2. 新增配置项

```typescript
// src/types/config.ts
export type VideoConfig = {
  // ... 现有配置
  newFeature: boolean; // 新增
};

export const DEFAULT_CONFIG: VideoConfig = {
  // ... 现有默认值
  newFeature: true,
};
```

#### 3. 在界面中使用

```typescript
// src/App.tsx
<label className="checkbox-label">
  <input
    type="checkbox"
    checked={config.newFeature}
    onChange={(e) => setConfig({
      ...config,
      newFeature: e.target.checked
    })}
  />
  启用新功能
</label>
```

### 调试技巧

#### 1. 查看当前帧

```typescript
const frame = useCurrentFrame();
console.log('当前帧:', frame);
```

#### 2. 检查 Props

```typescript
console.log('组件 Props:', JSON.stringify(props, null, 2));
```

#### 3. 时间轴可视化

```typescript
console.log('场景时间轴:', segments.map(s => ({
  start: s.startFrame,
  end: s.startFrame + s.durationInFrames,
})));
```

### 性能优化

#### 1. 使用 useMemo

```typescript
const segments = useMemo(
  () => buildSegments(data),
  [data] // 只在 data 变化时重新计算
);
```

#### 2. 避免重复计算

```typescript
// ❌ 不好
{Array.from({length: 100}).map(() => heavyCalculation())}

// ✅ 好
const result = useMemo(() => heavyCalculation(), [deps]);
{Array.from({length: 100}).map(() => result)}
```

#### 3. 减少重新渲染

```typescript
// 使用 React.memo
export const ExpensiveComponent = React.memo(({data}) => {
  return <div>{data}</div>;
});
```

---

## 🚀 部署指南

### 生产环境注意事项

⚠️ **重要：API Key 安全**

当前配置在浏览器直接调用 API（仅用于开发）：
```typescript
dangerouslyAllowBrowser: true // ⚠️ 不安全
```

**生产环境必须：**

1. **创建后端 API**
```
用户 → 你的后端 → Qwen API
       (隐藏 Key)
```

2. **示例：Next.js API Route**
```typescript
// pages/api/generate-brain.ts
export default async function handler(req, res) {
  const result = await qwenAPI.generate({
    apiKey: process.env.DASHSCOPE_API_KEY, // 服务端环境变量
    prompt: req.body.prompt,
  });
  res.json(result);
}
```

3. **前端调用后端**
```typescript
// 不直接调用 Qwen
const brain = await fetch('/api/generate-brain', {
  method: 'POST',
  body: JSON.stringify({ prompt }),
});
```

### 构建生产版本

```bash
# 1. 构建前端
npm run build

# 2. 预览构建结果
npm run preview

# 3. 部署 dist 目录
```

### Vercel 部署示例

```bash
# 1. 安装 Vercel CLI
npm i -g vercel

# 2. 部署
vercel

# 3. 配置环境变量
vercel env add DASHSCOPE_API_KEY
```

---

## 📊 项目数据流

```
┌─────────────┐
│  用户输入    │
│  "主题描述"  │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  AI 生成    │
│  Qwen API   │
└──────┬──────┘
       │
       ▼
┌─────────────┐      ┌─────────────┐
│  结构化数据  │ ───▶ │  TTS 生成   │
│  scenes/    │      │  语音+时长   │
│  problem    │      └──────┬──────┘
└──────┬──────┘             │
       │                    │
       │                    ▼
       │            ┌─────────────┐
       └───────────▶│  计算时间轴  │
                    │  分配帧数    │
                    └──────┬──────┘
                           │
                           ▼
                    ┌─────────────┐
                    │  Remotion   │
                    │  渲染每一帧  │
                    └──────┬──────┘
                           │
                           ▼
                    ┌─────────────┐
                    │  实时预览    │
                    │  Player     │
                    └─────────────┘
```

---

## 🎓 学习资源

### Remotion 官方文档
- https://www.remotion.dev/docs

### React 文档
- https://react.dev

### Qwen API 文档
- https://help.aliyun.com/zh/model-studio

### 相关技术
- TypeScript: https://www.typescriptlang.org
- Vite: https://vitejs.dev
- Prism: https://prismjs.com

---

## 🤝 贡献指南

欢迎贡献代码、报告问题或提出建议！

### 报告 Bug
1. 详细描述问题
2. 提供复现步骤
3. 附上错误截图/日志

### 功能建议
1. 描述使用场景
2. 说明期望效果
3. 提供设计思路（可选）

---

## 📝 常见问题

### Q: 为什么 API 调用失败？
A: 检查：
1. API Key 是否正确
2. 是否配置了代理（vite.config.ts）
3. 是否使用北京地域（不是新加坡）

### Q: 视频预览卡顿？
A: 尝试：
1. 降低动画复杂度
2. 减少场景数量
3. 关闭浏览器其他标签页

### Q: 如何添加新的视频模板？
A: 步骤：
1. 创建新的 Composition 组件
2. 在 Root.tsx 注册
3. 创建对应的 App 界面
4. 在 main.tsx 添加入口

### Q: 可以使用其他 AI 模型吗？
A: 可以！修改 `src/services/api.ts`：
- OpenAI GPT
- Claude API
- Google Gemini
- 本地 LLM

---

## 📄 License

MIT License - 可自由使用、修改、分发

---

## 🙏 致谢

- **Remotion** - 强大的视频创作框架
- **阿里云通义千问** - 优秀的 AI 服务
- **React Team** - 卓越的前端框架

---

**开发者：** AI + Remotion 项目组
**最后更新：** 2026-01-27

---

## 🎯 快速开始

```bash
# 1. 克隆项目
git clone <your-repo>

# 2. 安装依赖
npm install

# 3. 配置 API Key
echo "VITE_DASHSCOPE_API_KEY=your-key" > .env.local

# 4. 启动开发
npm run dev

# 5. 打开浏览器
# http://localhost:5173
```

祝你使用愉快！🚀
