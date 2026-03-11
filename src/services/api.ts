import OpenAI from 'openai';
import type {MathProblem} from '../types/math';
import type {ERPVideoData} from '../types/erp';
import type {ProductVideoData} from '../types/product';
import type {TeachingVideoData} from '../types/teaching';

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
 * 调用 Qwen 生成 ERP 视频数据
 */
export async function callGeminiERP(prompt: string): Promise<ERPVideoData> {
  ensureKey();

  const systemPrompt = `你是数字酋长ERP平台的视频编导。数字酋长（datacaciques.com）是跨境电商ERP平台，支持Amazon、eBay、Walmart、速卖通、AliExpress、Mercado、Shopify、TikTok、Lazada、Shopee等平台，核心功能包括多平台商品刊登、订单履约追踪、库存同步、销售数据看板。

根据用户输入生成宣传视频数据脚本，输出 JSON：
{
  "tagline": "视频主标语（15字内，突出平台核心价值）",
  "platforms": ["从以下选3-6个：Amazon/eBay/Walmart/速卖通/AliExpress/Mercado/Shopify/TikTok/Lazada/Shopee"],
  "listings": {
    "count": "刊登商品数字符串（如\\\"15,234\\\"）",
    "highlight": "刊登亮点（如\\\"刊登效率提升 50%\\\"）"
  },
  "orders": {
    "todayCount": "今日发货数字符串（如\\\"1,280\\\"）",
    "flow": ["履约4步骤，如[\\\"接单\\\",\\\"备货\\\",\\\"发货\\\",\\\"签收\\\"]"]
  },
  "metrics": [
    {"label":"月度 GMV","value":"数值字符串（纯数字，如\\\"1500000\\\"）","unit":"¥","growth":"+28%"},
    {"label":"在售 SKU","value":"数值字符串","growth":"+12%"},
    {"label":"今日发货","value":"数值字符串","growth":"+35%"}
  ],
  "chartData": [12个月相对数值，体现增长趋势，范围50-300，数组长度必须为12],
  "cta": "行动号召文案（10字内）",
  "ttsText": "完整语音旁白（150-250字，流畅自然，适合TTS朗读，介绍平台功能和优势）"
}

只输出 JSON，不要其他内容。`;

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
    throw new Error(`ERP Brain API 请求失败: ${response.status} ${errorText}`);
  }

  const result = await response.json();
  const fullContent = result.choices?.[0]?.message?.content;
  if (!fullContent) throw new Error('未获得 ERP 视频数据');

  let jsonStr = fullContent.trim();
  if (jsonStr.startsWith('```json')) {
    jsonStr = jsonStr.replace(/^```json\s*/, '').replace(/```\s*$/, '');
  } else if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```\s*/, '').replace(/```\s*$/, '');
  }

  let parsed: ERPVideoData;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    throw new Error('ERP 数据解析失败：' + (err as Error).message + '\n原文：' + jsonStr);
  }

  if (!parsed.tagline || !parsed.platforms || !parsed.metrics || !parsed.ttsText) {
    throw new Error('ERP 数据字段缺失，需要 tagline/platforms/metrics/ttsText');
  }

  if (!Array.isArray(parsed.chartData) || parsed.chartData.length !== 12) {
    parsed.chartData = [80, 95, 110, 130, 125, 150, 170, 190, 210, 230, 260, 300];
  }

  console.log('ERP 数据解析成功:', parsed);
  return parsed;
}

/**
 * 调用 Qwen 生成商品介绍视频数据
 */
