import { PageContainer } from '@ant-design/pro-components';
import { useParams, useModel, history } from 'umi';
import { useState, useEffect, useCallback } from 'react';
import supabase from '@/supabaseClient';
import {Button, Spin, Form, Card, Typography, Input} from 'antd';
import { debounce } from 'lodash-es';
import sanitizeHtml from 'sanitize-html';
const { Title } = Typography;
const { TextArea } = Input;

// 安全配置
const sanitizeOptions = {
  allowedTags: ['b', 'i', 'u', 'em', 'strong', 'p', 'br'],
  allowedAttributes: {}
};


export default () => {
  const { id: questionId } = useParams();
  const { initialState } = useModel('@@initialState');
  const [question, setQuestion] = useState<any>(null);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [form] = Form.useForm();
  const [autoSaving, setAutoSaving] = useState(false);

  // 获取题目详情（优化错误处理）
  useEffect(() => {
    const fetchQuestion = async () => {
      try {
        const { data, error } = await supabase
          .from('writing_questions')
          .select('*')
          .eq('id', questionId)
          .single();

        if (error) throw error;

        setQuestion({
          ...data,
          safeContent: sanitizeHtml(data.content, sanitizeOptions)
        });
      } catch (error) {
        message.error('题目加载失败: ' + error.message);
        history.replace('/writing-pool');
      } finally {
        setLoading(false);
      }
    };

    fetchQuestion();
  }, [questionId]);

  // 自动保存草稿（带防抖）
  const autoSaveDraft = useCallback(debounce(async (content) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setAutoSaving(true);
      await supabase
        .from('essay_drafts')
        .upsert({
          content,
          question_id: questionId,
          updated_at: new Date().toISOString(),
          user_id:user?.id
        });
    } finally {
      setAutoSaving(false);
    }
  }, 3000), [questionId]);

  // 输入处理（带安全过滤）
  const handleContentChange = (newContent: string) => {
    const cleanContent = newContent
      .replace(/<script.*?>.*?<\/script>/gi, '')
      .replace(/on\w+=".*?"/gi, '');
    setContent(cleanContent);
    autoSaveDraft(cleanContent);
  };

  // 提交处理
const handleSubmit = async () => {
  try {
    await form.validateFields();
    const user = initialState?.currentUser;
    if (!user) throw new Error('用户未登录');

    // 检查内容有效性
    if (content.length < 50 || content.length > 5000) {
      throw new Error('内容长度需在50-5000字符之间');
    }

    // 提交到数据库
    const { data: essayData, error: insertError } = await supabase
      .from('essays')
      .insert([{
        user_id: user.id,
        question_id: questionId,
        writing_topic: question.content, // 添加题目
        content: sanitizeHtml(content, sanitizeOptions),
        status: 'processing',
        ai_feedback: {}
      }])
      .select('id')
      .single();

    if (insertError) throw insertError;

    // 调用AI批改服务
    const { error: aiError } = await supabase.functions.invoke('coze-grading', {
      body: {
        essay_id: essayData.id,
        content: content,
        question: question.content,
        user_id: user.id
      }
    });

    if (aiError) throw aiError;

    message.success('已提交AI批改，预计需要30秒完成处理');

    // 启动轮询检查
    const pollInterval = setInterval(async () => {
      const { data, error } = await supabase
        .from('essays')
        .select('status, ai_feedback')
        .eq('id', essayData.id)
        .single();

      if (!error) {
        switch (data.status) {
          case 'completed':
            clearInterval(pollInterval);
            message.success('批改完成！');
            history.push(`/essay/${essayData.id}`);
            break;
          case 'failed':
            clearInterval(pollInterval);
            message.error(`批改失败: ${data.ai_feedback?.error}`);
            break;
        }
      }
    }, 3000); // 每3秒检查一次

    // 设置超时（3分钟）
    setTimeout(() => {
      clearInterval(pollInterval);
      message.warning('批改超时，请稍后手动刷新');
    }, 180000);

  } catch (error) {
    message.error(`提交失败: ${error.message}`);
    console.error('Submission Error:', error);
  }
};

  if (loading) return <Spin tip="加载题目中..." />;

  return (
    <PageContainer
      title={`写作练习 - ${question?.type}`}
      onBack={() => history.back()}
      loading={autoSaving}
      loadingTip="自动保存中..."
    >
      <Card
        title="写作题目"
        bordered={false}
        headStyle={{ fontSize: '18px', fontWeight: 600 }}
      >
        <div dangerouslySetInnerHTML={{ __html: question.safeContent }} />
        {question.image_path && (
          <img
            src={supabase.storage
              .from('questions')
              .getPublicUrl(question.image_path).data.publicUrl}
            alt="题目配图"
            style={{ marginTop: 16, maxWidth: '100%' }}
          />
        )}
      </Card>
      <Form form={form} style={{ marginTop: 24 }}>
        <Form.Item
          name="content"
          rules={[
            { required: true, message: '请输入作文内容' },
            { max: 5000, message: '作文长度不能超过5000字符' },
            { min: 50, message: '内容过短，最少需要50字符' }
          ]}
        >
          <TextArea
            autoSize={{ minRows: 10 }}
            placeholder="在此输入您的作文..."
            onChange={(e) => handleContentChange(e.target.value)}
            style={{ fontSize: 16, padding: 12 }}
          />
        </Form.Item>
      </Form>
      <div style={{ textAlign: 'right', marginTop: 24 }}>
        <Button
          type="primary"
          size="large"
          onClick={handleSubmit}
          style={{ width: 200 }}
          disabled={content.length < 50}
        >
          提交作文
        </Button>
      </div>
    </PageContainer>
  );
};
