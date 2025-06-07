import { PageContainer, ProCard } from '@ant-design/pro-components';
import { useParams, useModel, history } from 'umi';
import { useState, useEffect, useCallback } from 'react';
import supabase from '../../supabaseClient';
import { getBeijingToday, getBeijingTimestamp } from '../../../utils/dateUtils';
import { Button, Spin, Form, Typography, Input, message, Progress, Steps, Modal } from 'antd';
import { debounce } from 'lodash-es';
import sanitizeHtml from 'sanitize-html';
import { HighlightOutlined, SaveOutlined, RocketOutlined, CheckCircleOutlined, LoadingOutlined } from '@ant-design/icons';
import { motion, AnimatePresence } from 'framer-motion';

const { Title, Text } = Typography;
const { TextArea } = Input;

const sanitizeOptions = {
    allowedTags: ['b', 'i', 'u', 'em','strong', 'p', 'br'],
    allowedAttributes: {}
};

const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 }
};

interface Question {
    id: string;
    type: string;
    content: string;
    image_path?: string;
    safeContent?: string;
}

interface ApiError extends Error {
    code?: string;
    message: string;
}

export default () => {
    const { id: questionId } = useParams<{ id: string }>();
    const { initialState } = useModel('@@initialState');
    const [question, setQuestion] = useState<Question | null>(null);
    const [content, setContent] = useState('');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [form] = Form.useForm();
    const [autoSaving, setAutoSaving] = useState(false);
    const [currentStep, setCurrentStep] = useState(0);
    const [isProcessing, setIsProcessing] = useState(false);
    const [stepProgress, setStepProgress] = useState(0);

    // 添加步骤时间控制
    const stepDurations: Record<number, number> = {
        0: 8000, // 发送到AI: 8秒
        1: 10000, // 语法分析: 10秒
        2: 9000,  // 词汇矫正: 9秒
        3: 10000, // 思路扩展: 10秒
        4: 0,     // 整合答案: 等待API响应
        5: 2000   // 完成: 2秒
    };

    // 添加进度条动画
    useEffect(() => {
        if (!isProcessing) return;

        const duration = stepDurations[currentStep];
        if (duration === 0) return; // 整合答案步骤不显示进度

        const startTime = Date.now();
        const interval = setInterval(() => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min((elapsed / duration) * 100, 100);
            setStepProgress(progress);

            if (progress >= 100) {
                clearInterval(interval);
                if (currentStep < 5) {
                    setCurrentStep(prev => prev + 1);
                }
            }
        }, 100);

        return () => clearInterval(interval);
    }, [currentStep, isProcessing]);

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
            } catch (error: unknown) {
                const err = error as ApiError;
                message.error('题目加载失败:'+ err.message);
                history.replace('/writing-pool');
            } finally {
                setLoading(false);
            }
        };

        fetchQuestion();
    }, [questionId]);

    const autoSaveDraft = useCallback(debounce(async (content: string) => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            setAutoSaving(true);
            await supabase
               .from('essay_drafts')
               .upsert({
                    content,
                    question_id: questionId,
                    updated_at: getBeijingTimestamp(),
                    user_id: user?.id
                });
        } finally {
            setAutoSaving(false);
        }
    }, 3000), [questionId]);

    const handleContentChange = (newContent: string) => {
        const cleanContent = newContent
           .replace(/<script.*?>.*?<\/script>/gi, '')
           .replace(/on\w+=".*?"/gi, '');
        setContent(cleanContent);
        autoSaveDraft(cleanContent);
    };

    const handleSubmit = async () => {
        try {
            await form.validateFields();
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('用户未登录');

            if (content.length < 50 || content.length > 5000) {
                throw new Error('内容长度需在50 - 5000字符之间');
            }
            
            setSubmitting(true);
            setIsProcessing(true);
            setCurrentStep(0);
            setStepProgress(0);
            message.loading('正在提交AI批改，请稍候...');

            // 更新用户学习记录
            const today = getBeijingToday();
            
            // 先检查今天是否已有记录
            const { data: existingRecord, error: checkError } = await supabase
              .from('user_learning_records')
              .select('*')
              .eq('user_id', user.id)
              .eq('module_type', 'writing')
              .eq('finish_date', today)
              .single();

            if (checkError && checkError.code !== 'PGRST116') {
              throw checkError;
            }

            if (existingRecord) {
              // 如果今天已有记录，更新activity，将新的questionId添加到现有记录中
              const existingQuestions = existingRecord.activity ? existingRecord.activity.split(',') : [];
              if (!existingQuestions.includes(questionId)) {
                const updatedQuestions = [...existingQuestions, questionId].join(',');
                const { error: updateError } = await supabase
                  .from('user_learning_records')
                  .update({ 
                    activity: updatedQuestions
                  })
                  .eq('id', existingRecord.id);

                if (updateError) throw updateError;
              }
            } else {
              // 如果今天没有记录，创建新记录
              const { error: insertError } = await supabase
                .from('user_learning_records')
                .insert([{
                  user_id: user.id,
                  module_type: 'writing',
                  activity: questionId,
                  finish_date: today
                }]);

              if (insertError) throw insertError;
            }
            
            // 准备API调用参数
            const workflowParams = {
                parameters: {
                    deep: "true",
                    zhuti: question?.content || '',
                    content: content,
                    images: question?.image_path ? supabase.storage
                        .from('questions')
                        .getPublicUrl(question.image_path).data.publicUrl : ''
                },
                workflow_id: "7496073482062397494"
            };

            // 调用Coze API工作流
            try {
                const response = await fetch('/api/v1/workflow/run', {
                    method: 'POST',
                    headers: {
                        'Authorization': 'Bearer pat_72SifA1D2Yt4vdveEhTdRaVuYsMp16FlMLSFyk6YePJnWJnGcpsYiIdBJZnjgEsS', 
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(workflowParams)
                });
                
                if (!response.ok) {
                    throw new Error(`API请求失败: ${response.status}`);
                }
                
                const result = await response.json();
                
                // 保存到essays表
                const timestamp = getBeijingTimestamp();
                // 获取用户输入的第一句话作为标题
                const firstSentence = content.split(/[.!?。！？]/)[0].trim();
                const title = firstSentence.length > 50 ? firstSentence.substring(0, 50) + '...' : firstSentence;
                
                const { error } = await supabase
                    .from('essays')
                    .insert({
                        question_id: questionId,
                        user_id: user.id,
                        title: title || '雅思作文训练', // 如果第一句话为空，则使用默认标题
                        content: content,
                        ai_feedback: result.data,
                        status: 'completed',
                        created_at: timestamp,
                        updated_at: timestamp
                    });
                
                if (error) throw error;
                
                setCurrentStep(5); // 设置为完成步骤
                message.success('作文批改完成！');
                setTimeout(() => {
                    history.push('/');
                }, 2000);
            } catch (apiError: unknown) {
                const err = apiError as ApiError;
                console.error('API Error:', err);
                message.error(`API调用失败: ${err.message}`);
                throw err;
            }
        } catch (error: unknown) {
            const err = error as ApiError;
            message.error(`提交失败: ${err.message}`);
            console.error('Submission Error:', err);
        } finally {
            setSubmitting(false);
            setIsProcessing(false);
        }
    };

    if (loading) return <Spin tip="加载题目中..." />;

    return (
        <PageContainer
            title={
                <div className="flex items-center gap-2">
                    <HighlightOutlined className="text-blue-500 text-xl" />
                    <span className="text-2xl font-bold text-gray-800">
                        写作练习 - {question?.type}
                    </span>
                </div>
            }
            onBack={() => history.back()}
            loading={autoSaving}
            header={{
                style: {
                    background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
                    borderRadius: 12,
                    marginBottom: 24
                }
            }}
        >
            {autoSaving && (
                <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-white px-4 py-2 rounded-lg shadow-lg">
                    <Progress
                        type="circle"
                        percent={50}
                        width={20}
                        showInfo={false}
                        strokeColor="#1890ff"
                    />
                    <span className="text-sm text-gray-600">正在自动保存...</span>
                </div>
            )}

            <AnimatePresence>
                <motion.div
                    initial="hidden"
                    animate="visible"
                    variants={cardVariants}
                    transition={{ duration: 0.3 }}
                >
                    <ProCard
                        title={
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-semibold">📝 写作题目</span>
                                <div className="h-px bg-gradient-to-r from-transparent via-blue-200 to-transparent flex-1" />
                            </div>
                        }
                        bordered
                        headStyle={{ border: 'none' }}
                        bodyStyle={{ padding: '24px 32px' }}
                        className="shadow-lg hover:shadow-xl transition-shadow"
                    >
                        <div
                            className="prose max-w-none text-gray-700"
                            dangerouslySetInnerHTML={{ __html: question?.safeContent || '' }}
                        />
                        {question?.image_path && (
                            <img
                                src={supabase.storage
                                   .from('questions')
                                   .getPublicUrl(question.image_path).data.publicUrl}
                                alt="题目配图"
                                className="mt-4 max-w-full rounded-lg"
                            />
                        )}
                    </ProCard>
                </motion.div>
            </AnimatePresence>

            <AnimatePresence>
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.2 }}
                >
                    <Form form={form} className="mt-8">
                        <div className="flex justify-between items-center mb-4">
                            <div className="flex items-center gap-2 text-sm text-gray-500">
                                <SaveOutlined />
                                <span>实时自动保存</span>
                            </div>
                        </div>

                        <Form.Item
                            name="content"
                            rules={[
                                { required: true, message: '请输入作文内容' },
                                { max: 5000, message: '作文长度不能超过5000字符' },
                                { min: 50, message: '内容过短，最少需要50字符' }
                            ]}
                        >
                            <TextArea
                                autoSize={{ minRows: 12 }}
                                placeholder="在此输入您的作文..."
                                onChange={(e) => handleContentChange(e.target.value)}
                                className="rounded-lg border-gray-200 hover:border-blue-300 focus:border-blue-500 shadow-sm px-4 py-3 text-base transition-all"
                                style={{ lineHeight: 1.8 }}
                            />
                        </Form.Item>
                    </Form>

                    <div className="flex justify-end gap-4 mt-8">
                        <Button
                            size="large"
                            className="h-12 px-6 rounded-lg border-blue-500 text-blue-500 hover:bg-blue-50 transition-all"
                            onClick={() => history.back()}
                        >
                            返回题库
                        </Button>
                        <Button
                            type="primary"
                            size="large"
                            icon={<RocketOutlined />}
                            onClick={handleSubmit}
                            className="h-12 px-8 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 transition-all shadow-lg hover:shadow-xl"
                            loading={submitting}
                            disabled={content.length < 50 || submitting}
                        >
                            <span className="font-semibold">提交AI批改</span>
                        </Button>
                    </div>
                </motion.div>
            </AnimatePresence>

            {/* 修改处理进度展示 */}
            <Modal
                open={isProcessing}
                footer={null}
                closable={false}
                maskClosable={false}
                width={500}
                centered
                style={{ top: '20%' }}
                bodyStyle={{ 
                    padding: '24px',
                    borderRadius: '8px',
                }}
                modalRender={(modal: React.ReactNode) => (
                    <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                    >
                        {modal}
                    </motion.div>
                )}
            >
                <ProCard
                    title={
                        <div className="text-center">
                            <Title level={3} className="mb-2">AI批改进行中</Title>
                            <Text type="secondary" className="text-base">
                                请耐心等待，我们正在认真分析您的作文
                            </Text>
                        </div>
                    }
                    headerBordered={false}
                    bodyStyle={{ padding: '24px 0' }}
                >
                    <Steps
                        direction="vertical"
                        current={currentStep}
                        items={[
                            {
                                title: '发送到AI',
                                description: '正在将作文发送到AI系统',
                                icon: currentStep === 0 ? <LoadingOutlined /> : <CheckCircleOutlined />
                            },
                            {
                                title: '语法分析',
                                description: 'AI正在分析文章语法结构',
                                icon: currentStep === 1 ? <LoadingOutlined /> : <CheckCircleOutlined />
                            },
                            {
                                title: '词汇矫正',
                                description: '正在检查并优化词汇使用',
                                icon: currentStep === 2 ? <LoadingOutlined /> : <CheckCircleOutlined />
                            },
                            {
                                title: '思路扩展',
                                description: '分析并扩展文章思路',
                                icon: currentStep === 3 ? <LoadingOutlined /> : <CheckCircleOutlined />
                            },
                            {
                                title: '整合答案',
                                description: '正在整合所有分析结果',
                                icon: currentStep === 4 ? <LoadingOutlined /> : <CheckCircleOutlined />
                            },
                            {
                                title: '完成',
                                description: '批改完成，即将跳转',
                                icon: currentStep === 5 ? <LoadingOutlined /> : <CheckCircleOutlined />
                            }
                        ]}
                    />
                    {currentStep < 4 && (
                        <div className="mt-6">
                            <Progress 
                                percent={stepProgress} 
                                showInfo={false}
                                strokeColor={{
                                    '0%': '#108ee9',
                                    '100%': '#87d068',
                                }}
                            />
                        </div>
                    )}
                </ProCard>
            </Modal>
        </PageContainer>
    );
};
