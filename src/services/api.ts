import OpenAI from 'openai';
import type {MathProblem} from '../types/math';

const DASHSCOPE_API_KEY = import.meta.env.VITE_DASHSCOPE_API_KEY;

export type TechScene = {
  title: string;
  code?: string;
  language?: string;
  explanation: string;
  imagePrompt?: string;
  imageUrl?: string; // AI生成的图片URL
  highlightLines?: number[];
};

export type BrainResult = {
  title: string;
  scenes: TechScene[];
  ttsText: string;
};

export type MathBrainResult = {
  problem: MathProblem;
  ttsText: string;
};

export type TTSResult = {
  audioUrl: string;
  durationSeconds: number;
};

export type ImageResult = {
  imageUrl: string;
};

const ensureKey = () => {
  if (!DASHSCOPE_API_KEY) {
    throw new Error('缺少 VITE_DASHSCOPE_API_KEY 环境变量');
  }
};

// 初始化 Qwen API 客户端（使用代理避免 CORS）
const getQwenClient = () => {
  ensureKey();
  return new OpenAI({
    apiKey: DASHSCOPE_API_KEY,
    baseURL: '/api/dashscope/compatible-mode/v1', // 使用 Vite 代理
    dangerouslyAllowBrowser: true, // ⚠️ 仅用于本地测试，生产环境需使用后端 API
  });
};

/**
 * 调用 Qwen 生成剧本（使用 fetch 直接调用）
 */
export async function callGeminiBrain(prompt: string): Promise<BrainResult> {
  ensureKey();

  const systemPrompt = `你是前端技术分享视频编导。根据用户输入的技术主题，生成视频脚本。

输出 JSON 格式，字段说明：
{
  "title": "视频标题（10字内）",
  "scenes": [
    {
      "title": "场景标题（5-8字）",
      "code": "示例代码（可选，10-20行）",
      "language": "代码语言（typescript/javascript/css/html）",
      "explanation": "讲解文字（20-40字）",
      "imagePrompt": "配图提示词（英文，可选）",
      "highlightLines": [重点代码行号数组，可选]
    }
  ],
  "ttsText": "完整的旁白文本，适合朗读"
}

要求：
- 生成 3-5 个场景
- 代码要简洁、实用
- 讲解要通俗易懂
- 只输出 JSON，不要其他内容`;

  console.log('调用 Brain API...');

  const response = await fetch('/api/dashscope/compatible-mode/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${DASHSCOPE_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'qwen-plus',
      messages: [
        {role: 'system', content: systemPrompt},
        {role: 'user', content: prompt},
      ],
      stream: false, // 使用非流式，简化处理
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Brain API 请求失败: ${response.status} ${errorText}`);
  }

  const result = await response.json();
  console.log('Brain API 返回:', result);

  const fullContent = result.choices?.[0]?.message?.content;

  if (!fullContent) throw new Error('未获得剧本结果');

  // 提取 JSON（处理可能的 markdown 代码块）
  let jsonStr = fullContent.trim();
  if (jsonStr.startsWith('```json')) {
    jsonStr = jsonStr.replace(/^```json\s*/, '').replace(/```\s*$/, '');
  } else if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```\s*/, '').replace(/```\s*$/, '');
  }

  let parsed: BrainResult;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    throw new Error('剧本解析失败：' + (err as Error).message + '\n原文：' + jsonStr);
  }

  if (!parsed.title || !parsed.scenes || !parsed.ttsText) {
    throw new Error('剧本 JSON 字段缺失，需要 title, scenes, ttsText');
  }

  if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
    throw new Error('scenes 必须是非空数组');
  }

  console.log('剧本解析成功:', parsed);
  return parsed;
}

/**
 * 调用 Qwen 通义语音 TTS API
 */
