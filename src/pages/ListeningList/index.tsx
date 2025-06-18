import { useState, useEffect } from 'react';
import { Button, Tag, Typography, Spin, message } from 'antd';
import { SoundOutlined, PlayCircleOutlined, ClockCircleOutlined, TrophyOutlined } from '@ant-design/icons';
import { history } from 'umi';
import supabase from '../supabaseClient';

const { Title, Text, Paragraph } = Typography;

interface ListeningTest {
  id: number;
  test_number: number;
  title: string;
  description: string;
  difficulty: number;
  total_parts: number;
  created_at: string;
}

interface UserAttempt {
  test_id: number;
  best_score: number;
  attempt_count: number;
  last_attempt: string;
}



const getDifficultyColor = (difficulty: number) => {
  const colors = ['green', 'blue', 'orange', 'red', 'purple'];
  return colors[difficulty - 1] || 'default';
};

const getDifficultyText = (difficulty: number) => {
  const texts = ['入门', '初级', '中级', '高级', '专家'];
  return texts[difficulty - 1] || '未知';
};

export default () => {
  const [tests, setTests] = useState<ListeningTest[]>([]);
  const [userAttempts, setUserAttempts] = useState<Record<number, UserAttempt>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchListeningTests();
    fetchUserAttempts();
  }, []);

  const fetchListeningTests = async () => {
    try {
      const { data, error } = await supabase
        .from('listening_tests')
        .select('*')
        .order('test_number', { ascending: true });

      if (error) throw error;
      setTests(data || []);
    } catch (error: any) {
      message.error('获取听力测试失败: ' + error.message);
    }
  };

  const fetchUserAttempts = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('user_listening_attempts')
        .select('test_id, score, completed_at')
        .eq('user_id', user.id);

      if (error) throw error;

      // 处理用户尝试记录，计算最佳成绩和尝试次数
      const attemptsMap: Record<number, UserAttempt> = {};
      data?.forEach(attempt => {
        const testId = attempt.test_id;
        if (!attemptsMap[testId]) {
          attemptsMap[testId] = {
            test_id: testId,
            best_score: attempt.score,
            attempt_count: 1,
            last_attempt: attempt.completed_at
          };
        } else {
          attemptsMap[testId].best_score = Math.max(attemptsMap[testId].best_score, attempt.score);
          attemptsMap[testId].attempt_count += 1;
          if (new Date(attempt.completed_at) > new Date(attemptsMap[testId].last_attempt)) {
            attemptsMap[testId].last_attempt = attempt.completed_at;
          }
        }
      });

      setUserAttempts(attemptsMap);
    } catch (error: any) {
      console.error('获取用户记录失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStartTest = (testId: number) => {
    history.push(`/listening/test/${testId}`);
  };

  if (loading) {
    return (
      <div style={{ padding: '20px', backgroundColor: '#f5f5f5', minHeight: '100vh' }}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
          <Spin size="large" tip="加载听力测试中..." />
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '20px', backgroundColor: '#f5f5f5', minHeight: '100vh' }}>
      {/* 简化的标题区域 */}
      <div style={{ 
        backgroundColor: 'white', 
        padding: '20px', 
        marginBottom: '20px', 
        border: '1px solid #d9d9d9' 
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
          <SoundOutlined style={{ fontSize: '20px', color: '#1890ff' }} />
          <span style={{ fontSize: '24px', fontWeight: 'bold', color: '#333' }}>听力练习</span>
        </div>
        <div style={{ color: '#666', fontSize: '14px', marginBottom: '5px' }}>IELTS 听力模拟测试</div>
        <div style={{ color: '#666', fontSize: '14px' }}>
          选择一套听力测试开始练习。每套测试包含4个部分，模拟真实的雅思听力考试环境。
        </div>
      </div>

      {/* 简化的测试列表 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
        {tests.map((test) => {
          const userAttempt = userAttempts[test.id];
          return (
            <div key={test.id} style={{
              backgroundColor: 'white',
              border: '1px solid #d9d9d9',
              padding: '20px'
            }}>
              {/* 测试标题和编号 */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#333' }}>
                  Test {test.test_number}
                </div>
                <Tag color={getDifficultyColor(test.difficulty)}>
                  {getDifficultyText(test.difficulty)}
                </Tag>
              </div>

              {/* 测试描述 */}
              <div style={{ color: '#666', marginBottom: '15px', fontSize: '14px' }}>
                {test.description}
              </div>

              {/* 测试信息 */}
              <div style={{ display: 'flex', gap: '20px', marginBottom: '15px', fontSize: '12px', color: '#999' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <SoundOutlined />
                  <span>{test.total_parts} 个部分</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <ClockCircleOutlined />
                  <span>约 30 分钟</span>
                </div>
              </div>

              {/* 用户成绩信息 */}
              {userAttempt && (
                <div style={{
                  backgroundColor: '#f0f8ff',
                  border: '1px solid #d9d9d9',
                  padding: '10px',
                  marginBottom: '15px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <TrophyOutlined style={{ color: '#faad14' }} />
                      <span style={{ fontWeight: 'bold', fontSize: '12px' }}>最佳成绩</span>
                    </div>
                    <span style={{ fontWeight: 'bold', color: '#1890ff', fontSize: '12px' }}>
                      {userAttempt.best_score} 分
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#666' }}>
                    <span>练习次数: {userAttempt.attempt_count}</span>
                    <span>
                      最后练习: {new Date(userAttempt.last_attempt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              )}

              {/* 开始按钮 */}
              <Button
                type="primary"
                icon={<PlayCircleOutlined />}
                style={{ width: '100%', height: '40px' }}
                onClick={() => handleStartTest(test.id)}
              >
                {userAttempt ? '重新练习' : '开始练习'}
              </Button>
            </div>
          );
        })}
      </div>

      {/* 空状态 */}
      {tests.length === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 20px', backgroundColor: 'white', border: '1px solid #d9d9d9' }}>
          <SoundOutlined style={{ fontSize: '48px', color: '#ccc', marginBottom: '20px' }} />
          <div style={{ fontSize: '18px', color: '#999', marginBottom: '10px' }}>
            暂无听力测试
          </div>
          <div style={{ fontSize: '14px', color: '#999' }}>
            请联系管理员添加听力测试内容
          </div>
        </div>
      )}
    </div>
  );
};