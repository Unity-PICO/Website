import supabase from '@/supabaseClient'; // 确保已初始化

/**
 * 动态权限校验函数（支持异步）
 * 通过实时查询 Supabase 权限表实现管理员校验
 */
export default async function access(initialState: { currentUser?: API.CurrentUser } | undefined) {
  const { currentUser } = initialState ?? {};

  // 如果未登录用户直接返回无权限
  if (!currentUser?.id) {
    return { canAdmin: false };
  }

  try {
    // 实时查询 Supabase 管理员表
    const { data, error } = await supabase
      .from('admin_users')
      .select('id')
      .eq('id', currentUser.id)
      .single();

    // 错误处理
    if (error && error.code !== 'PGRST116') { // 忽略"未找到"错误
      console.error('权限查询失败:', error);
      return { canAdmin: false };
    }

    // 如果找到记录则为管理员
    return {
      canAdmin: !!data
    };

  } catch (err) {
    console.error('权限校验异常:', err);
    return { canAdmin: false };
  }
}
