import { ProTable } from '@ant-design/pro-components';
import { useNavigate } from 'umi';
import supabase from '@/supabaseClient';

export default () => {
  const navigate = useNavigate();

  // 列定义
  const columns = [
    {
      title: '题型',
      dataIndex: 'type',
      valueEnum: {
        task1: 'Task 1',
        task2: 'Task 2'
      },
      filters: true,
    },
    {
      title: '题目内容',
      dataIndex: 'content',
      search: false,
      render: (text) => <div className="truncate max-w-2xl">{text}</div>
    },
    {
      title: '操作',
      valueType: 'option',
      render: (_, record) => [
        <a
          key="start"
          onClick={() => navigate(`/writing/start/${record.id}`)}
        >
          开始写作
        </a>
      ]
    }
  ];

  return (
    <ProTable
      columns={columns}
      request={async (params) => {
        const { data, error } = await supabase
          .from('writing_questions')
          .select('*')
          .ilike('content', `%${params.keyword || ''}%`)
          .range(
            (params.current - 1) * params.pageSize,
            params.current * params.pageSize - 1
          );

        return {
          data,
          success: true,
          total: data?.length || 0,
        };
      }}
      rowKey="id"
      pagination={{ pageSize: 10 }}
      toolBarRender={false}
    />
  );
};