export async function callGeminiTTS(text: string): Promise<TTSResult> {
  ensureKey();

  // 使用代理路径避免 CORS 问题
  const response = await fetch('/api/dashscope/api/v1/services/aigc/multimodal-generation/generation', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${DASHSCOPE_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'qwen3-tts-flash',
      input: {
        text: text,
        voice: 'Cherry', // 中文女声
        language_type: 'Chinese',
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`TTS 请求失败: ${response.status} ${errorText}`);
  }

  const result = await response.json();
  console.log('TTS API 返回结果:', result);

  const audioInfo = result.output?.audio;

  if (!audioInfo) {
    throw new Error('未获得音频数据，完整响应: ' + JSON.stringify(result));
  }

  // Qwen TTS 返回的是 OSS URL
  const ossUrl = audioInfo.url;
  console.log('获得 OSS URL:', ossUrl);

  if (!ossUrl || typeof ossUrl !== 'string') {
    throw new Error('未获得有效的音频 URL: ' + JSON.stringify(audioInfo));
  }

  // 下载音频文件并转换为 Blob URL，避免跨域和过期问题
  console.log('开始下载音频...');
  const audioBlob = await downloadAudioAsBlob(ossUrl);
  console.log('音频下载完成，大小:', audioBlob.size, 'bytes');

  const audioUrl = URL.createObjectURL(audioBlob);
  console.log('创建 Blob URL:', audioUrl);

  const durationSeconds = await measureAudioDuration(audioUrl);
  console.log('音频时长:', durationSeconds, '秒');

  return {audioUrl, durationSeconds};
}

/**
 * 调用 Qwen 生成图片
 */
export async function callGeminiImage(prompt: string): Promise<ImageResult> {
  ensureKey();

  // 使用代理路径避免 CORS 问题
  const response = await fetch('/api/dashscope/api/v1/services/aigc/text2image/image-synthesis', {
    method: 'POST',
    headers: {
      'X-DashScope-Async': 'enable',
      Authorization: `Bearer ${DASHSCOPE_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'qwen-image-plus',
      input: {prompt},
      parameters: {
        size: '1664*928',
        n: 1,
        prompt_extend: true,
        watermark: false,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`图片生成请求失败: ${response.status} ${response.statusText}`);
  }

  const taskResult = await response.json();
  const taskId = taskResult.output?.task_id;

  if (!taskId) {
    throw new Error('未获得任务 ID');
  }

  // 轮询任务状态
  const imageUrl = await pollImageTask(taskId);
  return {imageUrl};
}

/**
 * 轮询图片生成任务状态
 */
async function pollImageTask(taskId: string, maxAttempts = 30): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    await sleep(2000); // 等待 2 秒

    const response = await fetch(
      `/api/dashscope/api/v1/tasks/${taskId}`,
      {
        headers: {
          Authorization: `Bearer ${DASHSCOPE_API_KEY}`,
        },
      }
    );

    if (!response.ok) {
      throw new Error(`查询任务状态失败: ${response.status}`);
    }

    const result = await response.json();
    const status = result.output?.task_status;

    if (status === 'SUCCEEDED') {
      const imageUrl = result.output?.results?.[0]?.url;
      if (!imageUrl) {
        throw new Error('任务成功但未获得图片 URL');
      }
      return imageUrl;
    } else if (status === 'FAILED') {
      throw new Error('图片生成失败: ' + (result.output?.message || '未知错误'));
    }
    // 状态为 PENDING 或 RUNNING，继续轮询
  }

  throw new Error('图片生成超时');
}

/**
 * 测量音频时长
 */
const measureAudioDuration = (url: string) =>
  new Promise<number>((resolve) => {
    console.log('测量音频时长，URL:', url);

    const audio = new Audio();
    audio.src = url;

    audio.onloadedmetadata = () => {
      console.log('音频元数据加载完成，时长:', audio.duration);
      const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 8;
      resolve(duration);
    };

    audio.onerror = (err) => {
      console.error('音频加载失败:', err);
      resolve(8); // 默认 8 秒
    };

    // 添加超时保护
    setTimeout(() => {
      if (audio.readyState === 0) {
        console.warn('音频加载超时，使用默认时长 8 秒');
        resolve(8);
      }
    }, 5000);
  });

/**
 * 下载音频文件并转换为 Blob
 */
async function downloadAudioAsBlob(url: string): Promise<Blob> {
  console.log('下载音频 URL:', url);

  if (!url || typeof url !== 'string') {
    throw new Error('无效的音频 URL: ' + url);
  }

  const response = await fetch(url);
  console.log('音频下载响应状态:', response.status);

  if (!response.ok) {
    throw new Error(`音频下载失败: ${response.status} ${response.statusText}`);
  }

  const blob = await response.blob();
  console.log('音频 Blob 类型:', blob.type, '大小:', blob.size);

  return blob;
}

/**
 * 调用 Qwen 生成小学数学题目
 */
export async function callGeminiMath(prompt: string): Promise<MathBrainResult> {
  ensureKey();

  const systemPrompt = `你是小学数学老师，根据用户输入生成数学教学视频脚本。

输出 JSON 格式：
{
  "problem": {
    "title": "题目标题（如：加法练习）",
    "question": "题目内容（如：小明有 3 个苹果，妈妈又给了他 2 个，现在一共有多少个苹果？）",
    "type": "题目类型（addition/subtraction/multiplication/division/word-problem）",
    "grade": 年级（1-6）,
    "imagePrompt": "配图提示词（英文，可选，用于生成相关场景插图）",
    "steps": [
      {
        "description": "步骤说明",
        "expression": "算式（如：3 + 2）",
        "visualization": {
          "type": "可视化类型（counting/grouping/diagram）",
          "items": 物品数量（用于 counting）,
          "groups": [分组数组]（用于 grouping，如 [3, 2]）,
          "icon": "图标（🍎/⭐/🎈等）"
        },
        "highlight": "需要高亮的部分"
      }
    ],
    "answer": "最终答案（如：3 + 2 = 5）"
  },
  "ttsText": "完整的教学讲解文本，适合语音朗读"
}

要求：
- 生成 2-4 个解题步骤
- 步骤要清晰、易懂
- 使用生动的emoji图标
- 适合小学生理解
- 只输出 JSON，不要其他内容`;

  console.log('调用 Math Brain API...');

  const response = await fetch('/api/dashscope/compatible-mode/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${DASHSCOPE_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'qwen-plus',
      messages: [
        {role: 'system', content: systemPrompt},
        {role: 'user', content: prompt},
      ],
      stream: false,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Math Brain API 请求失败: ${response.status} ${errorText}`);
  }

  const result = await response.json();
  console.log('Math Brain API 返回:', result);

  const fullContent = result.choices?.[0]?.message?.content;

  if (!fullContent) throw new Error('未获得数学题目结果');

  // 提取 JSON
  let jsonStr = fullContent.trim();
  if (jsonStr.startsWith('```json')) {
    jsonStr = jsonStr.replace(/^```json\s*/, '').replace(/```\s*$/, '');
  } else if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```\s*/, '').replace(/```\s*$/, '');
  }

  let parsed: MathBrainResult;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    throw new Error('数学题目解析失败：' + (err as Error).message + '\n原文：' + jsonStr);
  }

  if (!parsed.problem || !parsed.ttsText) {
    throw new Error('数学题目 JSON 字段缺失，需要 problem, ttsText');
  }

  console.log('数学题目解析成功:', parsed);
  return parsed;
}

/**
 * 延迟函数
 */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