export async function callGeminiProduct(prompt: string): Promise<ProductVideoData> {
  ensureKey();

  const systemPrompt = `你是顶尖电商直播带货视频编导。根据用户输入的商品描述，生成极具感染力的商品视频文案数据。
视频需要营造"痛点共鸣 → 产品登场 → 卖点轰炸 → 信任背书 → 紧迫促单"的情绪链路。

输出 JSON 格式：
{
  "name": "商品名称（10字内）",
  "tagline": "商品主标语（15字内，直击核心卖点）",
  "painPoint": "痛点共鸣文案（如\\\"还在为洗杯子烦恼？\\\"，15字内，设问形式引发共鸣）",
  "price": "现价（如\\\"¥299\\\"，如用户未提及可合理编造）",
  "originalPrice": "原价/划线价（如\\\"¥599\\\"，要高于现价，制造价格锚定）",
  "discount": "折扣标签（如\\\"限时5折\\\"\\\"今日特惠\\\"，6字内）",
  "brand": "品牌名（如用户未提及可不填，设为null）",
  "features": [
    {
      "icon": "emoji图标（1个，生动形象）",
      "title": "卖点标题（6字内）",
      "desc": "卖点说明（20字内，具体数据化，有说服力）"
    }
  ],
  "specs": [
    {"label": "规格名称", "value": "规格值"}
  ],
  "soldCount": "已售数量（如\\\"128,000\\\"，要有说服力的大数字）",
  "rating": "用户评分（如\\\"4.9\\\"，4.5-5.0之间）",
  "stockLeft": "剩余库存（如\\\"38\\\"，营造稀缺感，建议50以内）",
  "cta": "行动号召文案（6字内，如\\\"立即抢购\\\"\\\"马上下单\\\"，要有紧迫感）",
  "ttsText": "语音旁白（150-250字，带货主播风格，情绪递进：开场抛痛点→引出产品→卖点逐一击破→社会证明→限时紧迫→号召行动）"
}

要求：
- painPoint 必须生成，用设问句引发观众共鸣
- features 生成 3-5 条，每条要用数据说话（如"12小时持久保温"而非"保温效果好"）
- specs 生成 3-6 条产品规格（如有明确信息），否则返回空数组[]
- soldCount/rating/stockLeft 必须生成，用于信任背书和稀缺营销
- ttsText 要极具感染力，像李佳琦/薇娅的直播话术，口语化、有节奏感
- originalPrice 应为 price 的 1.5-3 倍，制造"超值"感知
- 只输出 JSON，不要其他内容`;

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
    throw new Error(`商品 Brain API 请求失败: ${response.status} ${errorText}`);
  }

  const result = await response.json();
  const fullContent = result.choices?.[0]?.message?.content;
  if (!fullContent) throw new Error('未获得商品数据');

  let jsonStr = fullContent.trim();
  if (jsonStr.startsWith('```json')) {
    jsonStr = jsonStr.replace(/^```json\s*/, '').replace(/```\s*$/, '');
  } else if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```\s*/, '').replace(/```\s*$/, '');
  }

  let parsed: ProductVideoData;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    throw new Error('商品数据解析失败：' + (err as Error).message + '\n原文：' + jsonStr);
  }

  if (!parsed.name || !parsed.features || !parsed.ttsText) {
    throw new Error('商品数据字段缺失，需要 name/features/ttsText');
  }

  // 补全可选字段
  parsed.specs = parsed.specs ?? [];
  parsed.painPoint = parsed.painPoint || `还在为选择${parsed.name}而犹豫？`;
  parsed.soldCount = parsed.soldCount || '10,000';
  parsed.rating = parsed.rating || '4.8';
  parsed.stockLeft = parsed.stockLeft || '50';

  console.log('商品数据解析成功:', parsed);
  return parsed;
}

/**
 * 调用 Qwen 生成中专教学视频内容
 */
export async function callGeminiTeaching(prompt: string): Promise<TeachingVideoData> {
  ensureKey();

  const systemPrompt = `你是中等职业学校（中专）的教学视频编导。根据用户输入的课程主题和任务描述，生成结构化的教学视频脚本。
适用于任何中专课程（电子技术、PLC编程、机械制图、计算机应用等）。

输出 JSON 格式：
{
  "courseTitle": "课程标题（如：电路原理图绘制）",
  "subject": "学科名称（如：电子技术基础）",
  "tasks": [
    {
      "title": "任务标题（如：放置原理图的元件）",
      "taskNumber": 1,
      "pageRef": "教材页码（如 p.133，可选，没有则不填）",
      "objectives": ["学习目标1", "学习目标2"],
      "steps": [
        {
          "title": "步骤标题（6-10字）",
          "content": "详细操作说明（30-60字，具体到菜单路径、工具名称、快捷键等）",
          "tips": "注意事项或技巧（可选，20字内）",
          "keyTerms": ["关键术语1", "关键术语2"]
        }
      ],
      "summary": "任务小结（20字内，可选）"
    }
  ],
  "ttsText": "完整的教学旁白文本，适合语音朗读，语速适中，语气亲切专业，200-400字"
}

要求：
- 生成 3-5 个任务（章节），每个任务包含 2-5 个操作步骤
- 步骤要具体、可操作（包含软件菜单路径、工具名称、快捷键等）
- 适合中专学生的语言水平，通俗易懂
- ttsText 要覆盖所有任务的核心内容，自然流畅，适合 TTS 朗读
- 每个任务至少有 2 个学习目标
- 只输出 JSON，不要其他内容`;

  console.log('调用 Teaching Brain API...');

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
    throw new Error(`Teaching Brain API 请求失败: ${response.status} ${errorText}`);
  }

  const result = await response.json();
  const fullContent = result.choices?.[0]?.message?.content;
  if (!fullContent) throw new Error('未获得教学内容');

  let jsonStr = fullContent.trim();
  if (jsonStr.startsWith('```json')) {
    jsonStr = jsonStr.replace(/^```json\s*/, '').replace(/```\s*$/, '');
  } else if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```\s*/, '').replace(/```\s*$/, '');
  }

  let parsed: TeachingVideoData;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    throw new Error('教学内容解析失败：' + (err as Error).message + '\n原文：' + jsonStr);
  }

  if (!parsed.courseTitle || !parsed.tasks || !parsed.ttsText) {
    throw new Error('教学数据字段缺失，需要 courseTitle/tasks/ttsText');
  }

  if (!Array.isArray(parsed.tasks) || parsed.tasks.length === 0) {
    throw new Error('tasks 必须是非空数组');
  }

  // 补全 taskNumber
  parsed.tasks.forEach((task, i) => {
    task.taskNumber = task.taskNumber || i + 1;
    task.objectives = task.objectives || [];
    task.steps = task.steps || [];
  });

  console.log('教学内容解析成功:', parsed);
  return parsed;
}

/**
 * 延迟函数
 */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
