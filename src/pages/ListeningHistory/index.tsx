import React, { useEffect, useState } from 'react';
import { Button, List, Spin, Tag, Typography, message } from 'antd';
import { ClockCircleOutlined, SoundOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { Link, useModel } from 'umi';
import supabase from '@/supabaseClient';

const { Title, Text } = Typography;

interface GroupedAttempt {
  created_at: string;
  test_id: number;
  count: number;
  total_score: number;
  max_score: number;
}

interface ListeningTest {
  id: number;
  title: string;
  description: string;
  difficulty: number;
}

const Index: React.FC = () => {
  const { initialState } = useModel('@@initialState');
  const [loading, setLoading] = useState(true);
  const [tests, setTests] = useState<ListeningTest[]>([]);
  const [attempts, setAttempts] = useState<GroupedAttempt[]>([]);

  const getDifficultyColor = (level: number) => {
    switch (level) {
      case 1: return 'green';
      case 2: return 'orange';
      case 3: return 'red';
      default: return 'default';
    }
  };

  const getDifficultyText = (level: number) => {
    switch (level) {
      case 1: return '简单';
      case 2: return '中等';
      case 3: return '困难';
      default: return '未知';
    }
  };

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const userId = initialState?.currentUser?.id;
        if (!userId) return;

        // 获取用户听力练习记录
        const { data: attemptsData, error } = await supabase
          .from('user_listening_attempts')
          .select('created_at, test_id, score, total_questions')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (error) throw error;
        if (!attemptsData?.length) return;

        // 按时间窗口分组（同一次练习的多个部分）
        const grouped = attemptsData.reduce((acc, curr) => {
          // 找到最近的时间窗口（5分钟内认为是同一次练习）
          const timeWindow = Object.keys(acc).find((key) => {
            const timeDiff = Math.abs(dayjs(curr.created_at).diff(dayjs(key), 'minute'));
            return timeDiff <= 5 && acc[key].test_id === curr.test_id;
          });

          if (timeWindow) {
            // 如果找到时间窗口，累加分数和次数
            acc[timeWindow].count += 1;
            acc[timeWindow].total_score += curr.score;
            acc[timeWindow].max_score += curr.total_questions;
          } else {
            // 如果没有找到时间窗口，创建新的
            acc[curr.created_at] = {
              created_at: curr.created_at,
              test_id: curr.test_id,
              count: 1,
              total_score: curr.score,
              max_score: curr.total_questions,
            };
          }
          return acc;
        }, {} as Record<string, GroupedAttempt>);

        const groupValues = Object.values(grouped);
        const testIds = Array.from(
          new Set(
            groupValues
              .map((g) => g.test_id)
              .filter((id) => id !== null && Number.isInteger(id))
              .map(Number),
          ),
        );

        // 获取听力测试信息
        const { data: testsData } =
          testIds.length > 0
            ? await supabase
                .from('listening_tests')
                .select('id, title, description, difficulty')
                .in('id', testIds)
            : { data: [] };

        setTests(testsData || []);
        setAttempts(groupValues);
      } catch (error) {
        message.error('数据加载失败');
        console.error('Error fetching history:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [initialState?.currentUser?.id]);

  return (
    <div style={{ minHeight: '100vh', padding: '20px', backgroundColor: '#f5f5f5' }}>
      {/* 简化的顶部标题栏 */}
      <div style={{ 
        backgroundColor: 'white', 
        padding: '20px', 
        marginBottom: '20px', 
        border: '1px solid #d9d9d9', 
        borderRadius: '4px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <SoundOutlined style={{ fontSize: '20px', color: '#1890ff' }} />
          <Title level={4} style={{ margin: 0 }}>听力练习历史记录</Title>
        </div>
      </div>

      {/* 简化的内容区域 */}
      <div style={{ backgroundColor: 'white', border: '1px solid #d9d9d9', borderRadius: '4px' }}>
        <Spin spinning={loading} tip="加载历史记录中...">
          <List
            dataSource={attempts}
            rowKey={(item) => `${item.created_at}_${item.test_id}`}
            renderItem={(item) => {
              const test = tests.find((t) => t.id === item.test_id);
              const scorePercentage = item.max_score > 0 ? Math.round((item.total_score / item.max_score) * 100) : 0;
              
              return (
                <List.Item style={{ padding: '20px', borderBottom: '1px solid #e8e8e8' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <Tag style={{ backgroundColor: '#f0f9ff', color: '#1890ff', border: '1px solid #d9d9d9' }}>
                          <ClockCircleOutlined style={{ marginRight: '4px' }} />
                          {dayjs(item.created_at).format('YYYY-MM-DD HH:mm')}
                        </Tag>
                        <Text style={{ fontSize: '16px', fontWeight: '600' }}>
                          {test?.title || '未知测试'}
                        </Text>
                        {test && (
                          <Tag color={getDifficultyColor(test.difficulty)}>
                            {getDifficultyText(test.difficulty)}
                          </Tag>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '16px', fontSize: '14px' }}>
                        <Text>
                          得分: <span style={{ 
                            fontWeight: '600',
                            color: scorePercentage >= 80 ? '#52c41a' : scorePercentage >= 60 ? '#faad14' : '#ff4d4f'
                          }}>
                            {item.total_score}/{item.max_score} ({scorePercentage}%)
                          </span>
                        </Text>
                        <Text>
                          完成部分: <span style={{ fontWeight: '600' }}>{item.count}个</span>
                        </Text>
                      </div>
                    </div>
                    <Link to={`/listening/detail/${test?.id}?time=${item.created_at}`}>
                      <Button type="primary">
                        查看详情
                      </Button>
                    </Link>
                  </div>
                </List.Item>
              );
            }}
            locale={{ emptyText: '暂无历史记录' }}
          />
        </Spin>
      </div>
    </div>
  );
};

export default Index;