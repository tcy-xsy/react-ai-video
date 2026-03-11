import React, {useState} from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import MathApp from './MathApp';
import ProductApp from './ProductApp';
import SalesApp from './SalesApp';
import TeachingApp from './TeachingApp';
import './styles.css';

const AppSelector: React.FC = () => {
  const [mode, setMode] = useState<'select' | 'tech' | 'math' | 'product' | 'sales' | 'teaching'>('select');

  if (mode === 'tech') {
    return (
      <>
        <button
          onClick={() => setMode('select')}
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 9999,
            padding: '8px 16px',
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'rgba(0,0,0,0.6)',
            color: '#fff',
            fontSize: '14px',
            cursor: 'pointer',
          }}
        >
          ← 切换模式
        </button>
        <App />
      </>
    );
  }

  if (mode === 'math') {
    return (
      <>
        <button
          onClick={() => setMode('select')}
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 9999,
            padding: '8px 16px',
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'rgba(0,0,0,0.6)',
            color: '#fff',
            fontSize: '14px',
            cursor: 'pointer',
          }}
        >
          ← 切换模式
        </button>
        <MathApp />
      </>
    );
  }

  if (mode === 'product') {
    return (
      <>
        <button
          onClick={() => setMode('select')}
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 9999,
            padding: '8px 16px',
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'rgba(0,0,0,0.6)',
            color: '#fff',
            fontSize: '14px',
            cursor: 'pointer',
          }}
        >
          ← 切换模式
        </button>
        <ProductApp />
      </>
    );
  }

  if (mode === 'sales') {
    return (
      <>
        <button
          onClick={() => setMode('select')}
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 9999,
            padding: '8px 16px',
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'rgba(0,0,0,0.6)',
            color: '#fff',
            fontSize: '14px',
            cursor: 'pointer',
          }}
        >
          ← 切换模式
        </button>
        <SalesApp />
      </>
    );
  }

  if (mode === 'teaching') {
    return (
      <>
        <button
          onClick={() => setMode('select')}
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 9999,
            padding: '8px 16px',
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'rgba(0,0,0,0.6)',
            color: '#fff',
            fontSize: '14px',
            cursor: 'pointer',
          }}
        >
          ← 切换模式
        </button>
        <TeachingApp />
      </>
    );
  }

return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(circle at 20% 20%, rgba(56, 189, 248, 0.12), transparent 30%), radial-gradient(circle at 80% 10%, rgba(168, 85, 247, 0.12), transparent 28%), #020617',
      }}
    >
      <div style={{textAlign: 'center', color: '#e2e8f0'}}>
        <h1 style={{fontSize: '48px', marginBottom: '16px'}}>AI 视频生成器</h1>
        <p style={{fontSize: '18px', color: '#94a3b8', marginBottom: '48px'}}>选择一个场景开始创作</p>
        <div style={{display: 'flex', gap: '24px', justifyContent: 'center'}}>
          <button
            onClick={() => setMode('tech')}
            style={{
              padding: '24px 48px',
              fontSize: '20px',
              borderRadius: '16px',
              border: '2px solid rgba(79, 195, 247, 0.3)',
              background: 'linear-gradient(135deg, rgba(79, 195, 247, 0.1), rgba(102, 126, 234, 0.1))',
              color: '#4fc3f7',
              cursor: 'pointer',
              transition: 'all 0.3s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow = '0 12px 40px rgba(79, 195, 247, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            💻 前端技术分享
          </button>
          <button
            onClick={() => setMode('math')}
            style={{
              padding: '24px 48px',
              fontSize: '20px',
              borderRadius: '16px',
              border: '2px solid rgba(255, 107, 107, 0.3)',
              background: 'linear-gradient(135deg, rgba(255, 107, 107, 0.1), rgba(255, 230, 109, 0.1))',
              color: '#ff6b6b',
              cursor: 'pointer',
              transition: 'all 0.3s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow = '0 12px 40px rgba(255, 107, 107, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            🎓 小学数学教学
          </button>
          <button
            onClick={() => setMode('product')}
            style={{
              padding: '24px 48px',
              fontSize: '20px',
              borderRadius: '16px',
              border: '2px solid rgba(245, 158, 11, 0.3)',
              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(239, 68, 68, 0.1))',
              color: '#f59e0b',
              cursor: 'pointer',
              transition: 'all 0.3s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow = '0 12px 40px rgba(245, 158, 11, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            📦 商品介绍视频
          </button>
          <button
            onClick={() => setMode('sales')}
            style={{
              padding: '24px 48px',
              fontSize: '20px',
              borderRadius: '16px',
              border: '2px solid rgba(59, 130, 246, 0.3)',
              background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1), rgba(6, 182, 212, 0.1))',
              color: '#3b82f6',
              cursor: 'pointer',
              transition: 'all 0.3s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow = '0 12px 40px rgba(59, 130, 246, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            📊 销售统计报告
          </button>
          <button
            onClick={() => setMode('teaching')}
            style={{
              padding: '24px 48px',
              fontSize: '20px',
              borderRadius: '16px',
              border: '2px solid rgba(6, 182, 212, 0.3)',
              background: 'linear-gradient(135deg, rgba(6, 182, 212, 0.1), rgba(245, 158, 11, 0.1))',
              color: '#06b6d4',
              cursor: 'pointer',
              transition: 'all 0.3s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow = '0 12px 40px rgba(6, 182, 212, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            🎓 中专课程教学
          </button>
        </div>
      </div>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <AppSelector />
  </React.StrictMode>,
);
