import React, { useState, useEffect } from 'react';
import { PageContainer } from '@ant-design/pro-components';
import { Card, Table, Tag, Progress, Typography, Space, Button } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import supabase from '@/supabaseClient';
import dayjs from 'dayjs';
import { EyeOutlined } from '@ant-design/icons';
import { history } from 'umi';

const { Title,Text } = Typography;

interface Assignment {
  id: number;
  title: string;
  description: string;
  due_date: string;
  created_at: string; // 添加任务创建时间字段
  module_type: string;
  content: {
    type: 'vocabulary' | 'reading' | 'writing' | 'speaking';
    content: {
      wordCount?: number;
      readingQuestions?: number[];
      writingQuestions?: number[];
      practiceCount?: number;
    };
  }[];
  teacher_comment?: string;
}

interface LearningRecord {
  id: number;
  module_type: string;
  activity: string;
  finish_date: string;
}

const AssignmentList: React.FC = () => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [learningRecords, setLearningRecords] = useState<LearningRecord[]>([]);
  const [comments, setComments] = useState<{[key: number]: string}>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // 获取当前用户ID
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // 获取所有任务
        const { data: assignmentsData, error: assignmentsError } = await supabase
          .from('assignments')
          .select('*')
          .order('due_date', { ascending: true });

        if (assignmentsError) throw assignmentsError;

        // 获取学习记录
        const { data: recordsData, error: recordsError } = await supabase
          .from('user_learning_records')
          .select('*')
          .eq('user_id', user.id);

        if (recordsError) throw recordsError;

        // 获取教师批注
        const { data: commentsData } = await supabase
          .from('assignment_comments')
          .select('assignment_id, comment')
          .eq('student_id', user.id);

        // 构建批注映射
        const commentsMap: {[key: number]: string} = {};
        commentsData?.forEach(comment => {
          commentsMap[comment.assignment_id] = comment.comment;
        });

        setAssignments(assignmentsData || []);
        setLearningRecords(recordsData || []);
        setComments(commentsMap);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const calculateProgress = (assignment: Assignment) => {
    const tasks = assignment.content;
    let totalProgress = 0;
    let validTasks = 0;
  
    tasks.forEach(task => {
      const records = learningRecords.filter(record => {
        const recordDate = dayjs(record.finish_date);
        const dueDate = dayjs(assignment.due_date);
        const createdDate = dayjs(assignment.created_at);
        // 只统计任务发布时间到截止时间之间的学习记录
        return (recordDate.isAfter(createdDate) || recordDate.isSame(createdDate)) && 
               (recordDate.isBefore(dueDate) || recordDate.isSame(dueDate));
      });
  
      let taskProgress = 0;
      let isValidTask = false;
  
      switch (task.type) {
        case 'vocabulary':
          const wordCount = parseInt(task.content.wordCount?.toString() || '0');
          if (wordCount > 0) {
            const completedWords = records
              .filter(r => r.module_type === 'vocabulary')
              .reduce((sum, r) => sum + parseInt(r.activity), 0);
            taskProgress = Math.min(Math.round((completedWords / wordCount) * 100), 100);
            isValidTask = true;
          }
          break;
  
        case 'reading':
          const readingQuestions = task.content.readingQuestions || [];
          if (readingQuestions.length > 0) {
            const completedReadings = records
              .filter(r => r.module_type === 'reading')
              .map(r => r.activity);
            const completedSpecifiedReadings = readingQuestions.filter(qId => 
              completedReadings.includes(qId.toString())
            );
            taskProgress = Math.min(Math.round((completedSpecifiedReadings.length / readingQuestions.length) * 100), 100);
            isValidTask = true;
          }
          break;
  
        case 'writing':
          const writingQuestions = task.content.writingQuestions || [];
          if (writingQuestions.length > 0) {
            const completedWritings = records
              .filter(r => r.module_type === 'writing')
              .map(r => r.activity);
            const completedSpecifiedWritings = writingQuestions.filter(qId => 
              completedWritings.includes(qId.toString())
            );
            taskProgress = Math.min(Math.round((completedSpecifiedWritings.length / writingQuestions.length) * 100), 100);
            isValidTask = true;
          }
          break;
  
        case 'speaking':
          const practiceCount = task.content.practiceCount || 0;
          if (practiceCount > 0) {
            const completedPractices = records
              .filter(r => r.module_type === 'speaking')
              .length;
            taskProgress = Math.min(Math.round((completedPractices / practiceCount) * 100), 100);
            isValidTask = true;
          }
          break;
      }
  
      if (isValidTask) {
        totalProgress += taskProgress;
        validTasks++;
      }
    });
  
    if (validTasks === 0) return 0;
    return Math.min(Math.round(totalProgress / validTasks), 100);
  };

  const getStatus = (assignment: Assignment) => {
    const now = dayjs();
    const dueDate = dayjs(assignment.due_date);
    const progress = calculateProgress(assignment);

    if (progress === 100) return { status: 'success', text: '已完成' };
    if (now.isAfter(dueDate)) return { status: 'error', text: '已逾期' };
    if (now.isBefore(dueDate)) return { status: 'processing', text: '进行中' };
    return { status: 'default', text: '未知' };
  };

  const columns: ColumnsType<Assignment> = [
    {
      title: '任务标题',
      dataIndex: 'title',
      key: 'title',
    },
    {
      title: '任务描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '截止时间',
      dataIndex: 'due_date',
      key: 'due_date',
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '完成进度',
      key: 'progress',
      render: (_, record) => {
        const progress = calculateProgress(record);
        return (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Progress percent={progress} size="small" />
            <span>{progress}%</span>
          </Space>
        );
      },
    },
    {
      title: '状态',
      key: 'status',
      render: (_, record) => {
        const { status, text } = getStatus(record);
        return <Tag color={status}>{text}</Tag>;
      },
    },
    {
      title: '教师批注',
      key: 'comment',
      width: 200,
      render: (_, record) => {
        const comment = comments[record.id];
        if (!comment) {
          return <Text type="secondary">暂无批注</Text>;
        }
        return (
          <div style={{ maxWidth: '180px' }}>
            <Text ellipsis={{ tooltip: comment }} style={{ fontSize: '12px' }}>
              {comment}
            </Text>
            <Tag color="green" size="small" style={{ marginLeft: 4 }}>有批注</Tag>
          </div>
        );
      },
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => history.push(`/student/assignments/${record.id}`)}
        >
          查看详情
        </Button>
      ),
    },
  ];

  return (
    <PageContainer>
      <Card>
        <Title level={4}>我的任务</Title>
        <Table
          columns={columns}
          dataSource={assignments}
          rowKey="id"
          loading={loading}
          pagination={{
            defaultPageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
          }}
        />
      </Card>
    </PageContainer>
  );
};

export default AssignmentList;