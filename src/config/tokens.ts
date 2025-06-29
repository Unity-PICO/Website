/**
 * 统一的 API Token 配置管理
 * 所有外部 API 的 token 都应该在这里统一管理
 */

// 环境变量配置
const getEnvToken = (key: string, fallback: string): string => {
  // 在浏览器环境中，只能访问以 REACT_APP_ 开头的环境变量
  return process.env[`REACT_APP_${key}`] || fallback;
};

// Coze API Token 配置
export const COZE_TOKENS = {
  // 主要的 Coze API Token - 用于大部分功能
  PRIMARY: getEnvToken(
    'COZE_PRIMARY_TOKEN',
    'pat_09XAsU81LNdIR3zKJzuw84R0UO2Bt1mUVP2mp38pSIbi5FGlavNDgRdakuWK3tei'
  ),
  
  // 单词导入和同义词辨析专用 Token
  WORD_PROCESSING: getEnvToken(
    'COZE_WORD_TOKEN',
    'pat_09XAsU81LNdIR3zKJzuw84R0UO2Bt1mUVP2mp38pSIbi5FGlavNDgRdakuWK3tei'
  ),
  
  // 口语练习评分专用 Token
  SPEAKING_SCORING: getEnvToken(
    'COZE_SPEAKING_TOKEN',
    'pat_09XAsU81LNdIR3zKJzuw84R0UO2Bt1mUVP2mp38pSIbi5FGlavNDgRdakuWK3tei'
  ),
  
  // 写作批改功能
  WRITING: getEnvToken(
    'COZE_WRITING_TOKEN',
    'pat_72SifA1D2Yt4vdveEhTdRaVuYsMp16FlMLSFyk6YePJnWJnGcpsYiIdBJZnjgEsS'
  ),
  
  // 实时语音交互专用 Token
  REALTIME_VOICE: getEnvToken(
    'COZE_REALTIME_TOKEN',
    'pat_09XAsU81LNdIR3zKJzuw84R0UO2Bt1mUVP2mp38pSIbi5FGlavNDgRdakuWK3tei'
  ),
  
  // COZE BOT专用Token
  COZE_BOT: getEnvToken(
    'COZE_BOT_TOKEN',
    'pat_2VDrPd1VNpcBR4dwrICk1qa4xjFw762EwTZGFrya2XiiD4HpawRM6V0bnWNOSY8O'
  ),

  // 通用 Token（向后兼容）
  GENERAL: getEnvToken(
    'COZE_GENERAL_TOKEN',
    'pat_09XAsU81LNdIR3zKJzuw84R0UO2Bt1mUVP2mp38pSIbi5FGlavNDgRdakuWK3tei'
  ),
};

// Coze API 基础配置
export const COZE_CONFIG = {
  BASE_URL: 'https://api.coze.cn',
  CN_BASE_URL: 'https://api.coze.cn',
  ALLOW_BROWSER_TOKEN: true,
};

// Bot ID 配置
export const BOT_IDS = {
  WEB_CHAT: '7507227420169748532',
  SPEAKING_EVALUATION: '7511377867536695307',
};

// Token 获取函数
export const getCozeToken = (type: keyof typeof COZE_TOKENS = 'PRIMARY'): string => {
  return COZE_TOKENS[type];
};

// 创建 Coze API 客户端的工厂函数
export const createCozeClient = (tokenType: keyof typeof COZE_TOKENS = 'PRIMARY') => {
  // 动态导入 CozeAPI 以避免循环依赖
  const { CozeAPI } = require('@coze/api');
  
  return new CozeAPI({
    token: getCozeToken(tokenType),
    baseURL: COZE_CONFIG.BASE_URL,
    allowPersonalAccessTokenInBrowser: COZE_CONFIG.ALLOW_BROWSER_TOKEN,
  });
};

// 创建实时客户端的工厂函数
export const createRealtimeClient = (botId: string, tokenType: keyof typeof COZE_TOKENS = 'REALTIME_VOICE') => {
  // 动态导入 RealtimeClient 以避免循环依赖
  const { RealtimeClient } = require('@coze/realtime-api');
  
  return {
    accessToken: getCozeToken(tokenType),
    botId,
    connectorId: '1024',
    allowPersonalAccessTokenInBrowser: COZE_CONFIG.ALLOW_BROWSER_TOKEN,
    debug: true,
  };
};

// Token 验证函数
export const validateToken = (token: string): boolean => {
  // 基本的 token 格式验证
  return token.startsWith('pat_') && token.length > 20;
};

// 获取所有配置的 token 状态
export const getTokenStatus = () => {
  return Object.entries(COZE_TOKENS).map(([key, token]) => ({
    type: key,
    isValid: validateToken(token),
    isFromEnv: process.env[`REACT_APP_COZE_${key}_TOKEN`] !== undefined,
    preview: `${token.substring(0, 10)}...${token.substring(token.length - 10)}`,
  }));
};

// 导出默认配置（向后兼容）
export default {
  COZE_TOKENS,
  COZE_CONFIG,
  BOT_IDS,
  getCozeToken,
  createCozeClient,
  createRealtimeClient,
  validateToken,
  getTokenStatus,
};