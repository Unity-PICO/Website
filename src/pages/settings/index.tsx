import React, { useState, useEffect } from 'react';
import { Layout, Form, Input, Button, Card, Row, Col, Typography,message } from 'antd';
import { UserOutlined, NumberOutlined } from '@ant-design/icons';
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
      const { target_words, target_minutes } = values;
      if (userid) {
        // 更新用户设置
        const { error: settingsError } = await supabase
         .from('user_settings')
         .upsert([{ user_id: userid, target_words, target_minutes }]);

        if (settingsError) {
          console.error('更新用户设置失败:', settingsError);
          message.error(intl.formatMessage({ id:'settings.updateSettings.failed' }));
        } else {
          setUserSettings({
            target_words,
            target_minutes,
          });
        }

        // 更新用户名
        const { error: userError } = await supabase
         .from('users')
         .update({ username: values.username })
         .eq('id', userid);

        if (userError) {
          console.error('更新用户名失败:', userError);
          message.error(intl.formatMessage({ id:'更新失败' }));
        } else {
          setUsername(values.username);
        }

        message.success(intl.formatMessage({ id:'更新成功' }));
      }
    } catch (err) {
      console.error('发生错误:', err);
      message.error(intl.formatMessage({ id:'更新失败' }));
    }
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Content style={{ padding: '24px', maxWidth: 800, margin: '0 auto' }}>
        <Card
          title={
            <Title level={3} style={{ margin: 0 }}>
              用户设置
            </Title>
          }
          bordered={false}
          headStyle={{ borderBottom: 'none' }}
        >
          <Form
            form={form}
            layout="vertical"
            initialValues={{
              username,
              target_words: userSettings.target_words,
              target_minutes: userSettings.target_minutes,
            }}
            onFinish={onFinish}
          >
            <Form.Item
              name="username"
              label="用户名"
              rules={[{ required: true, message: '请输入您的用户名' }]}
            >
              <Input
                prefix={<UserOutlined />}
                placeholder="请输入用户名"
                style={{ width: '100%' }}
              />
            </Form.Item>
            <Text strong style={{ display: 'block', marginBottom: 24 }}>
              每日学习目标设置
            </Text>
            <Row gutter={24}>
              <Col span={12}>
                <Form.Item
                  name="target_words"
                  label="目标单词数"
                  rules={[{ required: true, message: '请输入目标字数' }]}
                >
                  <Input
                    type="number"
                    prefix={<NumberOutlined />}
                    placeholder="例如：500"
                    style={{ width: '100%' }}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  name="target_minutes"
                  label="目标时间（分钟）"
                  rules={[{ required: true, message: '请输入目标时间' }]}
                >
                  <Input
                    type="number"
                    prefix={<NumberOutlined />}
                    placeholder="例如：30"
                    style={{ width: '100%' }}
                  />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item style={{ marginTop: 32 }}>
              <Button
                type="primary"
                htmlType="submit"
                size="large"
                style={{ width: 150 }}
              >
                保存设置
              </Button>
            </Form.Item>
          </Form>
        </Card>
      </Content>
    </Layout>
  );
};

export default Settings;
