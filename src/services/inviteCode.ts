import supabase from '@/supabaseClient';

export interface InviteCode {
  id: string;
  code: string;
  description?: string;
  is_single_use: boolean;
  max_uses?: number;
  current_uses: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  expires_at?: string;
  created_by?: string;
}

export interface InviteCodeStats {
  total: number;
  active: number;
  totalUsed: number;
}

export interface InviteCodeUsage {
  id: string;
  invite_code_id: string;
  user_id: string;
  used_at: string;
  user_email: string;
}

/**
 * 验证邀请码
 * @param code 邀请码
 * @returns 验证结果
 */
export const validateInviteCode = async (code: string) => {
  try {
    // 验证邀请码
    const { data, error } = await supabase
      .from('invite_codes')
      .select('*')
      .eq('code', code)
      .eq('is_active', true)
      .single();

    if (error || !data) {
      return { valid: false, message: '邀请码不存在或已失效' };
    }

    // 检查是否过期
    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      return { valid: false, message: '邀请码已过期' };
    }

    // 检查使用次数限制
    if (data.max_uses && data.current_uses >= data.max_uses) {
      return { valid: false, message: '邀请码使用次数已达上限' };
    }

    return { valid: true, data };
  } catch (error) {
    console.error('验证邀请码失败:', error);
    return { valid: false, message: '验证邀请码时发生错误' };
  }
};

/**
 * 记录邀请码使用
 * @param inviteCodeId 邀请码ID
 * @param userId 用户ID
 * @param userEmail 用户邮箱
 */
export const recordInviteCodeUsage = async (
  inviteCodeId: string,
  userId: string,
  userEmail: string
) => {
  try {
    // 插入使用记录
    const { error: insertError } = await supabase
      .from('invite_code_usage')
      .insert({
        invite_code_id: inviteCodeId,
        user_id: userId,
        user_email: userEmail,
      });

    if (insertError) throw insertError;

    // 更新邀请码使用次数
    const { error: updateError } = await supabase.rpc('increment_invite_code_usage', {
      invite_code_id: inviteCodeId,
    });

    if (updateError) {
      // 如果RPC函数不存在，使用普通的更新方式
      const { data: currentData, error: fetchError } = await supabase
        .from('invite_codes')
        .select('current_uses')
        .eq('id', inviteCodeId)
        .single();

      if (fetchError) throw fetchError;

      const { error: manualUpdateError } = await supabase
        .from('invite_codes')
        .update({ current_uses: currentData.current_uses + 1 })
        .eq('id', inviteCodeId);

      if (manualUpdateError) throw manualUpdateError;
    }

    return { success: true };
  } catch (error) {
    console.error('记录邀请码使用失败:', error);
    return { success: false, error };
  }
};

/**
 * 获取邀请码列表
 * @param params 查询参数
 */
export const getInviteCodes = async (params?: {
  page?: number;
  pageSize?: number;
  search?: string;
}) => {
  try {
    let query = supabase
      .from('invite_codes')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (params?.search) {
      query = query.or(`code.ilike.%${params.search}%,description.ilike.%${params.search}%`);
    }

    if (params?.page && params?.pageSize) {
      const from = (params.page - 1) * params.pageSize;
      const to = from + params.pageSize - 1;
      query = query.range(from, to);
    }

    const { data, error, count } = await query;

    if (error) throw error;

    return {
      success: true,
      data: data || [],
      total: count || 0,
    };
  } catch (error) {
    console.error('获取邀请码列表失败:', error);
    return {
      success: false,
      data: [],
      total: 0,
      error,
    };
  }
};

/**
 * 创建邀请码
 * @param inviteCode 邀请码数据
 */
export const createInviteCode = async (inviteCode: Omit<InviteCode, 'id' | 'created_at' | 'updated_at' | 'current_uses'>) => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    
    const { data, error } = await supabase
      .from('invite_codes')
      .insert({
        ...inviteCode,
        created_by: user?.id,
        current_uses: 0,
      })
      .select()
      .single();

    if (error) throw error;

    return { success: true, data };
  } catch (error) {
    console.error('创建邀请码失败:', error);
    return { success: false, error };
  }
};

/**
 * 更新邀请码
 * @param id 邀请码ID
 * @param updates 更新数据
 */
export const updateInviteCode = async (
  id: string,
  updates: Partial<Omit<InviteCode, 'id' | 'created_at' | 'updated_at' | 'current_uses'>>
) => {
  try {
    const { data, error } = await supabase
      .from('invite_codes')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    return { success: true, data };
  } catch (error) {
    console.error('更新邀请码失败:', error);
    return { success: false, error };
  }
};

/**
 * 删除邀请码
 * @param id 邀请码ID
 */
export const deleteInviteCode = async (id: string) => {
  try {
    const { error } = await supabase
      .from('invite_codes')
      .delete()
      .eq('id', id);

    if (error) throw error;

    return { success: true };
  } catch (error) {
    console.error('删除邀请码失败:', error);
    return { success: false, error };
  }
};

/**
 * 获取邀请码使用记录
 * @param inviteCodeId 邀请码ID
 */
export const getInviteCodeUsage = async (inviteCodeId: string) => {
  try {
    const { data, error } = await supabase
      .from('invite_code_usage')
      .select('*')
      .eq('invite_code_id', inviteCodeId)
      .order('used_at', { ascending: false });

    if (error) throw error;

    return { success: true, data: data || [] };
  } catch (error) {
    console.error('获取邀请码使用记录失败:', error);
    return { success: false, data: [], error };
  }
};

/**
 * 获取邀请码统计信息
 */
export const getInviteCodeStats = async () => {
  try {
    const { data, error } = await supabase
      .from('invite_codes')
      .select('*');

    if (error) throw error;

    const now = new Date();
    const stats = {
      total: data.length,
      active: data.filter(item => 
        item.is_active && 
        (!item.expires_at || new Date(item.expires_at) > now) &&
        (!item.max_uses || item.current_uses < item.max_uses)
      ).length,
      expired: data.filter(item => 
        item.expires_at && new Date(item.expires_at) <= now
      ).length,
      used_up: data.filter(item => 
        item.max_uses && item.current_uses >= item.max_uses
      ).length,
    };

    return { success: true, data: stats };
  } catch (error) {
    console.error('获取邀请码统计失败:', error);
    return { success: false, data: null, error };
  }
};

/**
 * 生成随机邀请码
 * @param length 邀请码长度，默认8位
 */
export const generateInviteCode = (length: number = 8): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};