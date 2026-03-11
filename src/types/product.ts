// ── 商品视频数据类型 ───────────────────────────────────────────────────────────

export type ProductFeature = {
  icon: string;        // emoji 图标
  title: string;       // 卖点标题（6 字内）
  desc: string;        // 卖点说明（20 字内）
};

export type ProductSpec = {
  label: string;       // 规格名
  value: string;       // 规格值
};

export type ProductVideoData = {
  name: string;                // 商品名称
  tagline: string;             // 主标语
  painPoint?: string;          // 痛点文案，如"还在为洗杯子烦恼？"
  price?: string;              // 现价，如"¥299"
  originalPrice?: string;      // 原价（划线价），如"¥599"
  discount?: string;           // 折扣标签，如"限时5折"
  brand?: string;              // 品牌名
  features: ProductFeature[];  // 3-5 条卖点
  specs?: ProductSpec[];       // 规格参数
  soldCount?: string;          // 已售数量，如"128,000"
  rating?: string;             // 评分，如"4.9"
  stockLeft?: string;          // 剩余库存，如"38"
  cta: string;                 // 行动号召
  ttsText: string;             // 语音旁白
};

// ── 商品视频样式配置 ───────────────────────────────────────────────────────────

export type ProductConfig = {
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  textColor: string;
};

export const DEFAULT_PRODUCT_CONFIG: ProductConfig = {
  primaryColor: '#f59e0b',
  accentColor: '#ef4444',
  bgColor: '#0a0a0a',
  textColor: '#f5f5f5',
};
