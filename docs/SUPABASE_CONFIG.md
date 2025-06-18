# Supabase 配置管理

## 概述

本项目已重构 Supabase 客户端配置，解决了之前存在的多个重复配置文件和 Git 合并冲突问题。

## 新架构

### 统一配置文件
- **主配置**: `src/config/supabase.ts` - 所有 Supabase 配置的唯一来源
- **重定向文件**: 其他目录下的 `supabaseClient.ts` 文件现在都重定向到主配置

### 环境配置
- **开发环境**: 优先使用 `.env.local` 中的环境变量
- **生产环境**: 使用 `src/config/supabase.ts` 中的硬编码配置
- **回退机制**: 如果环境变量不存在，自动使用生产环境配置

## 使用方法

### 开发环境设置
1. 复制 `.env.example` 为 `.env.local`
2. 填入正确的 Supabase URL 和密钥
3. 重启开发服务器

### 导入 Supabase 客户端
```typescript
// 推荐方式 - 从主配置导入
import supabase from '@/config/supabase';

// 或者从任何现有的 supabaseClient 文件导入（它们都重定向到主配置）
import supabase from '@/supabaseClient';
import supabase from '@/pages/supabaseClient';
```

## 配置特性

- **自动 Token 刷新**: 启用自动刷新过期的访问令牌
- **会话持久化**: 会话信息保存在本地存储中
- **URL 会话检测**: 支持从 URL 参数中检测会话
- **本地存储**: 使用 localStorage 存储会话信息

## 迁移说明

如果你的代码中有以下导入：
```typescript
// 这些导入方式仍然有效，但现在都指向统一配置
import supabase from '../supabaseClient';
import supabase from './supabaseClient';
import supabase from '../../services/supabase';
```

无需修改现有代码，所有导入都会自动重定向到统一的配置文件。

## 故障排除

### 常见问题
1. **连接失败**: 检查 `.env.local` 中的 URL 和密钥是否正确
2. **认证问题**: 确保使用的是正确的匿名密钥
3. **环境变量不生效**: 重启开发服务器

### 调试
```typescript
// 检查当前使用的配置
console.log('Supabase URL:', supabase.supabaseUrl);
console.log('Supabase Key:', supabase.supabaseKey);
```

## 安全注意事项

- 永远不要将 `.env.local` 提交到版本控制系统
- 生产环境密钥已在代码中硬编码，确保仓库访问权限正确设置
- 定期轮换 API 密钥