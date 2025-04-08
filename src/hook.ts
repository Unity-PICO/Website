export const useTokenWithPat = () => {
  // 替换成你的 PAT
  const token =  process.env.CHATBOT_TOKEN;
  return {
    getToken: () => token
  };
};
