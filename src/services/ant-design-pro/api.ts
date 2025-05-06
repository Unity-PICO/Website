// @ts-ignore
/* eslint-disable */
import { request } from '@umijs/max';
import supabase from '@/supabaseClient'

/** 获取当前的用户 GET /api/currentUser */
export async function currentUser() {
  try {
    // 获取当前用户
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error) throw error;

    // 将 Supabase 用户对象映射到原 API.CurrentUser 格式（按需调整）
    return {
      data: {
        id: user?.id,
      } as API.CurrentUser,
    };
  } catch (error) {
    // 统一错误处理
    console.error('Failed to fetch current user:', error);
    return { data: null };
  }
}

/** 退出登录接口 POST /api/login/outLogin */
export async function outLogin() {
  try {
    // 调用 Supabase 的登出方法
    const { error } = await supabase.auth.signOut();

    if (error) {
      throw error; // 抛出错误供调用者处理
    }

    // 返回与原接口兼容的格式（按需调整）
    return {
      success: true,
      message: '登出成功',
    } as Record<string, any>;

  } catch (error) {
    // 统一错误处理
    console.error('登出失败:', error);
    return {
      success: false,
      errorMessage: error.message || '未知错误',
    } as Record<string, any>;
  }
}

/** 登录接口 POST /api/login/account */
export async function login(body: API.LoginParams, options?: { [key: string]: any }) {
  return request<API.LoginResult>('/api/login/account', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  });
}

/** 此处后端没有提供注释 GET /api/notices */
export async function getNotices(options?: { [key: string]: any }) {
  return request<API.NoticeIconList>('/api/notices', {
    method: 'GET',
    ...(options || {}),
  });
}

/** 获取规则列表 GET /api/rule */
export async function rule(
  params: {
    // query
    /** 当前的页码 */
    current?: number;
    /** 页面的容量 */
    pageSize?: number;
  },
  options?: { [key: string]: any },
) {
  return request<API.RuleList>('/api/rule', {
    method: 'GET',
    params: {
      ...params,
    },
    ...(options || {}),
  });
}

/** 更新规则 PUT /api/rule */
export async function updateRule(options?: { [key: string]: any }) {
  return request<API.RuleListItem>('/api/rule', {
    method: 'POST',
    data:{
      method: 'update',
      ...(options || {}),
    }
  });
}

/** 新建规则 POST /api/rule */
export async function addRule(options?: { [key: string]: any }) {
  return request<API.RuleListItem>('/api/rule', {
    method: 'POST',
    data:{
      method: 'post',
      ...(options || {}),
    }
  });
}

/** 删除规则 DELETE /api/rule */
export async function removeRule(options?: { [key: string]: any }) {
  return request<Record<string, any>>('/api/rule', {
    method: 'POST',
    data:{
      method: 'delete',
      ...(options || {}),
    }
  });
}
