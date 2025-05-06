// src/components/GradingProgress.jsx
import { useEffect, useState } from 'react';
import supabase from '@/supabaseClient';
import { Progress, Alert } from 'antd';

export default ({ essayId }) => {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('processing');

  useEffect(() => {
    const channel = supabase
      .channel('schema-db-changes')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'essays',
        filter: `id=eq.${essayId}`
      }, (payload) => {
        if (payload.new.status === 'completed') {
          setStatus('success');
          setProgress(100);
        } else if (payload.new.status === 'failed') {
          setStatus('exception');
        }
      })
      .subscribe();

    return () => channel.unsubscribe();
  }, [essayId]);

  return (
    <div className="grading-progress">
      <Progress
        type="circle"
        percent={progress}
        status={status}
        format={() => {
          switch(status) {
            case 'success': return '完成';
            case 'exception': return '失败';
            default: return '处理中';
          }
        }}
      />
      <Alert
        message="实时批改进度"
        description="AI正在分析作文结构、检查语法错误、评估词汇使用..."
        type="info"
        showIcon
        style={{ marginTop: 20 }}
      />
    </div>
  );
};
