import React, { useState, useEffect } from 'react';
import { PageContainer } from '@ant-design/pro-components';
import { Card, Table, Tag, Progress, Typography, Space, Button } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import supabase from '@/supabaseClient';
import dayjs from 'dayjs';
import { EyeOutlined } from '@ant-design/icons';
import { history } from 'umi';

const { Title } = Typography;

interface Assignment {
  id: number;
  title: string;
  description: string;
  due_date: string;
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

        setAssignments(assignmentsData || []);
        setLearningRecords(recordsData || []);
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
    let totalTasks = tasks.length;

    tasks.forEach(task => {
      const records = learningRecords.filter(record => {
        const recordDate = dayjs(record.finish_date);
        const dueDate = dayjs(assignment.due_date);
        return recordDate.isBefore(dueDate) || recordDate.isSame(dueDate);
      });

      switch (task.type) {
        case 'vocabulary':
          const wordCount = parseInt(task.content.wordCount?.toString() || '0');
          const completedWords = records
            .filter(r => r.module_type === 'vocabulary')
            .reduce((sum, r) => sum + parseInt(r.activity), 0);
          totalProgress += (completedWords / wordCount) * 100;
          break;

        case 'reading':
          const readingQuestions = task.content.readingQuestions || [];
          const completedReadings = records
            .filter(r => r.module_type === 'reading')
            .map(r => r.activity);
          const uniqueCompletedReadings = new Set(completedReadings);
          totalProgress += (uniqueCompletedReadings.size / readingQuestions.length) * 100;
          break;

        case 'writing':
          const writingQuestions = task.content.writingQuestions || [];
          const completedWritings = records
            .filter(r => r.module_type === 'writing')
            .map(r => r.activity);
          const uniqueCompletedWritings = new Set(completedWritings);
          totalProgress += (uniqueCompletedWritings.size / writingQuestions.length) * 100;
          break;

        case 'speaking':
          const practiceCount = task.content.practiceCount || 0;
          const completedPractices = records
            .filter(r => r.module_type === 'speaking')
            .length;
          totalProgress += (completedPractices / practiceCount) * 100;
          break;
      }
    });

    return Math.min(Math.round(totalProgress / totalTasks), 100);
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