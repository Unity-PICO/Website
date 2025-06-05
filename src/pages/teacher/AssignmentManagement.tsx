import React, { useState, useEffect } from 'react';
import {
  PageContainer,
  ProTable,
  ProColumns,
} from '@ant-design/pro-components';
import { Card, message, Button, Popconfirm, Tag, Space, Typography, Modal } from 'antd';
import { DeleteOutlined, EyeOutlined } from '@ant-design/icons';
import supabase from '@/supabaseClient';
import { history } from '@umijs/max';
import dayjs from 'dayjs';

const { Text, Paragraph } = Typography;

interface Assignment {
  id: number;
  title: string;
  description: string;
  due_date: string;
  created_at: string;
  module_type: string;
  content: any[];
}

const AssignmentManagement: React.FC = () => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);

  // 检查用户权限
  useEffect(() => {
    const checkUserPermission = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          message.warning('请先登录');
          return;
        }

        // 检查用户角色
        const { data, error } = await supabase
          .from('users')
          .select('role')
          .eq('id', user.id)
          .single();

        if (error || !data || (data.role !== 'admin' && data.role !== 'teacher')) {
          message.warning('无权限访问此页面');
          history.push('/');
          return;
        }
      } catch (err) {
        console.error('权限验证失败:', err);
        message.error('权限验证失败');
      }
    };

    checkUserPermission();
  }, []);

  // 获取所有任务
  const fetchAssignments = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAssignments(data || []);
    } catch (error) {
      console.error('获取任务列表失败:', error);
      message.error('获取任务列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignments();
  }, []);

  // 删除任务
  const handleDelete = async (id: number) => {
    try {
      const { error } = await supabase
        .from('assignments')
        .delete()
        .eq('id', id);

      if (error) throw error;
      
      message.success('任务删除成功');
      fetchAssignments(); // 重新获取任务列表
    } catch (error) {
      console.error('删除任务失败:', error);
      message.error('删除任务失败');
    }
  };

  // 查看任务详情
  const handleViewDetail = (assignment: Assignment) => {
    setSelectedAssignment(assignment);
    setDetailModalVisible(true);
  };

  // 获取任务类型文本
  const getTaskTypeText = (type: string) => {
    const typeMap: { [key: string]: string } = {
      vocabulary: '词汇练习',
      reading: '阅读理解',
      writing: '写作练习',
      speaking: '口语练习',
    };
    return typeMap[type] || type;
  };

  // 获取任务状态
  const getTaskStatus = (dueDate: string) => {
    const now = dayjs();
    const due = dayjs(dueDate);
    
    if (due.isBefore(now)) {
      return { color: 'red', text: '已过期' };
    } else if (due.diff(now, 'day') <= 3) {
      return { color: 'orange', text: '即将到期' };
    } else {
      return { color: 'green', text: '进行中' };
    }
  };

  const columns: ProColumns<Assignment>[] = [
    {
      title: '任务标题',
      dataIndex: 'title',
      key: 'title',
      width: 200,
      ellipsis: true,
    },
    {
      title: '任务描述',
      dataIndex: 'description',
      key: 'description',
      width: 300,
      ellipsis: true,
    },
    {
      title: '任务类型',
      dataIndex: 'content',
      key: 'content',
      width: 150,
      render: (content: any[]) => {
        if (!content || content.length === 0) return '-';
        return (
          <Space direction="vertical" size={2}>
            {content.map((task, index) => (
              <Tag key={index} color="blue">
                {getTaskTypeText(task.type)}
              </Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 150,
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '截止时间',
      dataIndex: 'due_date',
      key: 'due_date',
      width: 150,
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '状态',
      dataIndex: 'due_date',
      key: 'status',
      width: 100,
      render: (dueDate: string) => {
        const { color, text } = getTaskStatus(dueDate);
        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            查看
          </Button>
          <Popconfirm
            title="确定要删除这个任务吗？"
            description="删除后无法恢复，请谨慎操作。"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button
              type="link"
              danger
              icon={<DeleteOutlined />}
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
      <Card>
        <ProTable<Assignment>
          columns={columns}
          dataSource={assignments}
          loading={loading}
          rowKey="id"
          search={false}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
          headerTitle="任务管理"
          toolBarRender={() => [
            <Button
              key="refresh"
              onClick={fetchAssignments}
            >
              刷新
            </Button>,
          ]}
        />
      </Card>

      {/* 任务详情模态框 */}
      <Modal
        title="任务详情"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>,
        ]}
        width={800}
      >
        {selectedAssignment && (
          <div>
            <div style={{ marginBottom: 16 }}>
              <Text strong>任务标题：</Text>
              <Text>{selectedAssignment.title}</Text>
            </div>
            
            <div style={{ marginBottom: 16 }}>
              <Text strong>任务描述：</Text>
              <Paragraph>{selectedAssignment.description}</Paragraph>
            </div>
            
            <div style={{ marginBottom: 16 }}>
              <Text strong>创建时间：</Text>
              <Text>{dayjs(selectedAssignment.created_at).format('YYYY-MM-DD HH:mm:ss')}</Text>
            </div>
            
            <div style={{ marginBottom: 16 }}>
              <Text strong>截止时间：</Text>
              <Text>{dayjs(selectedAssignment.due_date).format('YYYY-MM-DD HH:mm:ss')}</Text>
            </div>
            
            <div style={{ marginBottom: 16 }}>
              <Text strong>任务状态：</Text>
              {(() => {
                const { color, text } = getTaskStatus(selectedAssignment.due_date);
                return <Tag color={color}>{text}</Tag>;
              })()}
            </div>
            
            <div>
              <Text strong>任务内容：</Text>
              <div style={{ marginTop: 8 }}>
                {selectedAssignment.content?.map((task, index) => (
                  <Card key={index} size="small" style={{ marginBottom: 8 }}>
                    <div style={{ marginBottom: 8 }}>
                      <Tag color="blue">{getTaskTypeText(task.type)}</Tag>
                    </div>
                    
                    {task.type === 'vocabulary' && (
                      <Text>目标词汇量：{task.content.wordCount} 个</Text>
                    )}
                    
                    {task.type === 'reading' && (
                      <Text>需要完成的阅读题目：{task.content.readingQuestions?.length || 0} 篇</Text>
                    )}
                    
                    {task.type === 'writing' && (
                      <Text>需要完成的写作题目：{task.content.writingQuestions?.length || 0} 篇</Text>
                    )}
                    
                    {task.type === 'speaking' && (
                      <Text>需要完成的练习次数：{task.content.practiceCount || 0} 次</Text>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  );
};

export default AssignmentManagement;