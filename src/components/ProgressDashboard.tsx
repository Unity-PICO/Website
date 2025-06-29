import { useRequest } from 'ahooks';
import { Progress, Button, message, Spin, Card, Row, Col, Statistic } from 'antd';
import { RiseOutlined, ClockCircleOutlined } from '@ant-design/icons';
import CountUp from 'react-countup';
import supabase from '../pages/supabaseClient';
import { sleep } from "@antfu/utils";
import { getBeijingToday } from '../utils/dateUtils';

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
          <RiseOutlined /> 剩余 {Math.max(0, target - current)}{unit}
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
    const {data, error} = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.data.user.id)
      .single();
    
    // 打印用户设置到控制台
    console.log('获取到的用户设置:', data || {target_words: 50, target_minutes: 30});
    if (error) {
      console.log('用户设置获取失败:', error);
      return {target_words: 50, target_minutes: 30};
    }
    return data || {target_words: 50, target_minutes: 30};
  });

  // 获取当日学习数据
  const { data: learningData, error: learningError, loading: learningLoading } = useRequest(async () => {
      const user = await supabase.auth.getUser();
      if (!user.data.user) {
        throw new Error('用户未登录');
      }
      const today = getBeijingToday();
      const { data, error } = await supabase
        .from('user_learning_records')
        .select('module_type, activity')
        .eq('user_id', user.data.user.id)
        .eq('finish_date', today)
        .in('module_type', ['vocabulary', 'reading', 'writing', 'speaking']);
      
      // 打印当日学习数据到控制台
      console.log('获取到的当日学习数据:', data || []);
      if (error) {
        console.log('当日学习数据获取失败:', error);
        return [];
      }
      return data || [];
  });

  const isLoading = settingsLoading || learningLoading;

  if (isLoading) {
    return <Spin tip="正在加载数据..." />;
  }

  if (settingsError) {
    console.error('用户设置加载错误:', settingsError);
  }
  if (learningError) {
    console.error('学习数据加载错误:', learningError);
  }
  
  // 计算各模块学习数据
  const vocabularyData = learningData?.filter(record => record.module_type === 'vocabulary') || [];
  const readingData = learningData?.filter(record => record.module_type === 'reading') || [];
  const writingData = learningData?.filter(record => record.module_type === 'writing') || [];
  const speakingData = learningData?.filter(record => record.module_type === 'speaking') || [];
  
  // 计算各项学习数量
  const totalVocabularyActivity = vocabularyData.reduce((sum, record) => sum + (record.activity || 0), 0);
  const totalReadingActivity = readingData.reduce((sum, record) => {
    const articles = record.activity ? record.activity.split(',').filter(id => id.trim()) : [];
    return sum + articles.length;
  }, 0);
  const totalWritingActivity = writingData.reduce((sum, record) => {
    const articles = record.activity ? record.activity.split(',').filter(id => id.trim()) : [];
    return sum + articles.length;
  }, 0);
  const totalSpeakingActivity = speakingData.reduce((sum, record) => sum + (Number(record.activity) || 0), 0);
  
  const wordsPercent = Math.min(100, Math.round(
    (totalVocabularyActivity / (settings?.target_words || 50)) * 100
  ));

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

        <Col xs={24} lg={12}>
          <GradientProgress
            percent={wordsPercent}
            current={totalVocabularyActivity}
            target={settings?.target_words || 50}
            title="词汇掌握进度"
            unit="词"
            colors={['#1890ff', '#722ed1']}
          />
        </Col>
        
        <Col xs={24} lg={12}>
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
                <div style={{
                  width: 80,
                  height: 80,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #52c41a, #13c2c2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontSize: 32,
                  fontWeight: 700
                }}>
                  {totalReadingActivity}
                </div>
              </Col>
              <Col>
                <div style={{
                  fontSize: 16,
                  color: '#666',
                  marginBottom: 4
                }}>
                  阅读完成量
                </div>
                <div style={{
                  fontSize: 14,
                  color: '#999'
                }}>
                  今日已完成 {totalReadingActivity} 篇
                </div>
              </Col>
            </Row>
          </Card>
        </Col>
        
        <Col xs={24} lg={12}>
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
                <div style={{
                  width: 80,
                  height: 80,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #fa8c16, #faad14)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontSize: 32,
                  fontWeight: 700
                }}>
                  {totalWritingActivity}
                </div>
              </Col>
              <Col>
                <div style={{
                  fontSize: 16,
                  color: '#666',
                  marginBottom: 4
                }}>
                  写作完成量
                </div>
                <div style={{
                  fontSize: 14,
                  color: '#999'
                }}>
                  今日已完成 {totalWritingActivity} 篇
                </div>
              </Col>
            </Row>
          </Card>
        </Col>
        
        <Col xs={24} lg={12}>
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
                <div style={{
                  width: 80,
                  height: 80,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #eb2f96, #f759ab)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontSize: 32,
                  fontWeight: 700
                }}>
                  {totalSpeakingActivity}
                </div>
              </Col>
              <Col>
                <div style={{
                  fontSize: 16,
                  color: '#666',
                  marginBottom: 4
                }}>
                  口语练习量
                </div>
                <div style={{
                  fontSize: 14,
                  color: '#999'
                }}>
                  今日已练习 {totalSpeakingActivity} 次
                </div>
              </Col>
            </Row>
          </Card>
        </Col>

      </Row>
    </div>
  );
};
