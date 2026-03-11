// ── ERP 视频数据类型 ──────────────────────────────────────────────────────────

export type ERPMetric = {
  label: string;       // 指标名称，如"月度 GMV"
  value: string;       // 显示值，如"1,500,000"
  unit?: string;       // 单位前缀，如"¥"
  growth?: string;     // 增长率，如"+28%"
};

export type ERPVideoData = {
  tagline: string;                  // 视频主标语
  platforms: string[];              // 平台列表
  listings: {
    count: string;                  // 刊登数，如"15,234"
    highlight: string;              // 亮点文案，如"刊登效率提升 50%"
  };
  orders: {
    todayCount: string;             // 今日发货数
    flow: string[];                 // 履约流程步骤
  };
  metrics: ERPMetric[];             // 数据看板指标（建议 3 个）
  chartData: number[];              // 折线/柱状图数据（12 个月）
  cta: string;                      // 行动号召文案
  ttsText: string;                  // 语音旁白全文
};

// ── ERP 视频样式配置 ──────────────────────────────────────────────────────────

export type ERPConfig = {
  primaryColor: string;   // 品牌主色
  accentColor: string;    // 强调色
  bgColor: string;        // 背景色
};

export const DEFAULT_ERP_CONFIG: ERPConfig = {
  primaryColor: '#4778b8',
  accentColor: '#e8920a',
  bgColor: '#060d1f',
};

// ── 平台徽章颜色映射 ──────────────────────────────────────────────────────────

export const PLATFORM_COLORS: Record<string, {bg: string; text: string}> = {
  'Amazon':   { bg: '#ff9900', text: '#000' },
  'eBay':     { bg: '#e53238', text: '#fff' },
  'Walmart':  { bg: '#0071ce', text: '#fff' },
  '速卖通':   { bg: '#ff4747', text: '#fff' },
  'AliExpress': { bg: '#ff4747', text: '#fff' },
  'Mercado':  { bg: '#ffe600', text: '#333' },
  'Shopify':  { bg: '#96bf48', text: '#fff' },
  'TikTok':   { bg: '#010101', text: '#fff' },
  'Lazada':   { bg: '#f57224', text: '#fff' },
  'Shopee':   { bg: '#ee4d2d', text: '#fff' },
};

export const getPlatformColor = (name: string) =>
  PLATFORM_COLORS[name] ?? { bg: '#4778b8', text: '#fff' };
