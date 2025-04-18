// src/pages/ReadingHistory/index.tsx
import React, { useState, useEffect } from 'react';
import { Card, List, Button, Spin, message, Descriptions } from 'antd';
import { Link, useModel } from 'umi';
import supabase from '@/supabaseClient';
import dayjs from 'dayjs';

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

const ReadingHistory: React.FC = () => {
  const { initialState } = useModel('@@initialState');
  const [loading, setLoading] = useState(true);
  const [groups, setGroups] = useState<ReadingGroup[]>([]);
  const [responses, setResponses] = useState<GroupedResponse[]>([]);

  // 获取用户历史记录
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const userId = initialState?.currentUser?.id;
        if (!userId) return;

        // 获取用户所有阅读记录
        const { data: responsesData } = await supabase
          .from('user_responses_reading')
          .select('created_at, article_groups')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (!responsesData) return;

        // 按时间分组
        const grouped = responsesData.reduce((acc, curr) => {
          const key = curr.created_at;
          if (!acc[key]) {
            acc[key] = {
              created_at: key,
              article_groups: curr.article_groups,
              count: 0
            };
          }
          acc[key].count++;
          return acc;
        }, {} as Record<string, GroupedResponse>);

        const groupValues = Object.values(grouped);
        const groupIds = [
  ...new Set(
    groupValues
      .map(g => g.article_groups)
      // 过滤无效值并转换类型
      .filter(id => id !== null && !isNaN(Number(id)))
      .map(id => Number(id))
  )
];

        // 获取文章组信息
        const { data: groupsData } = await supabase
          .from('reading_groups')
          .select('id, group_name, description')
          .in('id', groupIds);

        if (groupsData) {
          setGroups(groupsData);
          setResponses(groupValues);
        }
      } catch (error) {
        message.error('数据加载失败');
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [initialState]);

  return (
    <Spin spinning={loading}>
      <Card title="历史做题记录" bordered={false}>
        <List
          itemLayout="horizontal"
          dataSource={responses}
          renderItem={(item) => {
            const group = groups.find(g => g.id === item.article_groups);
            return (
              <List.Item>
                <Descriptions column={3} className="w-full">
                  <Descriptions.Item label="测试时间">
                    {dayjs(item.created_at).format('YYYY-MM-DD HH:mm')}
                  </Descriptions.Item>
                  <Descriptions.Item label="文章组">
                    {group?.group_name || '未知组'}
                  </Descriptions.Item>
                  <Descriptions.Item label="题目数量">
                    {item.count}
                  </Descriptions.Item>
                </Descriptions>
                <Link to={`/reading/detail/${group?.id}?time=${item.created_at}`}>
                  <Button type="primary">查看详情</Button>
                </Link>
              </List.Item>
            );
          }}
        />
      </Card>
    </Spin>
  );
};

export default ReadingHistory;
