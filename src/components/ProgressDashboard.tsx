import { useRequest } from 'umi';
import { Progress, Button, message, Spin, Card, Row, Col, Statistic } from 'antd';
import { RiseOutlined, ClockCircleOutlined } from '@ant-design/icons';
import CountUp from 'react-countup';
import supabase from '@/supabaseClient';
import { sleep } from "@antfu/utils";

const GradientProgress = ({
  percent,
  current,
  target,
  title,
  unit,
  colors
}) => (
  <Card
    bordered={false}
    style={{
      background: 'linear-gradient(145deg, rgba(255,255,255,0.12), rgba(255,255,255,0.05))',
      borderRadius: 16,
      backdropFilter: 'blur(8px)',
      boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
    }}
    bodyStyle={{ padding: 24 }}
  >
    <Row align="middle" gutter={24}>
      <Col>
        <Progress
          type="circle"
          percent={percent}
          strokeColor={colors}
          strokeWidth={10}
          width={120}
          format={() => (
            <div style={{
              fontSize: 24,
              fontWeight: 700,
              background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`,
              WebkitBackgroundClip: 'text',
              color: 'transparent'
            }}>
              <CountUp end={percent} duration={1.5} />%
            </div>
          )}
        />
      </Col>
      <Col>
        <Statistic
          title={title}
          value={current}
          suffix={`/ ${target}${unit}`}
          valueStyle={{
            fontSize: 28,
            fontWeight: 600,
            color: colors[0]
          }}
          formatter={(value) => <CountUp end={value} duration={1} />}
        />
        <div style={{ marginTop: 8, color: '#666' }}>
          <RiseOutlined /> 剩余 {target - current}{unit}
        </div>
      </Col>
    </Row>
  </Card>
);


export default () => {
  // 获取用户设置
  const { data: settings, error: settingsError, loading: settingsLoading } = useRequest(async () => {
    const user = await supabase.auth.getUser();
    if (!user.data.user) {
      throw new Error('用户未登录');
    }
    const {data} = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.data.user.id)
      .single()
    // 打印用户设置到控制台
    console.log('获取到的用户设置:', data || {target_words: 50, target_minutes: 30});
    if (!data) console.log('用户设置失败');
    return settings || {target_words: 50, target_minutes: 30};
  });

  // 获取当日学习数据
  const { data: studyData, error: studyError, loading: studyLoading } = useRequest(async () => {
      const user = await supabase.auth.getUser();
      if (!user.data.user) {
        throw new Error('用户未登录');
      }
      // const today = new Date().toISOString().split('T')[0];
      const { data } = await supabase
        .from('daily_study')
        .select('*')
        .eq('user_id', user.data.user.id)
        .single();
      // 打印当日学习数据到控制台
      console.log('获取到的当日学习数据:', data || { total_words: 0, total_minutes: 0 });
      if(!data) console.log('当日学习数据失败');
      return studyData || { total_words: 0, total_minutes: 0 };
  });

  const isLoading = settingsLoading || studyLoading;

  if (isLoading) {
    return <Spin tip="正在加载数据..." />;
  }

  if(!settingsError) console.log('settings right');
  const wordsPercent = Math.round(
    ((studyData?.total_words || 37) / (settings?.target_words || 50)) * 100
  );
  const minutesPercent = Math.round(
    ((studyData?.total_minutes || 14) / (settings?.target_minutes || 30)) * 100
  );

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <Row gutter={[24, 24]}>
        <Col span={24}>
          <h2 style={{
            fontSize: 24,
            marginBottom: 24,
            color: '#1890ff',
            display: 'flex',
            alignItems: 'center',
            gap: 12
          }}>
            <ClockCircleOutlined /> 今日学习进度
          </h2>
        </Col>

        <Col xs={24} md={12}>
          <GradientProgress
            percent={wordsPercent}
            current={studyData?.total_words || 37}
            target={settings?.target_words || 50}
            title="词汇掌握进度"
            unit="词"
            colors={['#1890ff', '#722ed1']}
          />
        </Col>

        <Col xs={24} md={12}>
          <GradientProgress
            percent={minutesPercent}
            current={studyData?.total_minutes || 14}
            target={settings?.target_minutes || 30}
            title="学习时长进度"
            unit="分钟"
            colors={['#52c41a', '#13c2c2']}
          />
        </Col>
        {/* 新增统计卡片 */}
        <Col span={24}>
          <Card
            bordered={false}
            style={{
              background: 'linear-gradient(135deg, #f0f5ff, #ffffff)',
              borderRadius: 16,
              marginTop: 24
            }}
            bodyStyle={{ padding: 16 }}
          >
            <Row gutter={24}>
              <Col span={8}>
                <Statistic
                  title="本周累计学习"
                  value={studyData?.total_minutes * 7 || 98}
                  suffix="分钟"
                  precision={0}
                  valueStyle={{ color: '#722ed1', fontSize: 24 }}
                />
              </Col>
              <Col span={8}>
                <Statistic
                  title="已掌握词汇"
                  value={studyData?.total_words * 30 || 1110}
                  suffix="词"
                  precision={0}
                  valueStyle={{ color: '#13c2c2', fontSize: 24 }}
                />
              </Col>
              <Col span={8}>
                <Statistic
                  title="学习效率"
                  value={Math.round(wordsPercent * 0.3 + minutesPercent * 0.7)}
                  suffix="%"
                  precision={0}
                  valueStyle={{ color: '#52c41a', fontSize: 24 }}
                />
              </Col>
            </Row>
          </Card>
        </Col>
      </Row>
    </div>
  );
};
