import supabase from '@/supabaseClient';
import { RocketOutlined, PlayCircleOutlined } from '@ant-design/icons'; // 添加 PlayCircleOutlined
import { Button, Card, List, Modal, Skeleton, Tag, Input } from 'antd'; // 引入 Input
import React, { useEffect, useState, useMemo } from 'react'; // 引入 useMemo
import { useNavigate } from 'react-router-dom';
import './GroupSelection.less'; // 新建样式文件

interface ReadingGroup {
  id: string;
  group_name: string;
  description: string;
  difficulty?: string;
  member_count: number;
}

// 辅助函数：根据难度返回颜色
const getDifficultyColor = (difficulty: string) => {
  switch (difficulty.toLowerCase()) {
    case 'easy':
      return '#52c41a';
    case 'medium':
      return '#faad14';
    case 'hard':
      return '#f5222d';
    default:
      return '#2db7f5';
  }
};

const GroupSelection: React.FC = () => {
  const [groupList, setGroupList] = useState<ReadingGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(''); // 新增搜索词状态
  const navigate = useNavigate();

  useEffect(() => {
    const fetchGroups = async () => {
      const { data, error } = await supabase.from('reading_groups').select('*');
      if (!error) {
        setGroupList(data as ReadingGroup[]);
      } else {
        console.error('Error fetching groups:', error);
      }
      setLoading(false);
    };
    fetchGroups();
  }, []);

  // 使用 useMemo 优化过滤性能
  const filteredGroupList = useMemo(() => {
    if (!searchTerm) {
      return groupList;
    }
    return groupList.filter((group) =>
      group.group_name.toLowerCase().includes(searchTerm.toLowerCase()),
    );
  }, [groupList, searchTerm]);

  const handleGroupSelect = (groupId: string) => {
    Modal.confirm({
      title: '确认选择',
      content: '确定要进入这个题目组吗？',
      okText: '确认',
      cancelText: '取消',
      onOk: () => navigate(`/reading/reading/${groupId}`),
      centered: true,
      maskClosable: true,
    });
  };

  return (
    <div className="group-selection-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2 className="page-title" style={{ marginBottom: 0 }}>
          选择题目组 <RocketOutlined />
        </h2>
        <Input.Search
          placeholder="搜索题目组名称"
          allowClear
          onSearch={(value) => setSearchTerm(value)}
          onChange={(e) => setSearchTerm(e.target.value)} // 实时搜索
          style={{ width: 300 }}
        />
      </div>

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
            xxl: 4,
          }}
          dataSource={filteredGroupList} // 使用过滤后的列表
          renderItem={(group: ReadingGroup) => (
            <List.Item>
              <Card
                hoverable
                className="group-card elevated-card" // 添加 elevated-card 类名用于自定义阴影等
                cover={
                  <div className="card-header">
                    <span className="group-name">{group.group_name}</span>
                    {group.difficulty && (
                      <Tag color={getDifficultyColor(group.difficulty)}>{group.difficulty}</Tag>
                    )}
                  </div>
                }
              >
                <div className="card-content">
                  <p className="description styled-description">{group.description}</p> {/* 添加 styled-description 类名 */}
                </div>
                <Button
                  type="primary"
                  shape="round"
                  icon={<PlayCircleOutlined />} // 添加图标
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

export default GroupSelection;
