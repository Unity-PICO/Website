import React, { useState, useEffect } from 'react';
import {
  PageContainer,
  ProForm,
  ProFormSelect,
  ProFormDateTimePicker,
  ProFormDigit,
  ProFormList,
  ProFormText,
  ProFormDependency,
} from '@ant-design/pro-components';
import { Card, message, Form } from 'antd';
import supabase from '@/supabaseClient';
import { history } from '@umijs/max';

interface TaskContent {
  wordCount?: number;
  readingQuestions?: number[];
  writingQuestions?: number[];
  practiceCount?: number;
}

interface Task {
  type: 'vocabulary' | 'reading' | 'writing' | 'speaking';
  content: TaskContent;
}

interface AssignmentFormData {
  title: string;
  description: string;
  dueDate: string;
  tasks: Task[];
}

interface Question {
  id: number;
  group_name?: string;
  content?: string;
}

const ConditionalField: React.FC<{
  type: string;
  children: React.ReactNode;
}> = ({ type, children }) => {
  const form = Form.useFormInstance();
  const taskType = Form.useWatch(['type'], form);
  
  if (taskType !== type) {
    return null;
  }
  
  return <>{children}</>;
};

const AssignmentCreation: React.FC = () => {
  const [readingQuestions, setReadingQuestions] = useState<Question[]>([]);
  const [writingQuestions, setWritingQuestions] = useState<Question[]>([]);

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

  useEffect(() => {
    // 获取阅读题目列表
    const fetchReadingQuestions = async () => {
      const { data, error } = await supabase
        .from('reading_groups')
        .select('id, group_name');
      if (error) {
        message.error('获取阅读题目失败');
        return;
      }
      setReadingQuestions(data || []);
    };

    // 获取写作题目列表
    const fetchWritingQuestions = async () => {
      const { data, error } = await supabase
        .from('writing_questions')
        .select('id, content');
      if (error) {
        message.error('获取写作题目失败');
        return;
      }
      setWritingQuestions(data || []);
    };

    fetchReadingQuestions();
    fetchWritingQuestions();
  }, []);

  const handleSubmit = async (values: AssignmentFormData) => {
    try {
      // 获取当前用户ID
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        message.error('请先登录');
        return;
      }

      // 创建任务
      const { data: assignment, error: assignmentError } = await supabase
        .from('assignments')
        .insert({
          title: values.title,
          description: values.description,
          due_date: values.dueDate,
          module_type: 'mixed',
          content: values.tasks,
          teacher_id: user.id, // 添加创建者ID
        })
        .select()
        .single();

      if (assignmentError) throw assignmentError;

      message.success('任务创建成功！');
    } catch (error) {
      message.error('创建任务失败，请重试');
      console.error('Error:', error);
    }
  };

  return (
    <PageContainer>
      <Card>
        <ProForm
          onFinish={handleSubmit}
          submitter={{
            searchConfig: {
              submitText: '发布任务',
            },
          }}
        >
          <ProFormText
            name="title"
            label="任务标题"
            rules={[{ required: true, message: '请输入任务标题' }]}
          />
          <ProFormText
            name="description"
            label="任务描述"
            rules={[{ required: true, message: '请输入任务描述' }]}
          />
          <ProFormDateTimePicker
            name="dueDate"
            label="截止时间"
            rules={[{ required: true, message: '请选择截止时间' }]}
          />

          <ProFormList
            name="tasks"
            label="任务列表"
            creatorButtonProps={{
              creatorButtonText: '添加任务',
            }}
            min={1}
            copyIconProps={false}
            itemRender={({ listDom, action }, { index }) => (
              <Card
                bordered
                style={{ marginBottom: 8 }}
                title={`任务 ${index + 1}`}
                extra={action}
              >
                {listDom}
              </Card>
            )}
          >
            <ProFormSelect
              name="type"
              label="任务类型"
              options={[
                { label: '词汇练习', value: 'vocabulary' },
                { label: '阅读练习', value: 'reading' },
                { label: '写作练习', value: 'writing' },
                { label: '口语练习', value: 'speaking' },
              ]}
              rules={[{ required: true, message: '请选择任务类型' }]}
            />

            <ProFormDependency name={['type']}>
              {({ type }) => {
                if (type === 'vocabulary') {
                  return (
                    <ProFormDigit
                      name={['content', 'wordCount']}
                      label="词汇数量"
                      rules={[{ required: true, message: '请输入词汇数量' }]}
                    />
                  );
                }
                if (type === 'reading') {
                  return (
                    <ProFormSelect
                      name={['content', 'readingQuestions']}
                      label="选择阅读题目"
                      mode="multiple"
                      options={readingQuestions.map((q) => ({
                        label: q.group_name || '',
                        value: q.id,
                      }))}
                      rules={[{ required: true, message: '请选择阅读题目' }]}
                    />
                  );
                }
                if (type === 'writing') {
                  return (
                    <ProFormSelect
                      name={['content', 'writingQuestions']}
                      label="选择写作题目"
                      mode="multiple"
                      options={writingQuestions.map((q) => ({
                        label: q.content || '',
                        value: q.id,
                      }))}
                      rules={[{ required: true, message: '请选择写作题目' }]}
                    />
                  );
                }
                if (type === 'speaking') {
                  return (
                    <ProFormDigit
                      name={['content', 'practiceCount']}
                      label="练习次数"
                      rules={[{ required: true, message: '请输入练习次数' }]}
                    />
                  );
                }
                return null;
              }}
            </ProFormDependency>
          </ProFormList>
        </ProForm>
      </Card>
    </PageContainer>
  );
};

export default AssignmentCreation;