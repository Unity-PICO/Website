import { useRef, useState } from 'react';
import { Row, Col, Button, Space, List, message, Card, Modal } from 'antd';
import { useTokenWithPat } from '@/hook';
import supabase from '@/supabaseClient';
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
    // AI 总结模拟数据
    const [aiSummaryData, setAISummaryData] = useState({
        grammarScore: 7.5,
        vocabularyScore: 7.0,
        fluencyScore: 6.5,
        pronunciationScore: 7.0,
        overallSuggestions: "你的语法掌握较好，但在词汇运用上可以更加丰富多样，流利度方面可以注意语速的均匀，发音部分个别单词需要注意重音。"
    });

    const { getToken } = useTokenWithPat();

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

    // 处理消息事件
    const handleMessageEvent = () => {
        let lastEvent: any;

        clientRef.current?.on(EventNames.ALL_SERVER, (eventName, event: any) => {
            if (
                event.event_type !== ChatEventType.CONVERSATION_MESSAGE_DELTA &&
                event.event_type !== ChatEventType.CONVERSATION_MESSAGE_COMPLETED
            ) {
                return;
            }
            
            const content = event.data.content;
            // 忽略空内容消息
            if (!content || !content.trim()) {
                return;
            }
            
            // 根据角色判断消息来源
            const isAI = event.data.role === 'assistant';
            
            setMessageList(prev => {
                if (
                    lastEvent?.event_type === ChatEventType.CONVERSATION_MESSAGE_DELTA
                ) {
                    const lastMessage = prev[prev.length - 1];
                    return [...prev.slice(0, -1), {
                        ...lastMessage,
                        content: lastMessage.content + content
                    }];
                }
                if (event.event_type === ChatEventType.CONVERSATION_MESSAGE_DELTA) {
                    return [...prev, {
                        id: Date.now().toString(),
                        content: content,
                        time: '刚刚',
                        isAI: isAI
                    }];
                }
                return prev;
            });
            lastEvent = event;
            
            // 当AI回复结束时，重新播放视频
            if (event.event_type === ChatEventType.CONVERSATION_MESSAGE_COMPLETED && videoRef.current) {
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

    // 处理断开连接
    const handleDisconnect = async () => {
        try {
            clientRef.current?.disconnect();
            clientRef.current?.clearEventHandlers();
            clientRef.current = null;
            setIsConnected(false);

            // 获取当前用户ID
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                throw new Error('用户未登录');
            }

            // 获取用户最新的口语练习记录
            const { data: latestRecord, error: fetchError } = await supabase
                .from('user_learning_records')
                .select('activity')
                .eq('user_id', user.id)
                .eq('module_type', 'speaking')
                .order('activity', { ascending: false })
                .limit(1);

            if (fetchError) throw fetchError;

            // 计算新的activity值
            const newActivity = latestRecord && latestRecord.length > 0 
                ? (parseInt(latestRecord[0].activity) + 1).toString()
                : '1';

            // 插入新的学习记录
            const { error: insertError } = await supabase
                .from('user_learning_records')
                .insert([
                    {
                        user_id: user.id,
                        module_type: 'speaking',
                        activity: newActivity,
                        finish_date: new Date().toISOString()
                    }
                ]);

            if (insertError) throw insertError;

            message.success('口语练习已成功结束！');
            setShowAISummary(true); // 显示 AI 总结界面
        } catch (error) {
            console.error('断开连接或更新记录失败：', error);
            message.error('断开连接或更新记录失败：' + error);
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
            width={600}
        >
            <Card title="评分总结">
                <p>语法得分：{aiSummaryData.grammarScore}</p>
                <p>词汇得分：{aiSummaryData.vocabularyScore}</p>
                <p>流利度得分：{aiSummaryData.fluencyScore}</p>
                <p>发音得分：{aiSummaryData.pronunciationScore}</p>
            </Card>
            <Card title="总体建议">
                <p>{aiSummaryData.overallSuggestions}</p>
            </Card>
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
