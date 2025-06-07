import React, { useState, useEffect } from 'react';
import { PageContainer } from '@ant-design/pro-components';
import { Card, Descriptions, Progress, Tag, Typography, Space, List, Divider } from 'antd';
import { useParams, history } from 'umi';
import supabase from '@/supabaseClient';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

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

interface Question {
  id: number;
  title?: string;
  content?: string;
  group_name?: string;
}

const AssignmentDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [learningRecords, setLearningRecords] = useState<LearningRecord[]>([]);
  const [readingQuestions, setReadingQuestions] = useState<Question[]>([]);
  const [writingQuestions, setWritingQuestions] = useState<Question[]>([]);
  const [teacherComment, setTeacherComment] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // 获取当前用户ID
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // 获取任务详情
        const { data: assignmentData, error: assignmentError } = await supabase
          .from('assignments')
          .select('*')
          .eq('id', id)
          .single();

        if (assignmentError) throw assignmentError;

        // 获取学习记录
        const { data: recordsData, error: recordsError } = await supabase
          .from('user_learning_records')
          .select('*')
          .eq('user_id', user.id);

        if (recordsError) throw recordsError;

        // 获取阅读题目信息
        const { data: readingData, error: readingError } = await supabase
          .from('reading_groups')
          .select('id, group_name');

        if (readingError) throw readingError;

        // 获取写作题目信息
        const { data: writingData, error: writingError } = await supabase
          .from('writing_questions')
          .select('id, content');

        if (writingError) throw writingError;

        // 获取教师批注
        const { data: commentData } = await supabase
          .from('assignment_comments')
          .select('comment')
          .eq('assignment_id', id)
          .eq('student_id', user.id)
          .single();

        setAssignment(assignmentData);
        setLearningRecords(recordsData || []);
        setReadingQuestions(readingData?.map(q => ({ id: q.id, group_name: q.group_name })) || []);
        setWritingQuestions(writingData?.map(q => ({ id: q.id, content: q.content })) || []);
        setTeacherComment(commentData?.comment || '');
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const calculateTaskProgress = (task: Assignment['content'][0]) => {
    const records = learningRecords.filter(record => {
      const recordDate = dayjs(record.finish_date);
      const dueDate = dayjs(assignment?.due_date);
      const createdDate = dayjs(assignment?.created_at);
      // 只统计任务发布时间到截止时间之间的学习记录
      return (recordDate.isAfter(createdDate) || recordDate.isSame(createdDate)) && 
             (recordDate.isBefore(dueDate) || recordDate.isSame(dueDate));
    });

    switch (task.type) {
      case 'vocabulary':
        const wordCount = parseInt(task.content.wordCount?.toString() || '0');
        const completedWords = records
          .filter(r => r.module_type === 'vocabulary')
          .reduce((sum, r) => sum + parseInt(r.activity), 0);
        return Math.min(Math.round((completedWords / wordCount) * 100), 100);

      case 'reading':
        const readingQuestions = task.content.readingQuestions || [];
        const completedReadings = records
          .filter(r => r.module_type === 'reading')
          .map(r => r.activity);
        const completedSpecifiedReadings = readingQuestions.filter(qId => 
          completedReadings.includes(qId.toString())
        );
        return Math.min(Math.round((completedSpecifiedReadings.length / readingQuestions.length) * 100), 100);

      case 'writing':
        const writingQuestions = task.content.writingQuestions || [];
        const completedWritings = records
          .filter(r => r.module_type === 'writing')
          .map(r => r.activity);
        const completedSpecifiedWritings = writingQuestions.filter(qId => 
          completedWritings.includes(qId.toString())
        );
        return Math.min(Math.round((completedSpecifiedWritings.length / writingQuestions.length) * 100), 100);

      case 'speaking':
        const practiceCount = task.content.practiceCount || 0;
        const completedPractices = records
          .filter(r => r.module_type === 'speaking')
          .length;
        return Math.min(Math.round((completedPractices / practiceCount) * 100), 100);

      default:
        return 0;
    }
  };

  const getTaskTypeText = (type: string) => {
    const typeMap: Record<string, string> = {
      vocabulary: '词汇练习',
      reading: '阅读练习',
      writing: '写作练习',
      speaking: '口语练习',
    };
    return typeMap[type] || type;
  };

  const getTaskStatus = (progress: number) => {
    if (progress === 100) return { status: 'success', text: '已完成' };
    if (progress > 0) return { status: 'processing', text: '进行中' };
    return { status: 'default', text: '未开始' };
  };

  const getQuestionTitle = (type: string, questionId: number) => {
    if (type === 'reading') {
      const question = readingQuestions.find(q => q.id === questionId);
      return question?.group_name || `阅读题目 ${questionId}`;
    }
    if (type === 'writing') {
      const question = writingQuestions.find(q => q.id === questionId);
      return question?.content || `写作题目 ${questionId}`;
    }
    return '';
  };

  const getQuestionStatus = (type: string, questionId: number) => {
    const records = learningRecords.filter(record => {
      const recordDate = dayjs(record.finish_date);
      const dueDate = dayjs(assignment?.due_date);
      const createdDate = dayjs(assignment?.created_at);
      // 只统计任务发布时间到截止时间之间的学习记录
      return (recordDate.isAfter(createdDate) || recordDate.isSame(createdDate)) && 
             (recordDate.isBefore(dueDate) || recordDate.isSame(dueDate));
    });

    if (type === 'reading') {
      return records.some(r => r.module_type === 'reading' && r.activity === questionId.toString());
    }
    if (type === 'writing') {
      return records.some(r => r.module_type === 'writing' && r.activity === questionId.toString());
    }
    return false;
  };

  if (!assignment) {
    return (
      <PageContainer>
        <Card loading={loading}>
          <Title level={4}>加载中...</Title>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <Card>
        <Space direction="vertical" style={{ width: '100%' }}>
          <Title level={4}>{assignment.title}</Title>
          
          <Descriptions bordered>
            <Descriptions.Item label="任务描述" span={3}>
              {assignment.description}
            </Descriptions.Item>
            <Descriptions.Item label="截止时间">
              {dayjs(assignment.due_date).format('YYYY-MM-DD HH:mm')}
            </Descriptions.Item>
            <Descriptions.Item label="任务状态">
              <Tag color={dayjs().isAfter(dayjs(assignment.due_date)) ? 'error' : 'processing'}>
                {dayjs().isAfter(dayjs(assignment.due_date)) ? '已截止' : '进行中'}
              </Tag>
            </Descriptions.Item>
          </Descriptions>

          <Divider orientation="left">任务详情</Divider>

          <List
            dataSource={assignment.content}
            renderItem={(task) => {
              const progress = calculateTaskProgress(task);
              const { status, text } = getTaskStatus(progress);
              
              return (
                <List.Item>
                  <Card style={{ width: '100%' }}>
                    <Space direction="vertical" style={{ width: '100%' }}>
                      <Space>
                        <Text strong>{getTaskTypeText(task.type)}</Text>
                        <Tag color={status}>{text}</Tag>
                      </Space>
                      
                      <Progress percent={progress} size="small" />
                      
                      {task.type === 'vocabulary' && (
                        <Text>目标词汇量：{task.content.wordCount} 个</Text>
                      )}
                      {task.type === 'reading' && (
                        <>
                          <Text>需要完成的阅读题目：{task.content.readingQuestions?.length} 篇</Text>
                          <List
                            size="small"
                            dataSource={task.content.readingQuestions}
                            renderItem={(questionId) => {
                              const isCompleted = getQuestionStatus('reading', questionId);
                              return (
                                <List.Item>
                                  <Text 
                                    type="secondary" 
                                    style={{ 
                                      color: isCompleted ? '#52c41a' : undefined,
                                      textDecoration: isCompleted ? 'line-through' : 'none'
                                    }}
                                  >
                                    • {getQuestionTitle('reading', questionId)}
                                  </Text>
                                </List.Item>
                              );
                            }}
                          />
                        </>
                      )}
                      {task.type === 'writing' && (
                        <>
                          <Text>需要完成的写作题目：{task.content.writingQuestions?.length} 篇</Text>
                          <List
                            size="small"
                            dataSource={task.content.writingQuestions}
                            renderItem={(questionId) => {
                              const isCompleted = getQuestionStatus('writing', questionId);
                              return (
                                <List.Item>
                                  <Text 
                                    type="secondary"
                                    style={{ 
                                      color: isCompleted ? '#52c41a' : undefined,
                                      textDecoration: isCompleted ? 'line-through' : 'none'
                                    }}
                                  >
                                    • {getQuestionTitle('writing', questionId)}
                                  </Text>
                                </List.Item>
                              );
                            }}
                          />
                        </>
                      )}
                      {task.type === 'speaking' && (
                        <Text>需要完成的练习次数：{task.content.practiceCount} 次</Text>
                      )}
                    </Space>
                  </Card>
                </List.Item>
              );
            }}
          />
          
          {/* 教师批注 */}
          {teacherComment && (
            <Card title="教师批注" style={{ marginTop: 16 }}>
              <div style={{ 
                padding: '12px', 
                backgroundColor: '#f6ffed', 
                border: '1px solid #b7eb8f',
                borderRadius: '6px',
                borderLeft: '4px solid #52c41a'
              }}>
                <Text style={{ fontSize: '14px', lineHeight: '1.6' }}>
                  {teacherComment}
                </Text>
              </div>
            </Card>
          )}
        </Space>
      </Card>
    </PageContainer>
  );
};

export default AssignmentDetail;