// ── 通用中专教学视频数据类型 ─────────────────────────────────────────────────

/** 单个教学步骤 */
export type TeachingStep = {
  title: string;        // 步骤标题，如 "打开原理图库"
  content: string;      // 详细操作说明（30-60字）
  tips?: string;        // 注意事项或技巧
  keyTerms?: string[];  // 关键术语
};

/** 一个教学任务（章节） */
export type TeachingTask = {
  title: string;        // 任务标题，如 "放置原理图的元件"
  taskNumber: number;   // 序号（1-based）
  pageRef?: string;     // 教材页码，如 "p.133"
  objectives: string[]; // 学习目标（2-4条）
  steps: TeachingStep[];// 操作步骤（2-5个）
  summary?: string;     // 任务小结
};

/** AI 生成的完整教学视频数据 */
export type TeachingVideoData = {
  courseTitle: string;   // 课程标题
  subject: string;      // 学科名称
  instructor?: string;  // 讲师名称
  tasks: TeachingTask[];// 教学任务列表
  ttsText: string;      // 完整语音旁白文本
};

/** 视觉配置 */
export type TeachingConfig = {
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  textColor: string;
  taskTitleFontSize: number;
  stepFontSize: number;
  showTaskNumbers: boolean;
  showPageRefs: boolean;
  showTips: boolean;
};

export const DEFAULT_TEACHING_CONFIG: TeachingConfig = {
  primaryColor: '#06b6d4',  // 青色
  accentColor: '#f59e0b',   // 琥珀色
  bgColor: '#0a1628',       // 深蓝背景
  textColor: '#e2e8f0',     // 浅色文字
  taskTitleFontSize: 44,
  stepFontSize: 28,
  showTaskNumbers: true,
  showPageRefs: true,
  showTips: true,
};

export const DEFAULT_TEACHING_DATA: TeachingVideoData = {
  courseTitle: '电路原理图绘制',
  subject: '电子技术基础',
  tasks: [
    {
      title: '放置原理图的元件',
      taskNumber: 1,
      pageRef: 'p.133',
      objectives: ['掌握元件库的打开方式', '学会在原理图中放置和移动元件'],
      steps: [
        {
          title: '打开元件库面板',
          content: '在 Altium Designer 中，通过菜单栏选择"放置"→"元件"，或按快捷键 P+P 打开元件库面板。',
          tips: '确保已加载所需的元件库文件',
          keyTerms: ['元件库', '原理图编辑器'],
        },
        {
          title: '搜索并选择元件',
          content: '在元件库面板的搜索框中输入元件名称或型号，如"RES"查找电阻，双击选中的元件。',
          keyTerms: ['电阻', '电容', '集成电路'],
        },
        {
          title: '放置元件到原理图',
          content: '选中元件后，光标变为十字形，在原理图编辑区点击放置元件，按空格键旋转方向。',
          tips: '按 ESC 键可退出放置模式',
        },
      ],
      summary: '掌握元件放置的基本操作流程',
    },
    {
      title: '设置原理图元件的属性',
      taskNumber: 2,
      pageRef: 'p.141',
      objectives: ['学会修改元件的标识符和参数值'],
      steps: [
        {
          title: '双击元件打开属性面板',
          content: '双击已放置的元件，弹出"元件属性"对话框，可以修改元件的各项参数。',
          keyTerms: ['属性面板', '参数'],
        },
        {
          title: '修改元件标识符和值',
          content: '在属性面板中，修改 Designator（如 R1、C1）和 Value（如 10kΩ、100μF）等关键参数。',
          tips: '标识符要保持唯一，不能重复',
          keyTerms: ['Designator', 'Value'],
        },
      ],
      summary: '能够正确设置元件属性',
    },
    {
      title: '原理图电路绘制',
      taskNumber: 3,
      pageRef: 'p.147',
      objectives: ['掌握导线连接方法', '学会使用网络标号'],
      steps: [
        {
          title: '使用导线连接元件',
          content: '选择"放置"→"导线"或按快捷键 P+W，从一个元件引脚点击拖动到另一个元件引脚完成连接。',
          keyTerms: ['导线', '引脚', '节点'],
        },
        {
          title: '添加电源和接地符号',
          content: '通过"放置"→"电源端口"添加 VCC 和 GND 符号，确保电路供电正确。',
          tips: '注意电源符号的方向',
          keyTerms: ['VCC', 'GND', '电源端口'],
        },
        {
          title: '放置网络标号',
          content: '对于远距离连接，使用"放置"→"网络标号"替代长导线，同名标号表示电气连接。',
          keyTerms: ['网络标号', '电气连接'],
        },
      ],
      summary: '完成基本电路连线',
    },
    {
      title: '绘制振荡电路原理图',
      taskNumber: 4,
      objectives: ['综合运用前三个任务的知识', '独立完成振荡电路原理图'],
      steps: [
        {
          title: '分析振荡电路结构',
          content: '了解 RC 振荡电路的基本组成：运算放大器、电阻网络、电容反馈网络，明确各元件作用。',
          keyTerms: ['RC振荡', '运算放大器', '反馈网络'],
        },
        {
          title: '放置核心元件',
          content: '依次放置运算放大器（如 LM741）、电阻（R1-R4）、电容（C1-C3），按电路拓扑排列。',
        },
        {
          title: '完成电路连线并检查',
          content: '按照电路图连接所有导线，添加电源和接地，运行 ERC 电气规则检查确保无错误。',
          tips: '保存前务必运行 ERC 检查',
          keyTerms: ['ERC', '电气规则检查'],
        },
      ],
      summary: '独立完成完整的振荡电路原理图',
    },
  ],
  ttsText: '同学们好，今天我们来学习电路原理图绘制。本节课共有四个任务。第一个任务是放置原理图的元件，我们将学习如何打开元件库、搜索元件并放置到原理图中。第二个任务是设置元件属性，包括修改标识符和参数值。第三个任务是绘制电路，学会使用导线连接元件、添加电源接地符号和网络标号。最后一个任务是综合运用所学知识，独立完成一个振荡电路原理图。让我们开始吧。',
};
