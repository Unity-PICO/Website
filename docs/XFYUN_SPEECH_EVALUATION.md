# 讯飞语音评测集成说明

## 概述

本项目已集成讯飞语音评测API，用于对用户的英语口语进行智能评测。系统支持发音准确度、流畅度、完整度等多维度评分，并提供详细的反馈建议。

## 功能特性

### 评测维度
- **准确度（Accuracy）**: 发音准确性评估
- **流畅度（Fluency）**: 语音流畅性评估
- **完整度（Integrity）**: 内容完整性评估
- **思路拓展（Expansion）**: 基于总分和流畅度的综合评估

### 技术特性
- 实时语音评测
- 自动音频格式转换（WebM → PCM）
- 智能降级机制（讯飞API不可用时使用模拟评测）
- 详细的评测报告生成

## 配置说明

### 1. 申请讯飞开放平台账号

1. 访问 [讯飞开放平台](https://www.xfyun.cn/)
2. 注册并登录账号
3. 创建应用并开通"语音评测"服务
4. 获取以下配置信息：
   - `APPID`: 应用ID
   - `APISecret`: API密钥
   - `APIKey`: API Key

### 2. 环境变量配置

在项目根目录创建 `.env.local` 文件，添加以下配置：

```env
# 讯飞语音评测配置
REACT_APP_XFYUN_APP_ID=your_xfyun_app_id
REACT_APP_XFYUN_API_SECRET=your_xfyun_api_secret
REACT_APP_XFYUN_API_KEY=your_xfyun_api_key
```

## 技术实现

### 核心文件

1. **`src/services/xfyunSpeechEvaluation.ts`**
   - 讯飞语音评测服务封装
   - WebSocket连接管理
   - 音频格式转换
   - 鉴权URL生成

2. **`src/services/speakingQuestion.ts`**
   - 语音评测业务逻辑
   - 评测结果处理
   - 降级机制实现

3. **`src/pages/SpeakingQuestionPractice/index.tsx`**
   - 口语练习页面
   - 录音功能集成
   - 评测结果展示

### 评测流程

```mermaid
sequenceDiagram
    participant User as 用户
    participant UI as 前端界面
    participant Service as 评测服务
    participant Xfyun as 讯飞API
    
    User->>UI: 开始录音
    UI->>UI: 录制音频
    User->>UI: 停止录音
    UI->>Service: 提交音频+题目文本
    Service->>Service: 音频格式转换
    Service->>Xfyun: WebSocket连接
    Service->>Xfyun: 发送评测请求
    Xfyun->>Service: 返回评测结果
    Service->>Service: 解析结果
    Service->>UI: 返回评测报告
    UI->>User: 展示评分和建议
```

### 音频处理

系统自动处理音频格式转换：
- **输入格式**: WebM（浏览器录音默认格式）
- **输出格式**: PCM 16kHz 单声道（讯飞API要求格式）
- **转换过程**: 
  1. 解码WebM音频
  2. 重采样到16kHz
  3. 转换为16位PCM
  4. Base64编码传输

## 评测结果

### 评分标准
- **90-100分**: 优秀
- **80-89分**: 良好
- **70-79分**: 中等
- **70分以下**: 需要改进

### 反馈内容
- 总体评价和建议
- 各维度详细分析
- 针对性改进建议

## 错误处理

### 降级机制
当讯飞API不可用时，系统会：
1. 显示警告信息
2. 自动切换到模拟评测
3. 生成基于算法的评测结果
4. 保证用户体验连续性

### 常见问题

1. **配置错误**
   - 检查环境变量是否正确设置
   - 确认讯飞平台服务是否开通

2. **网络问题**
   - 检查网络连接
   - 确认防火墙设置

3. **音频问题**
   - 确认浏览器支持录音功能
   - 检查麦克风权限

## 安全考虑

1. **API密钥保护**
   - 使用环境变量存储敏感信息
   - 不在代码中硬编码密钥

2. **数据传输**
   - 使用HTTPS/WSS加密传输
   - 音频数据不在本地存储

3. **权限控制**
   - 用户授权后才能使用录音功能
   - 音频数据仅用于评测，不做其他用途

## 性能优化

1. **音频压缩**
   - 自动转换为最优格式
   - 减少传输数据量

2. **连接复用**
   - WebSocket连接管理
   - 超时自动断开

3. **缓存机制**
   - 评测结果本地缓存
   - 减少重复请求

## 开发调试

### 本地测试
```bash
# 启动开发服务器
npm start

# 访问口语练习页面
http://localhost:8000/speaking-question-practice
```

### 日志查看
- 浏览器控制台查看详细日志
- 网络面板监控API调用
- 检查WebSocket连接状态

## 更新日志

### v1.0.0 (2024-01-XX)
- 集成讯飞语音评测API
- 实现音频格式自动转换
- 添加智能降级机制
- 完善评测结果展示

## 相关链接

- [讯飞开放平台](https://www.xfyun.cn/)
- [语音评测API文档](https://www.xfyun.cn/doc/Ise/IseAPI.html)
- [WebRTC音频处理](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API)