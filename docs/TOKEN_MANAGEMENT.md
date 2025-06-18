# Token 管理系统

## 概述

本项目已重构 API Token 管理系统，解决了之前硬编码 token 分散在各个文件中的问题，现在所有 token 都通过统一的配置系统管理。

## 新架构

### 统一配置中心
- **主配置文件**: `src/config/tokens.ts` - 所有 API token 的统一管理中心
- **环境变量支持**: 支持通过环境变量覆盖默认 token
- **类型安全**: 提供 TypeScript 类型支持和自动补全

### Token 分类

项目中的 token 按功能进行分类管理：

1. **PRIMARY** - 主要 token，用于 Web 聊天等核心功能
2. **WORD_PROCESSING** - 单词处理专用，用于单词导入和同义词辨析
3. **SPEAKING_SCORING** - 口语评分专用，用于口语练习评分
4. **REALTIME_VOICE** - 实时语音交互专用，用于语音对话
5. **GENERAL** - 通用 token，向后兼容旧代码

## 使用方法

### 基础用法

```typescript
import { getCozeToken, createCozeClient } from '@/config/tokens';

// 获取特定类型的 token
const token = getCozeToken('PRIMARY');

// 创建 Coze API 客户端
const client = createCozeClient('WORD_PROCESSING');
```

### 实时客户端

```typescript
import { createRealtimeClient } from '@/config/tokens';

// 创建实时客户端配置
const config = createRealtimeClient(botId, 'REALTIME_VOICE');
const client = new RealtimeClient(config);
```

### 环境变量配置

1. 复制 `.env.tokens.example` 为 `.env.local`
2. 填入正确的 token 值：

```env
REACT_APP_COZE_PRIMARY_TOKEN=pat_your_primary_token_here
REACT_APP_COZE_WORD_PROCESSING_TOKEN=pat_your_word_token_here
# ... 其他 token
```

3. 重启开发服务器

## 配置特性

### 环境变量优先级
- **开发环境**: 优先使用 `.env.local` 中的环境变量
- **生产环境**: 使用 `tokens.ts` 中的默认值
- **回退机制**: 环境变量不存在时自动使用默认值

### 工厂函数
- **createCozeClient()**: 自动创建配置好的 CozeAPI 客户端
- **createRealtimeClient()**: 自动创建实时客户端配置
- **getCozeToken()**: 获取指定类型的 token

### 验证和调试
- **validateToken()**: 验证 token 格式是否正确
- **getTokenStatus()**: 获取所有 token 的状态信息

## 迁移指南

### 已更新的文件

以下文件已经更新为使用新的 token 管理系统：

- `src/components/CozeWebChat.tsx`
- `src/pages/WordImportPage.tsx`
- `src/pages/SynonymDiscrimination/index.tsx`
- `src/pages/SpeakingPractice.tsx`
- `src/pages/testspeaking.tsx`
- `src/hook.ts`

### 迁移步骤

如果你需要在新文件中使用 Coze API：

1. **移除硬编码 token**:
```typescript
// 旧方式 ❌
const client = new CozeAPI({
  token: 'pat_hardcoded_token_here',
  baseURL: 'https://api.coze.cn',
  allowPersonalAccessTokenInBrowser: true,
});
```

2. **使用新的工厂函数**:
```typescript
// 新方式 ✅
import { createCozeClient } from '@/config/tokens';
const client = createCozeClient('PRIMARY');
```

## Bot ID 管理

Bot ID 也已统一管理：

```typescript
import { BOT_IDS } from '@/config/tokens';

// 使用预定义的 Bot ID
const botId = BOT_IDS.WEB_CHAT;
const evaluationBotId = BOT_IDS.SPEAKING_EVALUATION;
```

## 安全注意事项

- **环境变量**: 永远不要将 `.env.local` 提交到版本控制系统
- **Token 轮换**: 定期更新 API token
- **权限控制**: 确保不同功能使用适当权限的 token
- **生产环境**: 生产环境的 token 在代码中配置，确保仓库访问权限正确

## 故障排除

### 常见问题

1. **Token 无效**:
   - 检查 token 格式是否以 `pat_` 开头
   - 验证 token 是否过期
   - 确认 token 权限是否足够

2. **环境变量不生效**:
   - 确认文件名为 `.env.local`
   - 重启开发服务器
   - 检查环境变量名是否正确（必须以 `REACT_APP_` 开头）

3. **API 调用失败**:
   - 使用 `getTokenStatus()` 检查 token 状态
   - 查看浏览器控制台的错误信息
   - 确认网络连接正常

### 调试工具

```typescript
import { getTokenStatus, validateToken } from '@/config/tokens';

// 检查所有 token 状态
console.log('Token Status:', getTokenStatus());

// 验证特定 token
const token = getCozeToken('PRIMARY');
console.log('Token Valid:', validateToken(token));
```

## 最佳实践

1. **按功能分类**: 不同功能使用不同的 token 类型
2. **环境隔离**: 开发和生产环境使用不同的 token
3. **定期轮换**: 定期更新 API token
4. **监控使用**: 监控 token 的使用情况和配额
5. **错误处理**: 实现适当的错误处理和重试机制

现在项目的 token 管理已经变得清晰、安全且易于维护！