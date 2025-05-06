// src/pages/YourPage.tsx
import React from 'react';
import { PageContainer } from '@ant-design/pro-layout';

const SplitLayoutPage: React.FC = () => {
  return (
    <PageContainer
      header={{
        title: '分区悬浮布局示例',
      }}
      // 关闭默认的页脚
      footer={false}
    >
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        height: 'calc(100vh - 64px)', // 减去头部高度
        position: 'relative'
      }}>
        {/* 上半部分内容 */}
        <div style={{
          flex: 1,
          overflow: 'auto',
          border: '1px solid #eee',
          padding: 24,
          marginBottom: 8
        }}>
          <h2>上部内容区（可滚动）</h2>
          {/* 这里放你的实际内容 */}
          <div style={{ height: '1500px', background: '#f0f8ff' }}>
            上半部分的长内容...
          </div>
        </div>

        {/* 下半部分固定悬浮区 */}
        <div style={{
          background: '#fff',
          padding: 24,
          borderTop: '1px solid #e8e8e8',
          boxShadow: '0 -2px 8px rgba(0, 0, 0, 0.05)',
          position: 'sticky',
          bottom: 0,
          zIndex: 1
        }}>
          <h2>底部悬浮区</h2>
          <div>这里的内容始终固定在底部</div>
          {/* 这里放你的实际内容 */}
        </div>
      </div>
    </PageContainer>
  );
};

export default SplitLayoutPage;
