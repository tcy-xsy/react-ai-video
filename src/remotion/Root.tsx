import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {TechShareComposition, type TechShareProps} from '../composition/TechShareComposition';
import {MathTeachingComposition, type MathTeachingProps} from '../composition/MathTeachingComposition';
import {DEFAULT_CONFIG} from '../types/config';
import {DEFAULT_MATH_CONFIG} from '../types/math';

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

const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="tech-share"
        component={TechShareComposition}
        width={1920}
        height={1080}
        fps={techDefaultProps.fps}
        durationInFrames={techDefaultProps.durationInFrames}
        defaultProps={techDefaultProps}
      />
      <Composition
        id="math-teaching"
        component={MathTeachingComposition}
        width={1920}
        height={1080}
        fps={mathDefaultProps.fps}
        durationInFrames={mathDefaultProps.durationInFrames}
        defaultProps={mathDefaultProps}
      />
    </>
  );
};

registerRoot(RemotionRoot);
