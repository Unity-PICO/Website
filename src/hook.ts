import { getCozeToken } from './config/tokens';

const useTokenWithPat = () => {
  const getToken = () => getCozeToken('GENERAL');
  return {
    getToken,
  };
};

export { useTokenWithPat };
