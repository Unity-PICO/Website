import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import {Card, theme, Button, Col, Row, Statistic} from 'antd';
import React, { useState } from 'react';
import ProgressDashboard from '@/components/ProgressDashboard';
import GoalSetting from '@/components/GoalSetting';
import { FireOutlined } from '@ant-design/icons';
import CountUp from 'react-countup';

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

const DaysStreakCard = ({ days = 0 }) => {
  const { token } = theme.useToken();
  return (
    <Card
      bordered={false}
      style={{
        background: `linear-gradient(135deg, ${token.colorWarning} 0%, ${token.colorError} 100%)`,
        boxShadow: '0 4px 12px rgba(255, 86, 0, 0.3)',
        borderRadius: 16,
        overflow: 'hidden',
        position: 'relative',
      }}
      bodyStyle={{ padding: '24px' }}
    >
      <Row align="middle" gutter={16}>
        <Col>
          <div style={{
            background: 'rgba(255,255,255,0.2)',
            borderRadius: '50%',
            padding: 16,
            fontSize: 0
          }}>
            <FireOutlined style={{
              fontSize: 32,
              color: '#fff',
              transform: 'rotate(15deg)'
            }} />
          </div>
        </Col>
        <Col>
          <Statistic
            title={
              <span style={{
                color: 'rgba(255,255,255,0.8)',
                fontSize: 16
              }}>
                连续练习天数
              </span>
            }
            value={days}
            valueStyle={{
              color: '#fff',
              fontSize: 42,
              fontWeight: 700,
              textShadow: '0 2px 4px rgba(0,0,0,0.15)'
            }}
            formatter={(value) => (
              <CountUp
                end={value}
                duration={1.5}
                separator=","
              />
            )}
          />
          <div style={{
            marginTop: 8,
            color: 'rgba(255,255,255,0.8)',
            fontSize: 12
          }}>
            再接再厉！🔥
          </div>
        </Col>
      </Row>

      {/* 装饰性元素 */}
      <div style={{
        position: 'absolute',
        top: -20,
        right: -40,
        width: 120,
        height: 120,
        background: 'rgba(255,255,255,0.08)',
        borderRadius: '50%'
      }} />
    </Card>
  );
};

const Welcome: React.FC = () => {
  const { token } = theme.useToken();
  const { initialState } = useModel('@@initialState');
  const [showGoalSetting, setShowGoalSetting] = useState(false);
  const [daysStreak, setDaysStreak] = useState(7); // 模拟7天连胜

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
        <div style={{marginBottom: 32}}>
          <Row gutter={24}>
            <Col span={16}>
              <ProgressDashboard
                onSettingClick={() => setShowGoalSetting(true)}
              />
            </Col>
            <Col span={8}>
              <DaysStreakCard days={daysStreak}/>
            </Col>
          </Row>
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
            欢迎使用HIT-COZE雅思练习系统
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
            搭载AI智能诊断，结合海量真题资源，雅思练习系统为你量身规划学习路径，高效提分不是梦！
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
              href="/word-spelling"
              title="单词拼写练习"
              desc="AI语音加持的单词拼写系统，精准发音示范，即时纠错反馈，让你在听读间高效掌握单词拼写"
            />
            <InfoCard
              index={2}
              href="/reading_selection"
              title="阅读练习"
              desc="定制专属阅读计划，精准剖析文本，快速提升阅读能力与技巧"
            />
            <InfoCard
              index={3}
              href="/writing"
              title="写作训练"
              desc="融合AI智能批改的写作练习系统，语法纠错/思维拓展，助你短时间提升雅思写作水平"
            />
            <InfoCard
              index={4}
              href="/speaking"
              title="口语训练"
              desc="毫秒级延迟，AI大模型助你超沉浸式还原雅思口语场景"
            />
          </div>

        </div>
      </Card>
    </PageContainer>
  );
};

export default Welcome;
