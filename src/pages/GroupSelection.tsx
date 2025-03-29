import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { List, Card, Button, Modal } from 'antd';
import supabase from '@/supabaseClient';

interface ReadingGroup {
  id: string;
  group_name: string;
  description: string;
}

const GroupSelection: React.FC = () => {
  const [groupList, setGroupList] = useState<ReadingGroup[]>([]);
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
    });
  };

  return (
    <div style={{ overflowX: 'auto', padding: '16px 0' }}>
      <List
        grid={{ gutter: 16, column: groupList.length > 3 ? 4 : undefined }}
        dataSource={groupList}
        renderItem={(group: ReadingGroup) => (
          <List.Item style={{ minWidth: 300 }}>
            <Card
              title={group.group_name}
              style={{ width: 300 }}
            >
              <p style={{ minHeight: 60 }}>{group.description}</p>
              <Button
                type="primary"
                block
                onClick={() => handleGroupSelect(group.id)}
              >
                选择该题目组
              </Button>
            </Card>
          </List.Item>
        )}
      />
    </div>
  );
};

export default GroupSelection;
