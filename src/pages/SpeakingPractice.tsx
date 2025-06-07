import { useRef, useState } from 'react';
import { Row, Col, Button, Space, List, message, Card, Modal } from 'antd';
import { useTokenWithPat } from '@/hook';
import { useModel } from 'umi';
import supabase from '@/supabaseClient';
import { getBeijingToday, getBeijingTimestamp } from '../utils/dateUtils';
import {
    AudioMutedOutlined,
    AudioOutlined,
    DisconnectOutlined,
    LaptopOutlined,
    LoadingOutlined,
    MessageOutlined,
    MutedOutlined,
    NotificationOutlined,
    RobotOutlined,
    SoundOutlined,
    StopOutlined,
    UserOutlined,
    VideoCameraAddOutlined,
    VideoCameraOutlined
} from "@ant-design/icons";
import {
    EventNames,
    RealtimeAPIError,
    RealtimeClient,
    RealtimeError,
    RealtimeUtils,
} from '@coze/realtime-api';
import { CozeAPI, COZE_CN_BASE_URL, ChatEventType } from '@coze/api';

// 定义botId
const botId = '7471861030994346021';

// 定义消息接口
interface Message {
    id?: string;
    content: string;
    time?: string;
    duration?: string;
    isAI?: boolean;
}

function SpeakingPractice() {
    const clientRef = useRef<RealtimeClient | null>(null);
    // 视频引用
    const videoRef = useRef<HTMLVideoElement>(null);
    // 实时语音回复消息列表
    const [messageList, setMessageList] = useState<Message[]>([]);
    // 是否正在连接
    const [isConnecting, setIsConnecting] = useState(false);
    // 是否已连接
    const [isConnected, setIsConnected] = useState(false);
    // 是否开启麦克风
    const [audioEnabled, setAudioEnabled] = useState(true);
    // 是否支持视频
    const [isSupportVideo, setIsSupportVideo] = useState(false);
    // 是否显示 AI 总结界面
    const [showAISummary, setShowAISummary] = useState(false);
    // AI 总结数据
    const [aiSummaryData, setAISummaryData] = useState({
        grammarScore: null,
        vocabularyScore: null,
        fluencyScore: null,
        pronunciationScore: null,
        overallSuggestions: ""
    });
    
    // 是否正在获取AI总结
    const [isGettingAISummary, setIsGettingAISummary] = useState(false);

    const { getToken } = useTokenWithPat();
    const { initialState } = useModel('@@initialState');

    // 获取AI总结
    const getAISummary = async (finalChatHistory: any) => {
        try {
            setIsGettingAISummary(true);
            
            // 将聊天记录转换为字符串格式
            const chatContent = finalChatHistory.messages.map((msg: any) => 
                `${msg.role === 'user' ? '用户' : 'AI助手'}: ${msg.content}`
            ).join('\n');
            
            const apiClient = new CozeAPI({
                token: 'pat_72SifA1D2Yt4vdveEhTdRaVuYsMp16FlMLSFyk6YePJnWJnGcpsYiIdBJZnjgEsS',
                baseURL: 'https://api.coze.cn',
                allowPersonalAccessTokenInBrowser: true,
            });
            
            const res = await apiClient.chat.stream({
                bot_id: '7511377867536695307',
                user_id: finalChatHistory.sessionId || 'default_user',
                additional_messages: [
                    {
                        "content_type": "text",
                        "role": "user",
                        "type": "question",
                        "content": chatContent
                    }
                ],
            });
            
            // 处理流式返回数据，只获取第一个conversation.message.completed的消息
            for await (const chunk of res) {
                if (chunk.event === 'conversation.message.completed' && 
                    chunk.data && 
                    chunk.data.role === 'assistant' && 
                    chunk.data.type === 'answer' && 
                    chunk.data.content) {
                    
                    try {
                        // 尝试解析JSON格式的评分数据
                        const summaryData = JSON.parse(chunk.data.content);
                        setAISummaryData({
                            grammarScore: summaryData.grammarScore,
                            vocabularyScore: summaryData.vocabularyScore,
                            fluencyScore: summaryData.fluencyScore,
                            pronunciationScore: summaryData.pronunciationScore,
                            overallSuggestions: summaryData.overallSuggestions || chunk.data.content
                        });
                    } catch (e) {
                        // 如果不是JSON格式，直接使用文本内容
                        setAISummaryData({
                            grammarScore: null,
                            vocabularyScore: null,
                            fluencyScore: null,
                            pronunciationScore: null,
                            overallSuggestions: chunk.data.content
                        });
                    }
                    
                    // 找到第一个符合条件的消息后立即退出循环
                    break;
                }
            }
            
            // 模态框已在handleDisconnect中显示，这里不需要重复设置
            
        } catch (error) {
            console.error('获取AI总结失败:', error);
            message.error('获取AI总结失败，请稍后重试');
            
            // 设置默认错误信息
            setAISummaryData({
                grammarScore: null,
                vocabularyScore: null,
                fluencyScore: null,
                pronunciationScore: null,
                overallSuggestions: '获取AI总结失败，请稍后重试'
            });
        } finally {
            setIsGettingAISummary(false);
        }
    };

    // 获取可用音色列表
    async function getVoices() {
        try {
            const api = new CozeAPI({
                token: 'pat_FfwvOz3YSfmcJ3czKYcDxFKuWjf49BxTAo9rAtkl2lkAAyDHgs2ShVkmZL1K5PTb',
                baseURL: COZE_CN_BASE_URL,
                allowPersonalAccessTokenInBrowser: true,
            });

            const voices = await api.audio.voices.list();
            return voices.voice_list;
        } catch (error) {
            console.error("获取音色失败:", error);
            return [];
        }
    }

    // 初始化客户端
    async function initClient() {
        // 检查设备权限
        const permission = await RealtimeUtils.checkDevicePermission(true);
        if (!permission.audio) {
            throw new Error('需要麦克风访问权限');
        }
        // 记录是否支持视频
        // setIsSupportVideo(permission.video);

        // 获取可用音色列表
        const voices = await getVoices();

        // 创建客户端
        const client = new RealtimeClient({
            accessToken: 'pat_FfwvOz3YSfmcJ3czKYcDxFKuWjf49BxTAo9rAtkl2lkAAyDHgs2ShVkmZL1K5PTb',
            botId,
            connectorId: '1024',
            voiceId: voices.length > 0 ? voices[0].voice_id : undefined,
            allowPersonalAccessTokenInBrowser: true,
            debug: true,
            videoConfig: undefined,
        });

        clientRef.current = client;

        handleMessageEvent();
    }

    // 添加聊天记录状态
    const [chatHistory, setChatHistory] = useState<{
        sessionId: string;
        startTime: string;
        messages: Array<{
            role: 'user' | 'assistant';
            content: string;
        }>;
    }>({ 
        sessionId: Date.now().toString(),
            startTime: getBeijingTimestamp(),
        messages: []
    });

    // 处理消息事件
    const handleMessageEvent = () => {
        let lastEvent: any;

        clientRef.current?.on(EventNames.ALL, (eventName, event: any) => {
            // 只处理消息完成事件
            if (event.event_type !== 'conversation.message.completed') {
                return;
            }
            
            const content = event.data.content;
            // 忽略空内容消息
            if (!content || !content.trim()) {
                return;
            }
            
            // 过滤系统内部消息
            // 1. 检查是否为JSON格式的系统消息
            try {
                const parsed = JSON.parse(content);
                if (parsed.msg_type || parsed.from_module !== undefined) {
                    return; // 跳过系统内部消息
                }
            } catch (e) {
                // 不是JSON格式，继续处理
            }
            
            // 2. 检查是否包含系统消息关键词
            if (content.includes('msg_type') || 
                content.includes('generate_answer_finish') ||
                content.includes('from_module') ||
                content.startsWith('{') && content.endsWith('}')) {
                return; // 跳过可能的系统消息
            }
            
            // 根据角色判断消息来源
            const isAI = event.data.role === 'assistant';
            const isUser = event.data.role === 'user';
            
            // 只处理用户消息和AI助手消息
            if (!isAI && !isUser) {
                return;
            }
            
            const messageId = event.data.id || Date.now().toString();
            
            // 添加到聊天记录（只保留role和content）
            setChatHistory(prev => ({
                ...prev,
                messages: [...prev.messages, {
                    role: isUser ? 'user' : 'assistant',
                    content: content
                }]
            }));
            
            setMessageList(prev => {
                return [...prev, {
                    id: messageId,
                    content: content,
                    time: '刚刚',
                    isAI: isAI
                }];
            });
            
            // 当AI回复结束时，重新播放视频
            if (isAI && videoRef.current) {
                videoRef.current.currentTime = 0;
                videoRef.current.play().catch(e => console.error('视频播放失败', e));
            }
        });
    };

    // 处理连接
    const handleConnect = async () => {
        try {
            if (!clientRef.current) {
                await initClient();
            }
            await clientRef.current?.connect();
            setIsConnected(true);
            message.success('口语练习已成功开始！');
            
            // 连接成功后延迟0.5秒播放视频
            setTimeout(() => {
                if (videoRef.current) {
                    videoRef.current.play().catch(e => console.error('视频播放失败', e));
                }
            }, 1000);
        } catch (error) {
            console.error(error);
            if (error instanceof RealtimeAPIError) {
                switch (error.code) {
                    case RealtimeError.CREATE_ROOM_ERROR:
                        message.error(`创建房间失败: ${error.message}`);
                        break;
                    case RealtimeError.CONNECTION_ERROR:
                        message.error(`加入房间失败: ${error.message}`);
                        break;
                    case RealtimeError.DEVICE_ACCESS_ERROR:
                        message.error(`获取设备失败: ${error.message}`);
                        break;
                    default:
                        message.error(`连接错误: ${error.message}`);
                }
            } else {
                message.error('连接错误：' + error);
            }
        }
    };

    // 处理打断
    const handleInterrupt = () => {
        try {
            clientRef.current?.interrupt();
            message.success('已成功打断AI考官！');
        } catch (error) {
            message.error('打断失败：' + error);
        }
    };

    // 保存学习记录到数据库
    const saveLearningRecord = async (practiceCount: number) => {
        try {
            const userId = initialState?.currentUser?.id;
            if (!userId) {
                console.warn('用户未登录，无法保存学习记录');
                return;
            }

            const today = getBeijingToday();
            
            // 先检查今天是否已有记录
            const { data: existingRecord, error: checkError } = await supabase
                .from('user_learning_records')
                .select('*')
                .eq('user_id', userId)
                .eq('module_type', 'speaking')
                .eq('finish_date', today)
                .single();

            if (checkError && checkError.code !== 'PGRST116') {
                throw checkError;
            }

            if (existingRecord) {
                // 如果今天已有记录，更新activity（累加练习次数）
                const { error: updateError } = await supabase
                    .from('user_learning_records')
                    .update({ 
                        activity: existingRecord.activity + practiceCount
                    })
                    .eq('id', existingRecord.id);

                if (updateError) throw updateError;
                console.log('口语练习记录已更新');
            } else {
                // 如果今天没有记录，创建新记录
                const { error: insertError } = await supabase
                    .from('user_learning_records')
                    .insert([{
                        user_id: userId,
                        module_type: 'speaking',
                        activity: practiceCount,
                        finish_date: today
                    }]);

                if (insertError) throw insertError;
                console.log('口语练习记录已创建');
            }
        } catch (error) {
            console.error('保存学习记录失败:', error);
            // 不显示错误消息给用户，避免影响用户体验
        }
    };

    // 处理断开连接
    const handleDisconnect = async () => {
        try {
            await clientRef.current?.disconnect();
            setIsConnected(false);
            setMessageList([]);
            message.success('口语练习已结束');
            
            // 输出聊天记录到控制台
            const finalChatHistory = {
                ...chatHistory,
                endTime: getBeijingTimestamp(),
                totalMessages: chatHistory.messages.length
            };
            
            console.log('=== 聊天记录 ===');
            console.log(JSON.stringify(finalChatHistory, null, 2));
            
            // 保存学习记录到数据库（以对话轮次数作为练习量）
            const userMessageCount = finalChatHistory.messages.filter(msg => msg.role === 'user').length;
            if (userMessageCount > 0) {
                await saveLearningRecord(userMessageCount);
            }
            
            // 如果有聊天记录，立即显示AI总结模态框并开始加载
            if (finalChatHistory.messages.length > 0) {
                // 立即显示模态框和加载状态
                setShowAISummary(true);
                setIsGettingAISummary(true);
                
                // 然后获取AI总结
                await getAISummary(finalChatHistory);
            }
            
            // 重置聊天记录
            setChatHistory({
                sessionId: Date.now().toString(),
            startTime: getBeijingTimestamp(),
                messages: []
            });
        } catch (error) {
            console.error('断开连接失败:', error);
            message.error('断开连接失败');
        }
    };

    // 切换麦克风状态
    const toggleMicrophone = async () => {
        try {
            await clientRef.current?.setAudioEnable(!audioEnabled);
            setAudioEnabled(!audioEnabled);
            message.success(audioEnabled ? '麦克风已关闭！' : '麦克风已开启！');
        } catch (error) {
            message.error('切换麦克风状态失败：' + error);
        }
    };

    // AI总结模态框
    const AISummaryModal = () => (
        <Modal
            title="本次口语练习 AI 总结"
            open={showAISummary}
            onCancel={() => setShowAISummary(false)}
            onOk={() => setShowAISummary(false)}
            width={700}
            confirmLoading={isGettingAISummary}
            style={{ top: 20 }}
        >
            {isGettingAISummary ? (
                <div style={{ 
                    textAlign: 'center', 
                    padding: '60px 40px',
                    background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
                    borderRadius: '12px',
                    margin: '-24px -24px 24px -24px'
                }}>
                    {/* 主要加载动画 */}
                    <div style={{
                        position: 'relative',
                        display: 'inline-block',
                        marginBottom: 32
                    }}>
                        {/* 外圈旋转动画 */}
                        <div style={{
                            width: 80,
                            height: 80,
                            border: '4px solid #e8f4fd',
                            borderTop: '4px solid #1890ff',
                            borderRadius: '50%',
                            animation: 'spin 1s linear infinite',
                            position: 'relative'
                        }}>
                            {/* 内圈AI图标 */}
                            <div style={{
                                position: 'absolute',
                                top: '50%',
                                left: '50%',
                                transform: 'translate(-50%, -50%)'
                            }}>
                                <RobotOutlined style={{ 
                                    fontSize: 32, 
                                    color: '#1890ff'
                                }} />
                            </div>
                        </div>
                    </div>
                    
                    {/* 标题文字 */}
                    <h3 style={{ 
                        fontSize: 20, 
                        fontWeight: 600, 
                        color: '#1890ff',
                        marginBottom: 12,
                        letterSpacing: '0.5px'
                    }}>
                        AI 智能分析中
                    </h3>
                    
                    {/* 描述文字 */}
                    <p style={{ 
                        fontSize: 16, 
                        color: '#666',
                        marginBottom: 24,
                        lineHeight: 1.6
                    }}>
                        正在分析您的口语表现，生成个性化评分报告...
                    </p>
                    
                    {/* 进度指示器 */}
                    <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: 8
                    }}>
                        {[1, 2, 3, 4].map((item, index) => (
                            <div
                                key={item}
                                style={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: '50%',
                                    backgroundColor: '#1890ff',
                                    animation: `bounce 1.4s ease-in-out ${index * 0.16}s infinite both`
                                }}
                            />
                        ))}
                    </div>
                    
                    {/* 提示文字 */}
                    <p style={{ 
                        fontSize: 14, 
                        color: '#999',
                        marginTop: 20,
                        fontStyle: 'italic'
                    }}>
                        预计需要 10-30 秒，请耐心等待
                    </p>
                </div>
            ) : (
                <>
                    <Card title="评分总结" style={{ marginBottom: 16 }}>
                        {aiSummaryData.grammarScore !== null ? (
                            <>
                                <p>语法得分：{aiSummaryData.grammarScore}</p>
                                <p>词汇得分：{aiSummaryData.vocabularyScore}</p>
                                <p>流利度得分：{aiSummaryData.fluencyScore}</p>
                            </>
                        ) : (
                            <p>暂无评分数据</p>
                        )}
                    </Card>
                    <Card title="总体建议">
                        <p>{aiSummaryData.overallSuggestions || '暂无建议'}</p>
                    </Card>
                </>
            )}
            
            {/* 添加CSS动画样式 */}
             <style jsx>{`
                 @keyframes spin {
                     0% { transform: rotate(0deg); }
                     100% { transform: rotate(360deg); }
                 }
                 
                 @keyframes bounce {
                     0%, 80%, 100% {
                         transform: scale(0);
                     }
                     40% {
                         transform: scale(1);
                     }
                 }
             `}</style>
        </Modal>
    );

    return (
        <div style={{
            padding: '24px 5%',
            minHeight: '100vh',
            backgroundColor: '#f5f5f5',
            boxSizing: 'border-box'
        }}>
            {/* 操作控制区 */}
            <div style={{
                marginBottom: 32,
                padding: 24,
                backgroundColor: '#ffffff',
                borderRadius: 12,
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
            }}>
                <Space
                    direction="horizontal"
                    size="middle"
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        rowGap: 16
                    }}
                >
                    <Button
                        type="primary"
                        size="large"
                        icon={<VideoCameraAddOutlined />}
                        disabled={isConnected || isConnecting}
                        onClick={() => {
                            setIsConnecting(true);
                            handleConnect().finally(() => {
                                setIsConnecting(false);
                            });
                        }}
                        style={{
                            minWidth: 160,
                            height: 48,
                            fontSize: 16,
                            borderRadius: 8
                        }}
                    >
                        {isConnecting? <LoadingOutlined spin /> : '开始口语练习'}
                    </Button>

                    <Button
                        danger
                        size="large"
                        icon={<StopOutlined />}
                        disabled={!isConnected}
                        onClick={handleDisconnect}
                        style={{
                            minWidth: 120,
                            height: 48,
                            fontSize: 16,
                            borderRadius: 8
                        }}
                    >
                        结束口语练习
                    </Button>

                    <Button
                        size="large"
                        icon={audioEnabled? <SoundOutlined /> : <MutedOutlined />}
                        disabled={!isConnected}
                        onClick={toggleMicrophone}
                        style={{
                            minWidth: 140,
                            height: 48,
                            fontSize: 16,
                            borderRadius: 8
                        }}
                    >
                        {audioEnabled? '关闭麦克风' : '开启麦克风'}
                    </Button>

                    <Button
                        size="large"
                        icon={<NotificationOutlined />}
                        disabled={!isConnected}
                        onClick={handleInterrupt}
                        style={{
                            minWidth: 140,
                            height: 48,
                            fontSize: 16,
                            borderRadius: 8
                        }}
                    >
                        打断AI考官
                    </Button>
                </Space>
            </div>

            {/* 主内容区 */}
            <Row gutter={32} style={{ marginBottom: 24 }}>
                {/* 视频展示区 */}
                <Col xs={24} lg={16}>
                    <Card
                        title={<span style={{ fontSize: 18 }}><VideoCameraOutlined /> 实时AI雅思口语交流</span>}
                        headStyle={{
                            padding: '0 24px',
                            height: 64,
                            borderBottom: '2px solid #f0f0f0',
                            borderRadius: '12px 12px 0 0'
                        }}
                        bodyStyle={{
                            padding: 24,
                            minHeight: 480  // 移除固定高度计算
                        }}
                        >
                        <div style={{
                            width: '100%',
                            position: 'relative',
                            paddingTop: '56.25%', // 16:9比例
                            backgroundColor: isConnected ? '#000' : '#000',
                            borderRadius: 8,
                            overflow: 'hidden'
                        }}>
                            {isConnected ? (
                                <video
                                    ref={videoRef}
                                    autoPlay
                                    muted
                                    style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover'
                                    }}
                                    onError={(e) => console.error('视频加载失败', e)}
                                >
                                    <source src="/videos/placeholder.mp4" type="video/mp4" />
                                </video>
                            ) : (
                                <div style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '100%',
                                    height: '100%',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#fff',
                                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                    zIndex: 1
                                }}>
                                    <LaptopOutlined style={{ fontSize: 64, marginBottom: 20 }} />
                                    <div style={{ fontSize: 20, fontWeight: 500, marginBottom: 12 }}>雅思AI口语练习</div>
                                    <div style={{ fontSize: 16, opacity: 0.9 }}>请通过上方按钮进行操控</div>
                                </div>
                            )}
                        </div>
                    </Card>
                </Col>

                {/* 对话记录区 */}
                <Col xs={24} lg={8}>
                    <Card
                        title={<span style={{ fontSize: 18 }}><MessageOutlined /> 对话记录</span>}
                        headStyle={{
                            padding: '0 24px',
                            height: 64,
                            borderBottom: '2px solid #f0f0f0',
                            borderRadius: '12px 12px 0 0'
                        }}
                        bodyStyle={{
                            padding: 0,
                            height: 'calc(80vh - 200px)',
                            minHeight: 480,
                            overflow: 'hidden'
                        }}
                        style={{
                            borderRadius: 12,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
                        }}
                    >
                        <List
                            dataSource={messageList}
                            style={{
                                height: '100%',
                                overflowY: 'auto',
                                padding: '0 16px'
                            }}
                            renderItem={(message, index) => (
                                <List.Item
                                    key={index}
                                    style={{ 
                                        justifyContent: !message.isAI ? 'flex-end' : 'flex-start',
                                        padding: '8px 0'
                                    }}
                                >
                                    <div 
                                        style={{
                                            maxWidth: '80%',
                                            padding: '12px 16px',
                                            borderRadius: !message.isAI ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                                            background: !message.isAI ? '#1890ff' : '#f5f5f5',
                                            color: !message.isAI ? 'white' : 'rgba(0,0,0,.85)',
                                            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                                            transition: 'all 0.3s ease',
                                            transform: 'translateY(0)',
                                            opacity: 1
                                        }}
                                    >
                                        <div style={{ 
                                            fontSize: 12, 
                                            marginBottom: 4,
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 6
                                        }}>
                                            {!message.isAI ? '👤' : '🤖'}
                                            <span style={{ fontWeight: 500 }}>
                                                {!message.isAI ? '用户' : 'AI助手'}
                                            </span>
                                        </div>
                                        <div style={{ lineHeight: 1.6, fontSize: 14 }}>
                                            {message.content}
                                        </div>
                                    </div>
                                </List.Item>
                            )}
                        />
                    </Card>
                </Col>
            </Row>
            <AISummaryModal />
        </div>
    );
}

export default SpeakingPractice;
