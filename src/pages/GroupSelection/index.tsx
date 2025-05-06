import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { List, Card, Button, Modal, Tag, Skeleton } from 'antd';
import { RocketOutlined, HistoryOutlined } from '@ant-design/icons';
import supabase from '@/supabaseClient';
import './GroupSelection.less'; // 新建样式文件

interface ReadingGroup {
  id: string;
  group_name: string;
  description: string;
  difficulty?: string;
  member_count: number;
}

const GroupSelection: React.FC = () => {
  const [groupList, setGroupList] = useState<ReadingGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchGroups = async () => {
      const { data, error } = await supabase
        .from('reading_groups')
        .select('*');
      if (!error) {
        setGroupList(data as ReadingGroup[]);
      } else {
        console.error('Error fetching groups:', error);
      }
      setLoading(false);
    };
    fetchGroups();
  }, []);

  const handleGroupSelect = (groupId: string) => {
    Modal.confirm({
      title: '确认选择',
      content: '确定要进入这个题目组吗？',
      okText: '确认',
      cancelText: '取消',
      onOk: () => navigate(`/reading/${groupId}`),
      centered: true,
      maskClosable: true,
    });
  };

  return (
    <div className="group-selection-container">
      <h2 className="page-title">选择题目组 <RocketOutlined /></h2>

      {loading ? (
        <Skeleton active paragraph={{ rows: 10 }} style={{ width: '100%', maxWidth: 800 }} />
      ) : (
        <List
          grid={{
            gutter: 24,
            xs: 1,
            sm: 2,
            md: 3,
            lg: 4,
            xl: 4,
            xxl: 4
          }}
          dataSource={groupList}
          renderItem={(group: ReadingGroup) => (
            <List.Item>
              <Card
                hoverable
                className="group-card"
                cover={
                  <div className="card-header">
                    <span className="group-name">{group.group_name}</span>
                    {group.difficulty && (
                      <Tag color={getDifficultyColor(group.difficulty)}>
                        {group.difficulty}
                      </Tag>
                    )}
                  </div>
                }
              >
                <div className="card-content">
                  <p className="description">{group.description}</p>
                  <div className="meta-info">
                    <span className="member-count">
                      <HistoryOutlined /> 做过 {group.member_count || 0} 次
                    </span>
                  </div>
                </div>
                <Button
                  type="primary"
                  shape="round"
                  className="select-button"
                  onClick={() => handleGroupSelect(group.id)}
                  block
                >
                  立即开始
                </Button>
              </Card>
            </List.Item>
          )}
        />
      )}
    </div>
  );
};

// 辅助函数：根据难度返回颜色
const getDifficultyColor = (difficulty: string) => {
  switch (difficulty.toLowerCase()) {
    case 'easy': return '#52c41a';
    case 'medium': return '#faad14';
    case 'hard': return '#f5222d';
    default: return '#2db7f5';
  }
};

export default GroupSelection;
