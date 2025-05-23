import { PageContainer, ProCard } from '@ant-design/pro-components';
import { useParams, useModel, history } from 'umi';
import { useState, useEffect, useCallback } from 'react';
import supabase from '@/supabaseClient';
import { Button, Spin, Form, Typography, Input, message, Progress } from 'antd';
import { debounce } from 'lodash-es';
import sanitizeHtml from 'sanitize-html';
import { HighlightOutlined, SaveOutlined, RocketOutlined } from '@ant-design/icons';
import { motion, AnimatePresence } from 'framer-motion';

const { Title } = Typography;
const { TextArea } = Input;

const sanitizeOptions = {
    allowedTags: ['b', 'i', 'u', 'em','strong', 'p', 'br'],
    allowedAttributes: {}
};

const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 }
};

export default () => {
    const { id: questionId } = useParams();
    const { initialState } = useModel('@@initialState');
    const [question, setQuestion] = useState<any>(null);
    const [content, setContent] = useState('');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [form] = Form.useForm();
    const [autoSaving, setAutoSaving] = useState(false);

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
                message.error('题目加载失败:'+ error.message);
                history.replace('/writing-pool');
            } finally {
                setLoading(false);
            }
        };

        fetchQuestion();
    }, [questionId]);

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
            message.loading('正在提交AI批改，请稍候...');
            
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

            // 调试日志
            console.log('提交参数:', {
                ...workflowParams,
                parameters: {
                    ...workflowParams.parameters,
                    content: content.substring(0, 50) + '...' // 截断长文本
                }
            });
            
            // 调用Coze API工作流
            try {
                const response = await fetch('https://api.coze.cn/v1/workflow/run', {
                    method: 'POST',
                    headers: {
                        'Authorization': 'Bearer pat_BNylRrQwQDq7GfyRDOLM9XyjQwRYTyLj5Cj6WLCKTWEEg5McW1GSZhBbdTrvqduo', 
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(workflowParams)
                });
                
                if (!response.ok) {
                    throw new Error(`API请求失败: ${response.status}`);
                }
                
                const result = await response.json();
                console.log('原始API响应:', JSON.parse(JSON.stringify(result)));
                
                // 保存到essays表
                const timestamp = new Date().toISOString();
                console.log('解析后的反馈数据:', result.data);
                const { error } = await supabase
                    .from('essays')
                    .insert({
                        question_id: questionId,
                        user_id: user.id,
                        title: '雅思作文训练',
                        content: content,
                        ai_feedback: result.data,
                        created_at: timestamp,
                        updated_at: timestamp
                    });
                
                if (error) throw error;
                
                message.success('作文批改完成！');
                history.push('/'); // 假设有一个历史记录页面
            } catch (apiError) {
                console.error('API Error:', apiError);
                message.error(`API调用失败: ${apiError.message}`);
                throw apiError;
            }
        } catch (error) {
            message.error(`提交失败: ${error.message}`);
            console.error('Submission Error:', error);
        } finally {
            setSubmitting(false);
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
            loadingTip={
                <div className="flex items-center gap-2">
                    <Progress
                        type="circle"
                        percent={50}
                        width={20}
                        showInfo={false}
                        strokeColor="#1890ff"
                    />
                    <span>正在自动保存...</span>
                </div>
            }
            header={{
                style: {
                    background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
                    borderRadius: 12,
                    marginBottom: 24
                }
            }}
        >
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
                            dangerouslySetInnerHTML={{ __html: question?.safeContent }}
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
        </PageContainer>
    );
};
