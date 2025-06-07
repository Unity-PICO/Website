/**
 * 日期工具函数
 */

/**
 * 获取北京时间的今天日期字符串 (YYYY-MM-DD 格式)
 * @returns {string} 北京时间的日期字符串
 */
export const getBeijingToday = (): string => {
  const now = new Date();
  // 北京时间是 UTC+8
  const beijingTime = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return beijingTime.toISOString().split('T')[0];
};

/**
 * 获取北京时间的当前时间戳字符串 (ISO 格式)
 * @returns {string} 北京时间的 ISO 时间戳字符串
 */
export const getBeijingTimestamp = (): string => {
  const now = new Date();
  // 北京时间是 UTC+8
  const beijingTime = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return beijingTime.toISOString();
};

/**
 * 将 UTC 时间转换为北京时间显示
 * @param {string} utcTimeString UTC 时间字符串
 * @returns {string} 北京时间字符串
 */
export const convertToBeijingTime = (utcTimeString: string): string => {
  const utcTime = new Date(utcTimeString);
  const beijingTime = new Date(utcTime.getTime() + 8 * 60 * 60 * 1000);
  return beijingTime.toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
};