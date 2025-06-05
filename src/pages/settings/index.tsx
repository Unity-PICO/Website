import React, { useState, useEffect } from 'react';
import { Layout, Form, Input, Button, Card, Row, Col, Typography, message, Space, Divider } from 'antd';
import { UserOutlined, NumberOutlined, SettingOutlined, BookOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { useIntl } from 'umi';
import supabase from '@/supabaseClient';
const { Content } = Layout;
const { Title, Text } = Typography;
const Settings = () => {
  const intl = useIntl();
  const [form] = Form.useForm();
  const [userSettings, setUserSettings] = useState({
    target_words: 0,
    target_minutes: 0,
  });
  const [username, setUsername] = useState('');
  const [userid, setUserid] = useState(null);


  useEffect(() => {
    const fetchUserSettings = async () => {
      try {
        const { data: session } = await supabase.auth.getSession();
        if (session?.session) {
          const userId = session.session.user.id;
          setUserid(userId);

          // 获取用户设置
          const { data: settingsData, error: settingsError } = await supabase
           .from('user_settings')
           .select('target_words, target_minutes')
           .eq('user_id', userId)
           .single();

          if (settingsError) {
            if (settingsError.status === 406) {
              // 如果没有找到设置记录，初始化设置
              setUserSettings({
                target_words: 0,
                target_minutes: 0,
              });
            } else {
              console.error('获取用户设置失败:', settingsError);
            }
          } else {
            setUserSettings({
              target_words: settingsData.target_words,
              target_minutes: settingsData.target_minutes,
            });
          }

          // 获取用户名
          const { data: userData, error: userError } = await supabase
           .from('users')
           .select('username')
           .eq('id', userId)
           .single();

          if (userError) {
            console.error('获取用户名失败:', userError);
            message.error(intl.formatMessage({ id:'settings.fetchUsername.failed' }));
          } else {
            setUsername(userData.username);
          }
        }
      } catch (err) {
        console.error('发生错误:', err);
        message.error(intl.formatMessage({ id:'settings.general.error' }));
      }
    };

    fetchUserSettings();
  }, [intl]);

  const onFinish = async values => {
    try {
      if (userid) {
        let hasUpdates = false;
        
        // 只有填写了用户名才更新
        if (values.username && values.username.trim() !== '') {
          const { error: userError } = await supabase
           .from('users')
           .update({ username: values.username.trim() })
           .eq('id', userid);

          if (userError) {
            console.error('更新用户名失败:', userError);
            message.error('更新用户名失败');
            return;
          } else {
            setUsername(values.username.trim());
            hasUpdates = true;
          }
        }

        // 只有填写了学习目标才更新
        const updateData = {};
        if (values.target_words !== undefined && values.target_words !== null && values.target_words !== '') {
          updateData.target_words = parseInt(values.target_words);
        }
        if (values.target_minutes !== undefined && values.target_minutes !== null && values.target_minutes !== '') {
          updateData.target_minutes = parseInt(values.target_minutes);
        }

        if (Object.keys(updateData).length > 0) {
          // 先获取当前设置
          const { data: currentSettings } = await supabase
            .from('user_settings')
            .select('target_words, target_minutes')
            .eq('user_id', userid)
            .single();

          const finalUpdateData = {
            user_id: userid,
            target_words: updateData.target_words ?? currentSettings?.target_words ?? userSettings.target_words,
            target_minutes: updateData.target_minutes ?? currentSettings?.target_minutes ?? userSettings.target_minutes,
          };

          const { error: settingsError } = await supabase
           .from('user_settings')
           .upsert([finalUpdateData]);

          if (settingsError) {
            console.error('更新用户设置失败:', settingsError);
            message.error('更新学习目标失败');
            return;
          } else {
            setUserSettings({
              target_words: finalUpdateData.target_words,
              target_minutes: finalUpdateData.target_minutes,
            });
            hasUpdates = true;
          }
        }

        if (hasUpdates) {
          message.success('设置更新成功！');
          // 清空表单
          form.resetFields();
        } else {
          message.info('没有需要更新的内容');
        }
      }
    } catch (err) {
      console.error('发生错误:', err);
      message.error('更新失败，请重试');
    }
  };

  return (
    <Layout style={{ 
      minHeight: '100vh', 
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
    }}>
      <Content style={{ 
        padding: '40px 24px', 
        maxWidth: 900, 
        margin: '0 auto' 
      }}>
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <SettingOutlined style={{ fontSize: 48, color: '#fff', marginBottom: 16 }} />
          <Title level={2} style={{ color: '#fff', margin: 0 }}>
            个人设置中心
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 16 }}>
            管理您的个人信息和学习目标
          </Text>
        </div>

        <Card
          style={{
            borderRadius: 16,
            boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
            border: 'none'
          }}
          bodyStyle={{ padding: '40px' }}
        >
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            {/* 当前设置显示 */}
            <div style={{ 
              background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
              padding: '24px',
              borderRadius: '12px',
              marginBottom: '24px'
            }}>
              <Title level={4} style={{ margin: '0 0 16px 0', color: '#1890ff' }}>
                <UserOutlined style={{ marginRight: 8 }} />
                当前设置
              </Title>
              <Row gutter={24}>
                <Col span={8}>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#1890ff' }}>
                      {username || '未设置'}
                    </div>
                    <div style={{ color: '#666', marginTop: '4px' }}>用户名</div>
                  </div>
                </Col>
                <Col span={8}>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#52c41a' }}>
                      {userSettings.target_words || 0}
                    </div>
                    <div style={{ color: '#666', marginTop: '4px' }}>目标单词数</div>
                  </div>
                </Col>
                <Col span={8}>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#fa8c16' }}>
                      {userSettings.target_minutes || 0}
                    </div>
                    <div style={{ color: '#666', marginTop: '4px' }}>目标时间(分钟)</div>
                  </div>
                </Col>
              </Row>
            </div>

            <Divider>
              <Text strong style={{ color: '#1890ff' }}>更新设置</Text>
            </Divider>

            <Form
              form={form}
              layout="vertical"
              onFinish={onFinish}
              size="large"
            >
              {/* 用户名设置 */}
              <Card 
                size="small" 
                title={
                  <Space>
                    <UserOutlined style={{ color: '#1890ff' }} />
                    <span>用户名设置</span>
                  </Space>
                }
                style={{ marginBottom: 24, borderRadius: 8 }}
                headStyle={{ background: '#f8f9ff', borderRadius: '8px 8px 0 0' }}
              >
                <Form.Item
                  name="username"
                  label="新用户名"
                  extra="留空则不修改当前用户名"
                >
                  <Input
                    prefix={<UserOutlined />}
                    placeholder={`当前用户名：${username || '未设置'}`}
                    style={{ borderRadius: 8 }}
                  />
                </Form.Item>
              </Card>

              {/* 学习目标设置 */}
              <Card 
                size="small" 
                title={
                  <Space>
                    <BookOutlined style={{ color: '#52c41a' }} />
                    <span>学习目标设置</span>
                  </Space>
                }
                style={{ marginBottom: 32, borderRadius: 8 }}
                headStyle={{ background: '#f6ffed', borderRadius: '8px 8px 0 0' }}
              >
                <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
                  设置您的每日学习目标，留空的项目将保持当前设置不变
                </Text>
                <Row gutter={24}>
                  <Col span={12}>
                    <Form.Item
                      name="target_words"
                      label="目标单词数"
                      extra="留空则不修改"
                    >
                      <Input
                        type="number"
                        prefix={<NumberOutlined />}
                        placeholder={`当前：${userSettings.target_words || 0} 个`}
                        style={{ borderRadius: 8 }}
                        min={0}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item
                      name="target_minutes"
                      label="目标时间（分钟）"
                      extra="留空则不修改"
                    >
                      <Input
                        type="number"
                        prefix={<ClockCircleOutlined />}
                        placeholder={`当前：${userSettings.target_minutes || 0} 分钟`}
                        style={{ borderRadius: 8 }}
                        min={0}
                      />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>

              <Form.Item style={{ textAlign: 'center', marginTop: 32 }}>
                <Space size="large">
                  <Button
                    size="large"
                    onClick={() => form.resetFields()}
                    style={{ 
                      borderRadius: 8,
                      minWidth: 120
                    }}
                  >
                    重置
                  </Button>
                  <Button
                    type="primary"
                    htmlType="submit"
                    size="large"
                    style={{ 
                      borderRadius: 8,
                      minWidth: 120,
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      border: 'none'
                    }}
                  >
                    保存设置
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </Space>
        </Card>
      </Content>
    </Layout>
  );
};

export default Settings;
