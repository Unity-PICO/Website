import supabase from '@/supabaseClient';
import { ClockCircleOutlined, ReadOutlined } from '@ant-design/icons';
import { Button, Card, Flex, List, Spin, Tag, Typography, message, theme } from 'antd';
import dayjs from 'dayjs';
import React, { useEffect, useState } from 'react';
import { Link, useModel } from 'umi';
import './index.less';

const { useToken } = theme;
const { Title, Text } = Typography;

interface GroupedResponse {
  created_at: string;
  article_groups: number;
  count: number;
}

interface ReadingGroup {
  id: number;
  group_name: string;
  description: string;
}

const Index: React.FC = () => {
  const { initialState } = useModel('@@initialState');
  const [loading, setLoading] = useState(true);
  const [groups, setGroups] = useState<ReadingGroup[]>([]);
  const [responses, setResponses] = useState<GroupedResponse[]>([]);
  const { token } = useToken();

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const userId = initialState?.currentUser?.id;
        if (!userId) return;

        const { data: responsesData, error } = await supabase
          .from('user_responses_reading')
          .select('created_at, article_groups')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (error) throw error;
        if (!responsesData?.length) return;

        // 按时间窗口分组
        const grouped = responsesData.reduce((acc, curr) => {
          // 找到最近的时间窗口
          const timeWindow = Object.keys(acc).find((key) => {
            const timeDiff = Math.abs(dayjs(curr.created_at).diff(dayjs(key), 'second'));
            return timeDiff <= 10; // 10秒时间窗口
          });

          if (timeWindow) {
            // 如果找到时间窗口，添加到该窗口
            acc[timeWindow].count += 1;
          } else {
            // 如果没有找到时间窗口，创建新的
            acc[curr.created_at] = {
              created_at: curr.created_at,
              article_groups: curr.article_groups,
              count: 1,
            };
          }
          return acc;
        }, {} as Record<string, GroupedResponse>);

        const groupValues = Object.values(grouped);
        const groupIds = Array.from(
          new Set(
            groupValues
              .map((g) => g.article_groups)
              .filter((id) => id !== null && Number.isInteger(id))
              .map(Number),
          ),
        );

        // 处理空ID数组情况
        const { data: groupsData } =
          groupIds.length > 0
            ? await supabase
                .from('reading_groups')
                .select('id, group_name, description')
                .in('id', groupIds)
            : { data: [] };

        setGroups(groupsData || []);
        setResponses(groupValues);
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
    <div
      className="reading-history-container"
      style={{
        minHeight: '100vh',
        padding: 24,
        background: '#f0f2f5',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Card
        style={{
          width: '100%',
          maxWidth: 800,
          borderRadius: 16,
          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
        }}
        title={
          <Flex align="center" gap={8}>
            <ReadOutlined style={{ fontSize: 20, color: token.colorPrimary }} />
            <Title level={4} style={{ margin: 0 }}>
              做题历史记录
            </Title>
          </Flex>
        }
        bordered={false}
        headStyle={{
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          padding: `${token.paddingSM}px ${token.paddingLG}px`,
        }}
      >
        <Spin spinning={loading} tip="加载历史记录中...">
          <List
            itemLayout="vertical"
            dataSource={responses}
            rowKey={(item) => `${item.created_at}_${item.article_groups}`}
            renderItem={(item) => {
              const group = groups.find((g) => g.id === item.article_groups);
              return (
                <List.Item
                  style={{
                    padding: '20px 0',
                    borderBottom: '1px solid #e8e8e8',
                  }}
                >
                  <Flex
                    justify="space-between"
                    align="center"
                    style={{
                      width: '100%',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                    >
                      <Flex
                        align="center"
                        gap={8}
                        style={{
                          marginBottom: 8,
                        }}
                      >
                        <Tag
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            backgroundColor: '#f0f9ff',
                            color: '#1890ff',
                            padding: '4px 8px',
                            borderRadius: 4,
                          }}
                        >
                          <ClockCircleOutlined />
                          {dayjs(item.created_at).format('YYYY-MM-DD HH:mm')}
                        </Tag>
                        <Text
                          style={{
                            fontSize: 16,
                            fontWeight: 600,
                          }}
                        >
                          {group?.group_name || '未知组'}
                        </Text>
                      </Flex>
                      <Flex
                        gap={16}
                        style={{
                          fontSize: 14,
                        }}
                      >
                        <Text>
                          完成题目:{' '}
                          <span
                            style={{
                              fontWeight: 600,
                            }}
                          >
                            {item.count}道
                          </span>
                        </Text>
                        {/* <Text>
                          难度: <Tag color="gold" style={{
                            fontWeight: 600
                          }}>中等</Tag>
                        </Text> */}
                      </Flex>
                    </div>
                    <Link to={`/student/reading/detail/${group?.id}?time=${item.created_at}`}>
                      <Button
                        style={{
                          backgroundColor: '#1890ff',
                          color: 'white',
                          border: 'none',
                          padding: '8px 16px',
                          borderRadius: 4,
                          transition: 'background-color 0.3s',
                        }}
                      >
                        查看详情
                      </Button>
                    </Link>
                  </Flex>
                </List.Item>
              );
            }}
            split={false}
            locale={{ emptyText: '暂无历史记录' }}
          />
        </Spin>
      </Card>
    </div>
  );
};

export default Index;
