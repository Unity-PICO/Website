import { createClient } from '@supabase/supabase-js';

// Supabase 配置
const SUPABASE_CONFIG = {
  // 生产环境配置
  production: {
    url: 'https://wulingshu.cn:1662',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzQ4NjIwODAwLCJleHAiOjE5MDYzODcyMDB9.lQkfm2ZYNsDUul8fL4bEzoOaOEk5VTsOeLus_RiyUBw'
  },
  // 开发环境配置
  development: {
    url: process.env.SUPABASE_URL || 'https://wulingshu.cn:1662',
    anonKey: process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzQ4NjIwODAwLCJleHAiOjE5MDYzODcyMDB9.lQkfm2ZYNsDUul8fL4bEzoOaOEk5VTsOeLus_RiyUBw'
  }
};

// 根据环境选择配置
const env = process.env.NODE_ENV || 'production';
const config = SUPABASE_CONFIG[env as keyof typeof SUPABASE_CONFIG] || SUPABASE_CONFIG.production;

// 创建 Supabase 客户端实例
const supabase = createClient(config.url, config.anonKey, {
  auth: {
    // 自动刷新token
    autoRefreshToken: true,
    // 持久化session
    persistSession: true,
    // 检测session变化
    detectSessionInUrl: true,
    // 存储配置
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  },
  // 全局配置
  global: {
    headers: {
      'X-Client-Info': 'hit-coze-website'
    }
  }
});

// 导出配置和客户端
export { SUPABASE_CONFIG };
export default supabase;

// 导出类型定义
export type SupabaseClient = typeof supabase;