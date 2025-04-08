import { useRef, useState } from 'react';
import {
  EventNames,
  RealtimeAPIError,
  RealtimeClient,
  RealtimeError,
  RealtimeUtils,
} from '@coze/realtime-api';
import { Row, Col, Button, Space, List, message, Card } from 'antd';
import { CozeAPI, COZE_CN_BASE_URL, ChatEventType } from '@coze/api';
import { useTokenWithPat } from '@/hook';
import {AudioMutedOutlined, AudioOutlined, DisconnectOutlined,
  LaptopOutlined,
  LoadingOutlined, MessageOutlined, MutedOutlined, NotificationOutlined, RobotOutlined,
  SoundOutlined,
  StopOutlined, UserOutlined, VideoCameraAddOutlined,
  VideoCameraOutlined} from "@ant-design/icons";

const botId = process.env.CHATBOT_SPEAKING_ID;

function SpeakingPractice() {
  const clientRef = useRef<RealtimeClient | null>(null);
  // 实时语音回复消息列表
  const [messageList, setMessageList] = useState<string[]>([]);
  // 是否正在连接
  const [isConnecting, setIsConnecting] = useState(false);
  // 是否已连接
  const [isConnected, setIsConnected] = useState(false);
  // 是否开启麦克风
  const [audioEnabled, setAudioEnabled] = useState(true);
  // 是否支持视频
  const [isSupportVideo, setIsSupportVideo] = useState(false);

  const { getToken } = useTokenWithPat();
  // const { getToken } = useTokenWithDevice();
  // const { getToken } = useTokenWithJWT();
  // const { getToken } = useTokenWithPKCE();
  // const { getToken } = useTokenWithWeb();
  async function getVoices() {
    const api = new CozeAPI({
      token: getToken,
      baseURL: COZE_CN_BASE_URL,
      allowPersonalAccessTokenInBrowser: true,
    });

    const voices = await api.audio.voices.list();
    return voices.voice_list;
  }

  async function initClient() {
    const permission = await RealtimeUtils.checkDevicePermission(true);
    if (!permission.audio) {
      throw new Error('需要麦克风访问权限');
    }
    // 记录是否支持视频
    setIsSupportVideo(permission.video);

    // 获取可用音色列表(可选)
    const voices = await getVoices();

    const client = new RealtimeClient({
      accessToken: getToken,
      botId,
      connectorId: '1024',
      voiceId: voices.length > 0 ? voices[0].voice_id : undefined,
      allowPersonalAccessTokenInBrowser: true, // 可选：允许在浏览器中使用个人访问令牌
      debug: true,
      videoConfig: permission.video
        ? {
            renderDom: 'local-player',
          }
        : undefined,
    });

    clientRef.current = client;

    handleMessageEvent();
  }

  const handleMessageEvent = async () => {
    let lastEvent: any;

    clientRef.current?.on(EventNames.ALL_SERVER, (eventName, event: any) => {
      if (
        event.event_type !== ChatEventType.CONVERSATION_MESSAGE_DELTA &&
        event.event_type !== ChatEventType.CONVERSATION_MESSAGE_COMPLETED
      ) {
        return;
      }
      const content = event.data.content;
      setMessageList(prev => {
        // 如果上一个事件是增量更新，则附加到最后一条消息
        if (
          lastEvent?.event_type === ChatEventType.CONVERSATION_MESSAGE_DELTA
        ) {
          return [...prev.slice(0, -1), prev[prev.length - 1] + content];
        }
        // 否则添加新消息
        if (event.event_type === ChatEventType.CONVERSATION_MESSAGE_DELTA) {
          return [...prev, content];
        }
        return prev;
      });
      lastEvent = event;
    });
  };

  const handleConnect = async () => {
    try {
      if (!clientRef.current) {
        await initClient();
      }
      await clientRef.current?.connect();
      setIsConnected(true);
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

  const handleInterrupt = () => {
    try {
      clientRef.current?.interrupt();
    } catch (error) {
      message.error('打断失败：' + error);
    }
  };

  const handleDisconnect = () => {
    try {
      clientRef.current?.disconnect();
      clientRef.current?.clearEventHandlers();
      clientRef.current = null;
      setIsConnected(false);
    } catch (error) {
      message.error('断开失败：' + error);
    }
  };

  const toggleMicrophone = async () => {
    try {
      await clientRef.current?.setAudioEnable(!audioEnabled);
      setAudioEnabled(!audioEnabled);
    } catch (error) {
      message.error('切换麦克风状态失败：' + error);
    }
  };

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
          {isConnecting ? <LoadingOutlined spin /> : '开始口语练习'}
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
          icon={audioEnabled ? <SoundOutlined /> : <MutedOutlined />}
          disabled={!isConnected}
          onClick={toggleMicrophone}
          style={{
            minWidth: 140,
            height: 48,
            fontSize: 16,
            borderRadius: 8
          }}
        >
          {audioEnabled ? '关闭麦克风' : '开启麦克风'}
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
            height: 'calc(80vh - 200px)',
            minHeight: 480
          }}
          style={{
            borderRadius: 12,
            boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
          }}
        >
          <div style={{
            width: '100%',
            height: '100%',
            backgroundColor: '#000',
            borderRadius: 8,
            overflow: 'hidden',
            position: 'relative'
          }}>
            {isSupportVideo ? (
              <div
                id="local-player"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain'
                }}
              />
            ) : (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                color: '#fff',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
              }}>
                <LaptopOutlined style={{ fontSize: 64, marginBottom: 16 }} />
                <div style={{ fontSize: 18 }}>视频功能初始化中...</div>
                <div style={{ fontSize: 14, marginTop: 8 }}>请允许浏览器访问摄像头权限</div>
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
            minHeight: 480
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
              padding: '16px 0'
            }}
            renderItem={(message, index) => (
              <List.Item
                key={message.id || index}
                style={{
                  padding: '16px 24px',
                  margin: '0 16px 12px',
                  borderRadius: 8,
                  backgroundColor: '#fff',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.05)',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  cursor: 'pointer',
                  ':hover': {
                    transform: 'translateY(-2px)',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                  }
                }}
              >
                <Space align="start" size={16}>
                  <div style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    backgroundColor: index % 2 ? '#1890ff' : '#52c41a',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    {index % 2 ? (
                      <UserOutlined style={{ color: '#fff', fontSize: 16 }} />
                    ) : (
                      <RobotOutlined style={{ color: '#fff', fontSize: 16 }} />
                    )}
                  </div>
                  <div style={{
                    flex: 1,
                    color: '#333',
                    lineHeight: 1.6,
                    fontSize: 15,
                    whiteSpace: 'pre-wrap'
                  }}>
                    {message.content}
                    <div style={{
                      marginTop: 8,
                      color: '#666',
                      fontSize: 12,
                      display: 'flex',
                      justifyContent: 'space-between'
                    }}>
                      <span>{message.time || '刚刚'}</span>
                      <span>{message.duration || '0s'}</span>
                    </div>
                  </div>
                </Space>
              </List.Item>
            )}
          />
        </Card>
      </Col>
    </Row>
  </div>
);

}

export default SpeakingPractice;
