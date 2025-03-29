import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import { Card, theme, Button } from 'antd';
import React, { useState } from 'react';
// 新增导入组件
import ProgressDashboard from '@/components/ProgressDashboard';
import GoalSetting from '@/components/GoalSetting';

const InfoCard: React.FC<{
  title: string;
  index: number;
  desc: string;
  href: string;
}> = ({ title, href, index, desc }) => {
  const { useToken } = theme;
  const { token } = useToken();

  return (
    <div
      style={{
        backgroundColor: token.colorBgContainer,
        boxShadow: token.boxShadow,
        borderRadius: '8px',
        fontSize: '14px',
        color: token.colorTextSecondary,
        lineHeight: '22px',
        padding: '16px 19px',
        minWidth: '220px',
        flex: 1,
      }}
    >
      <div
        style={{
          display: 'flex',
          gap: '4px',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            lineHeight: '22px',
            backgroundSize: '100%',
            textAlign: 'center',
            padding: '8px 16px 16px 12px',
            color: '#FFF',
            fontWeight: 'bold',
            backgroundImage:
              "url('https://gw.alipayobjects.com/zos/bmw-prod/daaf8d50-8e6d-4251-905d-676a24ddfa12.svg')",
          }}
        >
          {index}
        </div>
        <div
          style={{
            fontSize: '16px',
            color: token.colorText,
            paddingBottom: 8,
          }}
        >
          {title}
        </div>
      </div>
      <div
        style={{
          fontSize: '14px',
          color: token.colorTextSecondary,
          textAlign: 'justify',
          lineHeight: '22px',
          marginBottom: 8,
        }}
      >
        {desc}
      </div>
      <a href={href} target="_blank" rel="noreferrer">
        立即体验 {'>'}
      </a>
    </div>
  );
};

const Welcome: React.FC = () => {
  const { token } = theme.useToken();
  const { initialState } = useModel('@@initialState');
  const [showGoalSetting, setShowGoalSetting] = useState(false);

  return (
    <PageContainer>
      {/* 目标设置弹窗 */}
      <GoalSetting
        visible={showGoalSetting}
        onClose={() => setShowGoalSetting(false)}
      />

      <Card
        style={{
          borderRadius: 8,
          position: 'relative',
        }}
        bodyStyle={{
          backgroundImage:
            initialState?.settings?.navTheme === 'realDark'
              ? 'linear-gradient(75deg, #1A1B1F 0%, #191C1F 100%)'
              : 'linear-gradient(75deg, #FBFDFF 0%, #F5F7FF 100%)',
        }}
      >
        {/* 新增进度看板 */}
        <div style={{ marginBottom: 32 }}>
          <ProgressDashboard
            onSettingClick={() => setShowGoalSetting(true)}
          />
        </div>

        <div
          style={{
            backgroundPosition: '100% -30%',
            backgroundRepeat: 'no-repeat',
            backgroundSize: '274px auto',
            backgroundImage:
              "url('https://gw.alipayobjects.com/mdn/rms_a9745b/afts/img/A*BuFmQqsB2iAAAAAAAAAAAAAAARQnAQ')",
          }}
        >
          <div
            style={{
              fontSize: '20px',
              color: token.colorTextHeading,
              marginBottom: 8,
            }}
          >
            欢迎使用智能单词练习系统
          </div>
          <p
            style={{
              fontSize: '14px',
              color: token.colorTextSecondary,
              lineHeight: '22px',
              marginBottom: 32,
              width: '65%',
            }}
          >
            基于艾宾浩斯记忆曲线算法，智能规划你的学习路径。每日坚持练习，30天词汇量突破5000！
          </p>

          {/* 功能入口卡片 */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 16,
              marginTop: 40,
            }}
          >
            <InfoCard
              index={1}
              href="/practice"
              title="开始今日练习"
              desc="根据记忆曲线生成个性化练习题，包含拼写/听力/选择题等多种题型"
            />
            <InfoCard
              index={2}
              href="/stats"
              title="学习报告"
              desc="可视化学习数据：记忆保持率/遗忘曲线/进步趋势分析"
            />
            <InfoCard
              index={3}
              href="/words"
              title="我的词库"
              desc="管理你的专属词库，支持Excel导入/智能分类/难词标记"
            />
          </div>

          {/* 快捷操作区 */}
          <div style={{ marginTop: 32 }}>
            <Button
              type="primary"
              size="large"
              onClick={() => window.location.href = '/practice'}
              style={{ marginRight: 16 }}
            >
              立即开始练习
            </Button>
            <Button
              size="large"
              onClick={() => setShowGoalSetting(true)}
            >
              修改今日目标
            </Button>
          </div>
        </div>
      </Card>
    </PageContainer>
  );
};

export default Welcome;
