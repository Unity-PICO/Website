// src/pages/EssayList/index.tsx
import { useModel } from 'umi';
import { ProTable } from '@ant-design/pro-components';
import { history } from 'umi';
import supabase from '@/supabaseClient';
import { Tag } from 'antd';
import moment from 'moment';
import "./index.less"

interface Essay {
  id: string;
  question_id: string;
  title: string;
  status: 'pending' | 'processing' | 'completed';
  created_at: string;
  updated_at: string;
}

const statusMap = {
  completed: { text: '已批改', color: 'green' },
  processing: { text: '批改中', color: 'blue' },
  pending: { text: '待批改', color: 'orange' }
};

const EssayList = () => {
  const { initialState } = useModel('@@initialState');
  const currentUserId = initialState?.currentUser?.id;

  const columns = [
    {
      title: '题目ID',
      dataIndex: 'question_id',
      key: 'question_id',
      render: (id) => `#${String(id).slice(0, 8)}` // 显示短格式ID
    },
    {
      title: '作文标题',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true
    },
    {
      title: '提交时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (text: string) => moment(text).format('YYYY-MM-DD HH:mm'),
      sorter: true
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: keyof typeof statusMap) => (
        <Tag color={statusMap[status].color}>
          {statusMap[status].text}
        </Tag>
      ),
      filters: Object.entries(statusMap).map(([key, { text }]) => ({
        text,
        value: key
      }))
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Essay) => (
        <a onClick={() => history.push(`/essay/${record.id}`)}>
          {record.status === 'completed' ? '查看批改' : '查看进度'}
        </a>
      )
    }
  ];

  return (
  <div className="essay-list-container">
    <ProTable<Essay>
      columns={columns}
      request={async (params = {}, sort) => {
        let query = supabase
          .from<Essay>('essays')
          .select('id, question_id, title, status, created_at')
          .eq('user_id', currentUserId);

        if (sort?.created_at) {
          query = query.order('created_at', {
            ascending: sort.created_at === 'asc'
          });
        }

        if (params.status) {
          query = query.in('status', params.status as string[]);
        }

        const { data, error } = await query;

        return {
          success: !error,
          data: data || [],
          total: data?.length || 0
        };
      }}
      rowKey="id"
      search={false}
      toolbar={{
        title: '我的作文列表',
        settings: []
      }}
      options={{
        fullScreen: false,
        reload: true,
        setting: false
      }}
      pagination={{
        pageSize: 10,
        showSizeChanger: false
      }}
      bordered
      rowClassName="essay-table-row"
      className="modern-table"
      headerTitle={false}
    />
  </div>
);
};

export default EssayList;
