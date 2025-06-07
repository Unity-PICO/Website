import React, { useState, useEffect } from 'react';
import {
  PageContainer,
  ProTable,
  ProColumns,
} from '@ant-design/pro-components';
import { Card, message, Button, Popconfirm, Tag, Space, Typography, Modal, Progress, Input } from 'antd';
import { DeleteOutlined, EyeOutlined, EditOutlined, SaveOutlined } from '@ant-design/icons';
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
  teacher_id: string;
}

interface StudentProgress {
  student_id: string;
  student_name: string;
  completed_tasks: number;
  total_tasks: number;
  progress: number;
  learning_records: any[];
  teacher_comment?: string;
}

const AssignmentManagement: React.FC = () => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [studentProgressMap, setStudentProgressMap] = useState<Map<number, StudentProgress[]>>(new Map());
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [editingComment, setEditingComment] = useState<{assignmentId: number, studentId: string} | null>(null);
  const [commentText, setCommentText] = useState<string>('');

  // 检查用户权限
  useEffect(() => {
    const checkUserPermission = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          message.warning('请先登录');
          return;
        }

        setCurrentUserId(user.id);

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

  // 获取当前老师的任务和学生完成情况
  const fetchAssignments = async () => {
    if (!currentUserId) return;
    
    setLoading(true);
    try {
      // 获取当前老师创建的任务
      const { data: assignmentsData, error: assignmentsError } = await supabase
        .from('assignments')
        .select('*')
        .eq('teacher_id', currentUserId)
        .order('created_at', { ascending: false });

      if (assignmentsError) throw assignmentsError;
      
      const assignments = assignmentsData || [];
      setAssignments(assignments);

      // 获取当前老师的学生列表
      const { data: teacherStudents, error: studentsError } = await supabase
        .from('teacher_students')
        .select('student_id')
        .eq('teacher_id', currentUserId);

      if (studentsError) throw studentsError;
      
      const studentIds = teacherStudents?.map(ts => ts.student_id) || [];
      
      if (studentIds.length === 0) {
        setStudentProgressMap(new Map());
        return;
      }

      // 获取学生信息
      const { data: studentsInfo, error: studentsInfoError } = await supabase
        .from('users')
        .select('id, username')
        .in('id', studentIds);

      if (studentsInfoError) throw studentsInfoError;

      // 获取学生学习记录
      const { data: learningRecords, error: recordsError } = await supabase
        .from('user_learning_records')
        .select('*')
        .in('user_id', studentIds);

      if (recordsError) throw recordsError;

      // 获取所有批注
      const { data: commentsData } = await supabase
        .from('assignment_comments')
        .select('assignment_id, student_id, comment')
        .eq('teacher_id', currentUserId);

      // 计算每个任务的学生完成情况
      const progressMap = new Map<number, StudentProgress[]>();
      
      assignments.forEach(assignment => {
        const studentProgresses: StudentProgress[] = studentIds.map(studentId => {
          const studentInfo = studentsInfo?.find(s => s.id === studentId);
          const studentRecords = learningRecords?.filter(r => r.user_id === studentId) || [];
          const comment = commentsData?.find(c => c.assignment_id === assignment.id && c.student_id === studentId);
          
          // 计算该学生对该任务的完成进度
          const progress = calculateStudentProgress(assignment, studentRecords);
          
          return {
            student_id: studentId,
            student_name: studentInfo?.username || '未知学生',
            progress: progress.percentage,
            completed_tasks: progress.completed,
            total_tasks: progress.total,
            learning_records: studentRecords,
            teacher_comment: comment?.comment || ''
          };
        });
        
        progressMap.set(assignment.id, studentProgresses);
      });
      
      setStudentProgressMap(progressMap);
    } catch (error) {
      console.error('获取任务列表失败:', error);
      message.error('获取任务列表失败');
    } finally {
      setLoading(false);
    }
  };

  // 计算学生对特定任务的完成进度
  const calculateStudentProgress = (assignment: Assignment, studentRecords: any[]) => {
    const tasks = assignment.content;
    let totalTasks = tasks.length;
    let completedTasks = 0;
    
    tasks.forEach(task => {
      const records = studentRecords.filter(record => {
        const recordDate = dayjs(record.finish_date);
        const dueDate = dayjs(assignment.due_date);
        const createdDate = dayjs(assignment.created_at);
        // 只统计任务发布时间到截止时间之间的学习记录
        return (recordDate.isAfter(createdDate) || recordDate.isSame(createdDate)) && 
               (recordDate.isBefore(dueDate) || recordDate.isSame(dueDate));
      });
      
      let isTaskCompleted = false;
      
      switch (task.type) {
        case 'vocabulary':
          const wordCount = parseInt(task.content.wordCount?.toString() || '0');
          if (wordCount > 0) {
            const completedWords = records
              .filter(r => r.module_type === 'vocabulary')
              .reduce((sum, r) => {
                const activity = JSON.parse(r.activity || '{}');
                return sum + (activity.correctCount || 0);
              }, 0);
            isTaskCompleted = completedWords >= wordCount;
          }
          break;
          
        case 'reading':
          const readingQuestions = task.content.readingQuestions || [];
          if (readingQuestions.length > 0) {
            const completedReadings = new Set(
              records
                .filter(r => r.module_type === 'reading')
                .map(r => {
                  try {
                    const activity = JSON.parse(r.activity || '{}');
                    return activity.questionId;
                  } catch (e) {
                    return null;
                  }
                })
                .filter(questionId => questionId && readingQuestions.includes(questionId))
            );
            isTaskCompleted = completedReadings.size >= readingQuestions.length;
          }
          break;
          
        case 'writing':
          const writingQuestions = task.content.writingQuestions || [];
          if (writingQuestions.length > 0) {
            const completedWritings = new Set(
              records
                .filter(r => r.module_type === 'writing')
                .map(r => {
                  try {
                    const activity = JSON.parse(r.activity || '{}');
                    return activity.questionId;
                  } catch (e) {
                    return null;
                  }
                })
                .filter(questionId => questionId && writingQuestions.includes(questionId))
            );
            isTaskCompleted = completedWritings.size >= writingQuestions.length;
          }
          break;
          
        case 'speaking':
          const practiceCount = task.content.practiceCount || 0;
          if (practiceCount > 0) {
            const speakingPractices = records.filter(r => r.module_type === 'speaking').length;
            isTaskCompleted = speakingPractices >= practiceCount;
          }
          break;
      }
      
      if (isTaskCompleted) {
        completedTasks++;
      }
    });
    
    const percentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    
    return {
      completed: completedTasks,
      total: totalTasks,
      percentage
    };
  };

  useEffect(() => {
    fetchAssignments();
  }, [currentUserId]);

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

  // 批注相关功能
  const handleEditComment = (assignmentId: number, studentId: string, currentComment: string) => {
    setEditingComment({ assignmentId, studentId });
    setCommentText(currentComment);
  };

  const handleSaveComment = async (assignmentId: number, studentId: string) => {
    try {
      const { error } = await supabase
        .from('assignment_comments')
        .upsert({
          assignment_id: assignmentId,
          student_id: studentId,
          teacher_id: currentUserId,
          comment: commentText,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      // 更新本地状态
      const updatedProgressMap = new Map(studentProgressMap);
      const progresses = updatedProgressMap.get(assignmentId) || [];
      const updatedProgresses = progresses.map(p => 
        p.student_id === studentId 
          ? { ...p, teacher_comment: commentText }
          : p
      );
      updatedProgressMap.set(assignmentId, updatedProgresses);
      setStudentProgressMap(updatedProgressMap);

      setEditingComment(null);
      setCommentText('');
      message.success('批注保存成功');
    } catch (error) {
      console.error('Error saving comment:', error);
      message.error('保存批注失败');
    }
  };

  const handleCancelEdit = () => {
    setEditingComment(null);
    setCommentText('');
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
      width: 180,
      ellipsis: true,
    },
    {
      title: '任务描述',
      dataIndex: 'description',
      key: 'description',
      width: 250,
      ellipsis: true,
    },
    {
      title: '任务类型',
      dataIndex: 'content',
      key: 'content',
      width: 120,
      render: (content: any[]) => {
        if (!content || content.length === 0) return '-';
        return (
          <Space direction="vertical" size={2}>
            {content.map((task, index) => (
              <Tag key={index} color="blue" size="small">
                {getTaskTypeText(task.type)}
              </Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: '学生完成情况',
      key: 'student_progress',
      width: 200,
      render: (_, record) => {
        const studentProgresses = studentProgressMap.get(record.id) || [];
        if (studentProgresses.length === 0) {
          return <Text type="secondary">暂无学生</Text>;
        }
        
        const totalStudents = studentProgresses.length;
        const completedStudents = studentProgresses.filter(p => p.progress === 100).length;
        const avgProgress = Math.round(
          studentProgresses.reduce((sum, p) => sum + p.progress, 0) / totalStudents
        );
        
        return (
          <Space direction="vertical" size={4}>
            <Text style={{ fontSize: '12px' }}>
              完成: {completedStudents}/{totalStudents} 人
            </Text>
            <div style={{ width: '120px' }}>
              <Text style={{ fontSize: '12px', marginRight: 8 }}>平均进度:</Text>
              <div style={{ width: '80px', display: 'inline-block' }}>
                <div 
                  style={{
                    height: '6px',
                    backgroundColor: '#f0f0f0',
                    borderRadius: '3px',
                    overflow: 'hidden'
                  }}
                >
                  <div 
                    style={{
                      height: '100%',
                      width: `${avgProgress}%`,
                      backgroundColor: avgProgress >= 80 ? '#52c41a' : avgProgress >= 50 ? '#faad14' : '#ff4d4f',
                      transition: 'width 0.3s'
                    }}
                  />
                </div>
              </div>
              <Text style={{ fontSize: '12px', marginLeft: 4 }}>{avgProgress}%</Text>
            </div>
          </Space>
        );
      },
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 120,
      render: (date: string) => dayjs(date).format('MM-DD HH:mm'),
    },
    {
      title: '截止时间',
      dataIndex: 'due_date',
      key: 'due_date',
      width: 120,
      render: (date: string) => dayjs(date).format('MM-DD HH:mm'),
    },
    {
      title: '状态',
      dataIndex: 'due_date',
      key: 'status',
      width: 80,
      render: (dueDate: string) => {
        const { color, text } = getTaskStatus(dueDate);
        return <Tag color={color} size="small">{text}</Tag>;
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            详情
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
              size="small"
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
        width={1000}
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
            
            <div style={{ marginBottom: 24 }}>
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

            {/* 学生完成情况详情 */}
            <div>
              <Text strong style={{ fontSize: '16px' }}>学生完成情况：</Text>
              <div style={{ marginTop: 12 }}>
                {(() => {
                  const studentProgresses = studentProgressMap.get(selectedAssignment.id) || [];
                  if (studentProgresses.length === 0) {
                    return <Text type="secondary">暂无学生数据</Text>;
                  }
                  
                  return (
                    <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                      {studentProgresses.map((progress, index) => {
                        // 获取该学生的学习记录
                        const studentRecords = progress.learning_records || [];
                        
                        return (
                          <Card key={index} size="small" style={{ marginBottom: 12 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                              <div style={{ flex: 1 }}>
                                <Text strong>{progress.student_name}</Text>
                                <div style={{ marginTop: 4 }}>
                                  <Text style={{ fontSize: '12px', color: '#666' }}>
                                    完成进度：{progress.completed_tasks}/{progress.total_tasks} 个任务
                                  </Text>
                                </div>
                              </div>
                              <div style={{ width: '120px', textAlign: 'right' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                                  <div style={{ width: '80px', marginRight: 8 }}>
                                    <div 
                                      style={{
                                        height: '8px',
                                        backgroundColor: '#f0f0f0',
                                        borderRadius: '4px',
                                        overflow: 'hidden'
                                      }}
                                    >
                                      <div 
                                        style={{
                                          height: '100%',
                                          width: `${progress.progress}%`,
                                          backgroundColor: progress.progress >= 80 ? '#52c41a' : progress.progress >= 50 ? '#faad14' : '#ff4d4f',
                                          transition: 'width 0.3s'
                                        }}
                                      />
                                    </div>
                                  </div>
                                  <Text style={{ fontSize: '14px', fontWeight: 'bold' }}>
                                    {progress.progress}%
                                  </Text>
                                </div>
                                {progress.progress === 100 && (
                                  <Tag color="green" size="small" style={{ marginTop: 4 }}>已完成</Tag>
                                )}
                              </div>
                            </div>
                            
                            {/* 教师批注 */}
                            <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 8, marginTop: 8 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                <Text style={{ fontSize: '12px', color: '#666' }}>教师批注：</Text>
                                {editingComment?.assignmentId === selectedAssignment.id && editingComment?.studentId === progress.student_id ? (
                                  <Space size="small">
                                    <Button 
                                      size="small" 
                                      type="primary" 
                                      icon={<SaveOutlined />}
                                      onClick={() => handleSaveComment(selectedAssignment.id, progress.student_id)}
                                    >
                                      保存
                                    </Button>
                                    <Button 
                                      size="small" 
                                      onClick={handleCancelEdit}
                                    >
                                      取消
                                    </Button>
                                  </Space>
                                ) : (
                                  <Button 
                                    size="small" 
                                    icon={<EditOutlined />}
                                    onClick={() => handleEditComment(selectedAssignment.id, progress.student_id, progress.teacher_comment || '')}
                                  >
                                    {progress.teacher_comment ? '编辑' : '添加'}批注
                                  </Button>
                                )}
                              </div>
                              {editingComment?.assignmentId === selectedAssignment.id && editingComment?.studentId === progress.student_id ? (
                                <Input.TextArea
                                  value={commentText}
                                  onChange={(e) => setCommentText(e.target.value)}
                                  placeholder="请输入对该学生作业的批注..."
                                  rows={3}
                                  style={{ fontSize: '12px' }}
                                />
                              ) : (
                                <div style={{ 
                                  minHeight: '40px', 
                                  padding: '8px', 
                                  backgroundColor: '#fafafa', 
                                  borderRadius: '4px',
                                  border: '1px solid #f0f0f0'
                                }}>
                                  <Text style={{ fontSize: '12px', color: progress.teacher_comment ? '#333' : '#999' }}>
                                    {progress.teacher_comment || '暂无批注'}
                                  </Text>
                                </div>
                              )}
                            </div>

                            {/* 任务完成详情 */}
                            <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 8, marginTop: 8 }}>
                              <Text style={{ fontSize: '12px', color: '#666', marginBottom: 8, display: 'block' }}>任务完成详情：</Text>
                              {selectedAssignment.content?.map((task, taskIndex) => {
                                let isTaskCompleted = false;
                                let completionDetails = '';
                                
                                // 根据任务类型检查完成情况
                                switch (task.type) {
                                  case 'vocabulary':
                                    const targetWords = task.content.wordCount || 0;
                                    const completedWords = studentRecords.filter(r => 
                                      r.module_type === 'vocabulary' && 
                                      dayjs(r.created_at).isAfter(dayjs(selectedAssignment.created_at)) &&
                                      dayjs(r.created_at).isBefore(dayjs(selectedAssignment.due_date))
                                    ).length;
                                    isTaskCompleted = completedWords >= targetWords;
                                    completionDetails = `${completedWords}/${targetWords} 个词汇`;
                                    break;
                                    
                                  case 'reading':
                                     const readingQuestions = task.content.readingQuestions || [];
                                     const completedReadings = new Set(
                                       studentRecords
                                         .filter(r => r.module_type === 'reading')
                                         .map(r => {
                                           try {
                                             const activity = JSON.parse(r.activity || '{}');
                                             return activity.questionId;
                                           } catch (e) {
                                             return null;
                                           }
                                         })
                                         .filter(questionId => questionId && readingQuestions.includes(questionId))
                                     );
                                     isTaskCompleted = completedReadings.size >= readingQuestions.length;
                                     completionDetails = `${completedReadings.size}/${readingQuestions.length} 篇阅读`;
                                     break;
                                    
                                  case 'writing':
                                     const writingQuestions = task.content.writingQuestions || [];
                                     const completedWritings = new Set(
                                       studentRecords
                                         .filter(r => r.module_type === 'writing')
                                         .map(r => {
                                           try {
                                             const activity = JSON.parse(r.activity || '{}');
                                             return activity.questionId;
                                           } catch (e) {
                                             return null;
                                           }
                                         })
                                         .filter(questionId => questionId && writingQuestions.includes(questionId))
                                     );
                                     isTaskCompleted = completedWritings.size >= writingQuestions.length;
                                     completionDetails = `${completedWritings.size}/${writingQuestions.length} 篇写作`;
                                     break;
                                    
                                  case 'speaking':
                                    const practiceCount = task.content.practiceCount || 0;
                                    const speakingPractices = studentRecords.filter(r => r.module_type === 'speaking').length;
                                    isTaskCompleted = speakingPractices >= practiceCount;
                                    completionDetails = `${speakingPractices}/${practiceCount} 次练习`;
                                    break;
                                }
                                
                                return (
                                  <div key={taskIndex} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                                    <div style={{ display: 'flex', alignItems: 'center' }}>
                                      <Tag size="small" color={isTaskCompleted ? 'green' : 'default'}>
                                        {getTaskTypeText(task.type)}
                                      </Tag>
                                      <span style={{ fontSize: '12px', marginLeft: 8 }}>
                                        {completionDetails}
                                      </span>
                                    </div>
                                    <Tag size="small" color={isTaskCompleted ? 'success' : 'warning'}>
                                      {isTaskCompleted ? '已完成' : '未完成'}
                                    </Tag>
                                  </div>
                                );
                              })}
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  );
};

export default AssignmentManagement;