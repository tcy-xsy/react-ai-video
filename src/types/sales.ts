// ── 电商销售统计视频数据类型 ─────────────────────────────────────────────────

export type KPI = {
  label: string;
  value: string;       // 展示字符串，如 "¥8,420 万"
  rawValue: number;    // 数字，用于动画
  unit?: string;       // 前缀单位，如 "¥"
  suffix?: string;     // 后缀，如 " 万"
  growth: string;      // 增长标签，如 "+36%"
  positive?: boolean;  // true = 绿色，false = 红色
};

export type Category = {
  name: string;
  pct: number;         // 百分比 0-100
  color: string;
};

export type Platform = {
  name: string;
  gmv: number;         // 单位：万元
  color: string;
};

export type TopProduct = {
  name: string;
  salesCount: number;
  revenue: string;     // 如 "¥286 万"
  growth: string;      // 如 "+142%"
};

export type SalesStatsData = {
  title: string;
  brand: string;
  period: string;
  kpis: KPI[];
  monthlyGMV: number[];       // 12 个月，单位：万元
  categories: Category[];
  platforms: Platform[];
  topProducts: TopProduct[];  // TOP 5
  yoy: {
    current: number[];        // 今年 12 个月
    prev: number[];           // 去年 12 个月
  };
  goal: string;               // 下一年目标
  cta: string;
  ttsText: string;            // 语音旁白文本
};

export type SalesConfig = {
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  textColor: string;
  chartColors: string[];
};

// ── 默认配置 ──────────────────────────────────────────────────────────────────

export const DEFAULT_SALES_CONFIG: SalesConfig = {
  primaryColor: '#3b82f6',
  accentColor: '#f59e0b',
  bgColor: '#020617',
  textColor: '#f1f5f9',
  chartColors: ['#3b82f6', '#f59e0b', '#22c55e', '#a855f7', '#06b6d4'],
};

// ── 默认示例数据 ──────────────────────────────────────────────────────────────

export const DEFAULT_SALES_DATA: SalesStatsData = {
  title: '2024 电商销售年度报告',
  brand: '示例旗舰店',
  period: '2024 全年',
  kpis: [
    {label: '总 GMV',   value: '¥8,420 万', rawValue: 8420,   unit: '¥', suffix: ' 万', growth: '+36%', positive: true},
    {label: '订单量',   value: '128,600',   rawValue: 128600,                            growth: '+28%', positive: true},
    {label: '客单价',   value: '¥65.5',     rawValue: 65.5,   unit: '¥',               growth: '+6%',  positive: true},
    {label: '转化率',   value: '3.8%',      rawValue: 3.8,                suffix: '%',  growth: '+0.5pp', positive: true},
  ],
  monthlyGMV: [320, 280, 410, 490, 560, 620, 680, 710, 750, 820, 1420, 1360],
  categories: [
    {name: '服装配饰', pct: 32, color: '#3b82f6'},
    {name: '美妆护肤', pct: 24, color: '#f59e0b'},
    {name: '数码电器', pct: 18, color: '#22c55e'},
    {name: '食品饮料', pct: 14, color: '#a855f7'},
    {name: '其他',     pct: 12, color: '#64748b'},
  ],
  platforms: [
    {name: '天猫',   gmv: 3200, color: '#ff6200'},
    {name: '京东',   gmv: 2100, color: '#e60012'},
    {name: '拼多多', gmv: 1500, color: '#e02e2e'},
    {name: '抖音',   gmv: 980,  color: '#1d1d1f'},
    {name: '快手',   gmv: 640,  color: '#ff5400'},
  ],
  topProducts: [
    {name: '爆款连衣裙 A款',    salesCount: 28600, revenue: '¥286 万', growth: '+142%'},
    {name: '补水面膜礼盒装',    salesCount: 19200, revenue: '¥192 万', growth: '+89%'},
    {name: '无线蓝牙耳机 Pro',  salesCount: 15800, revenue: '¥395 万', growth: '+67%'},
    {name: '有机红枣礼盒',      salesCount: 12400, revenue: '¥62 万',  growth: '+54%'},
    {name: '运动跑步鞋 B款',    salesCount: 9600,  revenue: '¥240 万', growth: '+38%'},
  ],
  yoy: {
    current: [320, 280, 410, 490, 560, 620, 680, 710, 750, 820, 1420, 1360],
    prev:    [230, 200, 310, 360, 420, 480, 510, 540, 580, 640, 980,  950],
  },
  goal: '2025 年目标：GMV 突破 1.5 亿',
  cta:  '数据赋能，持续增长',
  ttsText: `欢迎收看示例旗舰店二零二四年度电商销售报告。过去一年，全年总GMV达到八千四百二十万元，同比增长百分之三十六；订单量突破十二万八千单，增长百分之二十八；客单价稳步提升至六十五点五元。从月度走势来看，全年呈现稳健增长态势，双十一大促期间GMV单月突破一千四百万元，创下历史新高。品类结构上，服装配饰占比最高达百分之三十二，美妆护肤紧随其后。平台方面，天猫继续领跑，年度GMV达三千两百万元；抖音快手等兴趣电商渠道增速显著。热销榜单中，爆款连衣裙以两万八千六百件的销量夺得年度冠军，同比增长高达百分之一百四十二。展望二零二五年，我们全力冲击GMV破亿五目标。数据赋能，持续增长！`,
};
