import { ProTable } from '@ant-design/pro-components';
import { useNavigate } from 'umi';
import supabase from '@/supabaseClient';
import { Tag, Button } from 'antd';
import { EditOutlined } from '@ant-design/icons';

export default () => {
  const navigate = useNavigate();

  // 列定义
  const columns = [
    {
      title: '题型',
      dataIndex: 'type',
      width: 120,
      render: (type) => (
        <Tag
          color={type === 'task1' ? 'geekblue' : 'cyan'}
          style={{ borderRadius: 12, padding: '0 8px' }}
        >
          {type === 'task1' ? 'Task 1' : 'Task 2'}
        </Tag>
      ),
      filters: true,
    },
    {
      title: '题目内容',
      dataIndex: 'content',
      width: '60%',
      search: false,
      render: (text) => (
        <div className="text-gray-800 leading-6 line-clamp-2 hover:text-gray-900 transition-colors">
          {text}
        </div>
      )
    },
    {
      title: '操作',
      valueType: 'option',
      width: 120,
      render: (_, record) => (
        <Button
          type="primary"
          ghost
          icon={<EditOutlined />}
          onClick={() => navigate(`/writing/start/${record.id}`)}
          className="hover:scale-105 transition-transform"
        >
          开始写作
        </Button>
      )
    }
  ];

  return (
    <div className="px-6 py-4 bg-white rounded-xl shadow-sm">
      <ProTable
        columns={columns}
        request={async (params) => {
          // 先获取总数
          const { count } = await supabase
            .from('writing_questions')
            .select('*', { count: 'exact', head: true })

          // 获取分页数据
          const { data } = await supabase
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
            total: count || 0,
          };
        }}
        rowKey="id"
        pagination={{
          pageSize: 10,
          showTotal: (total) => `共 ${total} 题`,
          showSizeChanger: false,
          className: 'px-4'
        }}
        search={{
          filterType: 'light',
          placeholder: '搜索题目内容...',
          className: 'px-4 py-2'
        }}
        options={false}
        headerTitle="写作题库"
        className="rounded-lg"
        bordered
        cardProps={{
          bodyStyle: {
            padding: 0,
          },
        }}
        toolbar={{
          style: {
            padding: '16px 0',
            backgroundColor: 'transparent'
          }
        }}
        rowClassName="hover:bg-gray-50 transition-colors cursor-pointer"
      />
    </div>
  );
};
