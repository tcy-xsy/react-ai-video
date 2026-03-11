import React from 'react';
import {Composition, type CalculateMetadataFunction, registerRoot} from 'remotion';
import {TechShareComposition, type TechShareProps} from '../composition/TechShareComposition';
import {MathTeachingComposition, type MathTeachingProps} from '../composition/MathTeachingComposition';
import {ProductComposition, PRODUCT_DEFAULT_FRAMES, type ProductCompositionProps} from '../composition/ProductComposition';
import {SalesStatsComposition, SALES_TOTAL_FRAMES, type SalesStatsCompositionProps} from '../composition/SalesStatsComposition';
import {DEFAULT_CONFIG} from '../types/config';
import {DEFAULT_MATH_CONFIG} from '../types/math';
import {DEFAULT_PRODUCT_CONFIG} from '../types/product';
import {DEFAULT_SALES_CONFIG, DEFAULT_SALES_DATA} from '../types/sales';
import {TeachingComposition, TEACHING_DEFAULT_FRAMES, type TeachingCompositionProps} from '../composition/TeachingComposition';
import {DEFAULT_TEACHING_CONFIG, DEFAULT_TEACHING_DATA} from '../types/teaching';

// 动态时长：从 props.durationInFrames 读取，实现音画同步
const productCalculateMetadata: CalculateMetadataFunction<ProductCompositionProps> = async ({props}) => {
  return {
    durationInFrames: props.durationInFrames || PRODUCT_DEFAULT_FRAMES,
  };
};

const salesCalculateMetadata: CalculateMetadataFunction<SalesStatsCompositionProps> = async ({props}) => {
  return {
    durationInFrames: props.durationInFrames || SALES_TOTAL_FRAMES,
  };
};

const techCalculateMetadata: CalculateMetadataFunction<TechShareProps> = async ({props}) => {
  return {
    durationInFrames: props.durationInFrames || 360,
  };
};

const mathCalculateMetadata: CalculateMetadataFunction<MathTeachingProps> = async ({props}) => {
  return {
    durationInFrames: props.durationInFrames || 450,
  };
};

const teachingCalculateMetadata: CalculateMetadataFunction<TeachingCompositionProps> = async ({props}) => {
  return {
    durationInFrames: props.durationInFrames || TEACHING_DEFAULT_FRAMES,
  };
};

const techDefaultProps: TechShareProps = {
  title: '前端技术分享',
  scenes: [
    {
      title: '示例场景',
      code: 'const example = "Hello World";',
      language: 'typescript',
      explanation: '这是一个示例场景',
    },
  ],
  audioUrl: undefined,
  durationInFrames: 360,
  fps: 30,
  config: DEFAULT_CONFIG,
};

const mathDefaultProps: MathTeachingProps = {
  problem: {
    title: '加法练习',
    question: '小明有 3 个苹果，妈妈又给了他 2 个，现在一共有多少个苹果？',
    type: 'addition',
    grade: 1,
    steps: [
      {
        description: '首先，我们看看小明原来有几个苹果',
        expression: '3',
        visualization: {
          type: 'counting',
          items: 3,
          icon: '🍎',
        },
      },
      {
        description: '然后，妈妈又给了他 2 个苹果',
        expression: '+ 2',
        visualization: {
          type: 'counting',
          items: 2,
          icon: '🍎',
        },
      },
      {
        description: '把它们加在一起',
        expression: '3 + 2',
        highlight: '+',
      },
    ],
    answer: '3 + 2 = 5',
  },
  audioUrl: undefined,
  durationInFrames: 450,
  fps: 30,
  config: DEFAULT_MATH_CONFIG,
};

const productDefaultProps: ProductCompositionProps = {
  data: {
    name: '示例商品',
    tagline: '品质生活，从这里开始',
    painPoint: '还在为选择合适的产品而烦恼？',
    price: '¥299',
    originalPrice: '¥599',
    discount: '限时5折',
    brand: '品牌名',
    features: [
      {icon: '✨', title: '高品质材料', desc: '采用优质材料，耐用舒适'},
      {icon: '🎨', title: '精美设计', desc: '简约时尚，百搭风格'},
      {icon: '🚀', title: '卓越性能', desc: '超越期待的使用体验'},
    ],
    specs: [],
    soldCount: '128,000',
    rating: '4.9',
    stockLeft: '38',
    cta: '立即购买',
    ttsText: '这款产品采用高品质材料，精心设计，带来卓越体验。',
  },
  config: DEFAULT_PRODUCT_CONFIG,
  images: [],
  audioUrl: undefined,
  durationInFrames: PRODUCT_DEFAULT_FRAMES,
  fps: 30,
};

const salesDefaultProps: SalesStatsCompositionProps = {
  data: DEFAULT_SALES_DATA,
  config: DEFAULT_SALES_CONFIG,
  audioUrl: undefined,
  durationInFrames: SALES_TOTAL_FRAMES,
  fps: 30,
};

const teachingDefaultProps: TeachingCompositionProps = {
  data: DEFAULT_TEACHING_DATA,
  audioUrl: undefined,
  durationInFrames: TEACHING_DEFAULT_FRAMES,
  fps: 30,
  config: DEFAULT_TEACHING_CONFIG,
};

const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="sales-stats"
        component={SalesStatsComposition}
        width={1920}
        height={1080}
        fps={30}
        durationInFrames={SALES_TOTAL_FRAMES}
        defaultProps={salesDefaultProps}
        calculateMetadata={salesCalculateMetadata}
      />
      <Composition
        id="tech-share"
        component={TechShareComposition}
        width={1920}
        height={1080}
        fps={techDefaultProps.fps}
        durationInFrames={techDefaultProps.durationInFrames}
        defaultProps={techDefaultProps}
        calculateMetadata={techCalculateMetadata}
      />
      <Composition
        id="math-teaching"
        component={MathTeachingComposition}
        width={1920}
        height={1080}
        fps={mathDefaultProps.fps}
        durationInFrames={mathDefaultProps.durationInFrames}
        defaultProps={mathDefaultProps}
        calculateMetadata={mathCalculateMetadata}
      />
      <Composition
        id="product-demo"
        component={ProductComposition}
        width={1920}
        height={1080}
        fps={30}
        durationInFrames={PRODUCT_DEFAULT_FRAMES}
        defaultProps={productDefaultProps}
        calculateMetadata={productCalculateMetadata}
      />
      <Composition
        id="teaching-video"
        component={TeachingComposition}
        width={1920}
        height={1080}
        fps={30}
        durationInFrames={TEACHING_DEFAULT_FRAMES}
        defaultProps={teachingDefaultProps}
        calculateMetadata={teachingCalculateMetadata}
      />
    </>
  );
};

registerRoot(RemotionRoot);
