import { Space, Typography } from 'antd';

export const GradientText = ({ text }: { text: string }) => (
  <span className="bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">
    {text}
  </span>
);
