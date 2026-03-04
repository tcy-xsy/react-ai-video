# React AI Video Demo

基于 React + Remotion 的浏览器端生成视频示例，流程：意图 → 剧本 → 素材 → 渲染。示例代码用 Gemini 作为 AI 入口，TTS、图片生成与剧本都走 Gemini（现为前端 stub，需要替换为你自己的后端 API）。

## 开发

```bash
npm install
npm run dev
```

## 前端流程

- 输入文案，点击「生成」。
- `callGeminiBrain`：获取结构化剧本 / TTS 文本 / 图片提示词。
- `callGeminiTTS`：生成音频 URL 和时长，驱动 Remotion timeline。
- `callGeminiImage`：生成背景图。
- Remotion `Player` 预览，`StudioComposition` 控制动画、字幕、背景和音频。

## 接口对接提示

- 替换 `src/services/api.ts` 中的 stub，改为请求你自建的 API（如 Next.js API Route），避免在前端暴露 Gemini 密钥。
- Brain：使用 Gemini 1.5/2.0 Pro，System Instruction 要求返回 JSON（含 script、ttsText、imagePrompt）。
- TTS：调用 Gemini TTS，返回音频 Blob URL（或 base64 转成 Blob）与时长。
- 图片：调用 Gemini Imagen/Flux，返回可跨域访问的图片 URL（或转成 Blob URL）。

## 渲染与导出

- 预览：`@remotion/player`。
- 生成 MP4（Brownfield）：
  - Brownfield 入口：`src/remotion/Root.tsx`（注册 composition），配置 `remotion.config.ts`。
  - 命令：`npm run render:demo`（使用 `scripts/render.mjs` 通过 `@remotion/renderer` 将 composition 渲染为 `out.mp4`）。
  - 替换 `scripts/render.mjs` 中的 `inputProps`，或用真实的音频/图片/剧本调用同一 composition 进行批量渲染。

## 文件

- `src/App.tsx`：UI 和状态机。
- `src/composition/StudioComposition.tsx`：Remotion 组件，自动按句子分场景（Sequence）、逐词高亮字幕、进度条、弹性入场。
- `src/remotion/Root.tsx`：Remotion Brownfield 入口，注册 composition。
- `scripts/render.mjs`：本地渲染 MP4 示例（使用 `@remotion/renderer`）。
- `src/services/api.ts`：Gemini 调用 stub。
- `src/styles.css`：样式。
