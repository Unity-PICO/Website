import {
  LockOutlined,
  UserOutlined,
  MailOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import {
  LoginForm,
  ProFormText,
} from '@ant-design/pro-components';
import { FormattedMessage, history, SelectLang, useIntl, Helmet } from '@umijs/max';
import { Alert, message, Button } from 'antd';
import Settings from '../../../../config/defaultSettings';
import React, { useState, useRef } from 'react';
import { createStyles } from 'antd-style';
import supabase from '../supabaseClient';
import { validateInviteCode } from '@/services/inviteCode';
import Footer from '@/components/Footer';
import type { ProFormInstance } from '@ant-design/pro-components';

const useStyles = createStyles(({ token }) => {
  return {
    action: {
      marginLeft: '8px',
      color: 'rgba(0, 0, 0, 0.2)',
      fontSize: '24px',
      verticalAlign: 'middle',
      cursor: 'pointer',
      transition: 'color 0.3s',
      '&:hover': {
        color: token.colorPrimaryActive,
      },
    },
    lang: {
      width: 42,
      height: 42,
      lineHeight: '42px',
      position: 'fixed',
      right: 16,
      borderRadius: token.borderRadius,
      ':hover': {
        backgroundColor: token.colorBgTextHover,
      },
    },
    container: {
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      overflow: 'auto',
      backgroundImage:
        "url('https://mdn.alipayobjects.com/yuyan_qk0oxh/afts/img/V-_oS6r-i7wAAAAAAAAAAAAAFl94AQBr')",
      backgroundSize: '100% 100%',
    },
  };
});

const Lang = () => {
  const { styles } = useStyles();

  return (
    <div className={styles.lang} data-lang>
      {SelectLang && <SelectLang />}
    </div>
  );
};

const RegisterMessage: React.FC<{
  content: string;
  type?: 'error' | 'success' | 'warning';
}> = ({ content, type = 'error' }) => {
  return (
    <Alert
      style={{
        marginBottom: 24,
      }}
      message={content}
      type={type}
      showIcon
    />
  );
};

interface RegisterParams {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  inviteCode: string;
}

const Register: React.FC = () => {
  const [registerState, setRegisterState] = useState<{
    status?: 'error' | 'success';
    message?: string;
  }>({});
  const [loading, setLoading] = useState(false);
  const formRef = useRef<ProFormInstance>();
  const { styles } = useStyles();
  const intl = useIntl();



  const handleSubmit = async (values: RegisterParams) => {
    if (values.password !== values.confirmPassword) {
      setRegisterState({
        status: 'error',
        message: '两次输入的密码不一致',
      });
      return;
    }

    setLoading(true);
    
    try {
      
      // 验证邀请码
      const inviteCodeValidation = await validateInviteCode(values.inviteCode);
      
      
      if (!inviteCodeValidation.valid) {
        setRegisterState({
          status: 'error',
          message: inviteCodeValidation.message,
        });
        setLoading(false);
        return;
      }
      
      // 邀请码验证成功，获取角色信息
      const inviteCodeRole = inviteCodeValidation.data!.ROLE;

      // 注册用户
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          emailRedirectTo: undefined
        }
      });

      if (authError) {
        setRegisterState({
          status: 'error',
          message: authError.message || '注册失败，请重试',
        });
        return;
      }

      if (authData.user) {
        // 将用户信息插入到users表中
        const { error: userInsertError } = await supabase
          .from('users')
          .insert({
            id: authData.user.id,
            username: values.username,
            role: inviteCodeRole
          });

        if (userInsertError) {
          setRegisterState({
            status: 'error',
            message: '用户信息保存失败，请重试',
          });
          return;
        }

        setRegisterState({
          status: 'success',
          message: '注册成功！',
        });

        
        // 3秒后跳转到登录页
        setTimeout(() => {
          history.push('/user/login');
        }, 3000);
      }
    } catch (error) {
      setRegisterState({
        status: 'error',
        message: '注册过程中发生错误，请重试',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <Helmet>
        <title>
          注册账户 - {Settings.title}
        </title>
      </Helmet>
      <Lang />
      <div
        style={{
          flex: '1',
          padding: '32px 0',
        }}
      >
        <LoginForm
          formRef={formRef}
          contentStyle={{
            minWidth: 280,
            maxWidth: '75vw',
          }}
          logo={<img alt="logo" src="/logo.svg" />}
          title="HIT-COZE"
          subTitle="注册新账户"
          submitter={false}
          onFinish={async (values) => {
            await handleSubmit(values as RegisterParams);
          }}
        >
          {registerState.status && (
            <RegisterMessage
              content={registerState.message || ''}
              type={registerState.status}
            />
          )}

          <ProFormText
            name="inviteCode"
            fieldProps={{
              size: 'large',
              prefix: <SafetyOutlined />,
            }}
            placeholder="请输入邀请码"
            rules={[
              {
                required: true,
                message: '请输入邀请码！',
              },
            ]}
          />

          <ProFormText
            name="username"
            fieldProps={{
              size: 'large',
              prefix: <UserOutlined />,
            }}
            placeholder="请输入用户名"
            rules={[
              {
                required: true,
                message: '请输入用户名！',
              },
              {
                min: 2,
                message: '用户名至少需要2位！',
              },
              {
                max: 20,
                message: '用户名不能超过20位！',
              },
            ]}
          />

          <ProFormText
            name="email"
            fieldProps={{
              size: 'large',
              prefix: <MailOutlined />,
            }}
            placeholder="请输入邮箱地址"
            rules={[
              {
                required: true,
                message: '请输入邮箱地址！',
              },
              {
                type: 'email',
                message: '邮箱格式不正确！',
              },
            ]}
          />

          <ProFormText.Password
            name="password"
            fieldProps={{
              size: 'large',
              prefix: <LockOutlined />,
            }}
            placeholder="请输入密码（至少6位）"
            rules={[
              {
                required: true,
                message: '请输入密码！',
              },
              {
                min: 6,
                message: '密码至少需要6位！',
              },
            ]}
          />

          <ProFormText.Password
            name="confirmPassword"
            fieldProps={{
              size: 'large',
              prefix: <LockOutlined />,
            }}
            placeholder="请再次输入密码"
            rules={[
              {
                required: true,
                message: '请再次输入密码！',
              },
            ]}
          />

          <Button
            type="primary"
            size="large"
            loading={loading}
            onClick={async () => {
              try {
                const values = await formRef.current?.validateFields();
                if (values) {
                  await handleSubmit(values as RegisterParams);
                }
              } catch (error) {
              }
            }}
            style={{
              width: '100%',
              height: '48px',
              marginBottom: '16px',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              border: 'none',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: '600',
              boxShadow: '0 4px 15px 0 rgba(102, 126, 234, 0.4)',
              transition: 'all 0.3s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 6px 20px 0 rgba(102, 126, 234, 0.6)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 4px 15px 0 rgba(102, 126, 234, 0.4)';
            }}
          >
            {loading ? '注册中...' : '立即注册'}
          </Button>

          <div
            style={{
              marginBottom: 24,
              textAlign: 'center',
            }}
          >
            <span>已有账户？</span>
            <Button
              type="link"
              onClick={() => history.push('/user/login')}
              style={{ padding: 0, marginLeft: 8 }}
            >
              立即登录
            </Button>
          </div>
        </LoginForm>
      </div>
      <Footer />
    </div>
  );
};

export default Register;