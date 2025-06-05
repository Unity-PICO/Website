import { Footer, Question, SelectLang, AvatarDropdown, AvatarName } from '@/components';
import CozeWebChat from '@/components/CozeWebChat';
import { LinkOutlined } from '@ant-design/icons';
import type { Settings as LayoutSettings } from '@ant-design/pro-components';
import { SettingDrawer } from '@ant-design/pro-components';
import type { RunTimeLayoutConfig } from '@umijs/max';
import { history, Link } from '@umijs/max';
import defaultSettings from '../config/defaultSettings';
import { errorConfig } from './requestErrorConfig';
import { currentUser as queryCurrentUser } from '@/services/ant-design-pro/api';
import React from 'react';
import supabase from '@/supabaseClient'
const isDev = process.env.NODE_ENV === 'development';
const loginPath = '/user/login';

/**
 * @see  https://umijs.org/zh-CN/plugins/plugin-initial-state
 * */
export async function getInitialState(): Promise<{
  currentUser?: API.CurrentUser;
  settings?: Partial<LayoutSettings>;
  fetchUserInfo?: () => Promise<API.CurrentUser | undefined>;
}> {
  // 创建与 Supabase 兼容的用户信息查询方法
  const fetchUserInfo = async (): Promise<API.CurrentUser | undefined> => {
    try {
      // 使用 Supabase 获取用户信息
      const { data: { user }, error } = await supabase.auth.getUser();

      // 处理认证错误（如 token 失效）
      if (error || !user) {
        throw new Error('用户未认证');
      }

      // 从users表中获取用户名
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('username')
        .eq('id', user.id)
        .single();

      // 映射 Supabase 用户数据到系统格式
      const currentUser: API.CurrentUser = {
        id: user.id,
        name: userData?.username || user.email?.split('@')[0] || '匿名用户',
        avatar: user.user_metadata?.avatar || defaultSettings.logo,
        email: user.email,
        // 扩展其他业务字段...
      };

      return currentUser;
    } catch (error) {
      // 清除无效会话并跳转登录
      await supabase.auth.signOut();
      history.push(loginPath);
      return undefined;
    }
  };

  // 非登录页面执行初始化检查
  if (history.location.pathname !== loginPath) {
    try {
      const currentUser = await fetchUserInfo();
      return {
        currentUser,
        settings: { ...defaultSettings }, // 保持配置隔离性
        fetchUserInfo,
      };
    } catch (error) {
      console.error('初始化状态失败:', error);
    }
  }

  return {
    settings: { ...defaultSettings },
    fetchUserInfo,
  };
}

// ProLayout 支持的api https://procomponents.ant.design/components/layout
export const layout: RunTimeLayoutConfig = ({ initialState, setInitialState }) => {
  return {
    // actionsRender: () => [<Question key="doc" />, <SelectLang key="SelectLang" />],
    avatarProps: {
      src: initialState?.currentUser?.avatar,
      title: <AvatarName />,
      render: (_, avatarChildren) => {
        return <AvatarDropdown>{avatarChildren}</AvatarDropdown>;
      },
    },
    // waterMarkProps: {
    //   content: initialState?.currentUser?.name,
    // },
    footerRender: () => <Footer />,
    onPageChange: () => {
      const { location } = history;
      // 如果没有登录，重定向到 login
      if (!initialState?.currentUser && location.pathname !== loginPath) {
        history.push(loginPath);
      }
    },
    bgLayoutImgList: [
      {
        src: 'https://mdn.alipayobjects.com/yuyan_qk0oxh/afts/img/D2LWSqNny4sAAAAAAAAAAAAAFl94AQBr',
        left: 85,
        bottom: 100,
        height: '303px',
      },
      {
        src: 'https://mdn.alipayobjects.com/yuyan_qk0oxh/afts/img/C2TWRpJpiC0AAAAAAAAAAAAAFl94AQBr',
        bottom: -68,
        right: -45,
        height: '303px',
      },
      {
        src: 'https://mdn.alipayobjects.com/yuyan_qk0oxh/afts/img/F6vSTbj8KpYAAAAAAAAAAAAAFl94AQBr',
        bottom: 0,
        left: 0,
        width: '331px',
      },
    ],
    // links: isDev
    //   ? [
    //       <Link key="openapi" to="/umi/plugin/openapi" target="_blank">
    //         <LinkOutlined />
    //         <span>OpenAPI 文档</span>
    //       </Link>,
    //     ]
    //   : [],
    menuHeaderRender: undefined,
    // 自定义 403 页面
    // unAccessible: <div>unAccessible</div>,
    // 增加一个 loading 的状态
    childrenRender: (children) => {
      // if (initialState?.loading) return <PageLoading />;
      return (
        <>
          {children}
          {isDev && (
            <SettingDrawer
              disableUrlParams
              enableDarkTheme
              settings={initialState?.settings}
              onSettingChange={(settings) => {
                setInitialState((preInitialState) => ({
                  ...preInitialState,
                  settings,
                }));
              }}
            />
          )}
        </>
      );
    },
    ...initialState?.settings,
  };
};

/**
 * @name request 配置，可以配置错误处理
 * 它基于 axios 和 ahooks 的 useRequest 提供了一套统一的网络请求和错误处理方案。
 * @doc https://umijs.org/docs/max/request#配置
 */
export const request = {
  ...errorConfig,
};

export function rootContainer(container: React.ReactNode) {
  return (
    <>
      {container}
      <CozeWebChat />
    </>
  );
}