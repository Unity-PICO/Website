import React, { useState, useEffect } from 'react';
import {
  PageContainer,
  ProTable,
  ProColumns,
  ModalForm,
  ProFormText,
  ProFormSelect,
  ProFormDigit,
  ProFormDateTimePicker,
  ProFormTextArea,
  ProFormSwitch,
} from '@ant-design/pro-components';
import {
  Button,
  message,
  Popconfirm,
  Tag,
  Space,
  Typography,
  Card,
  Statistic,
  Row,
  Col,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CopyOutlined,
} from '@ant-design/icons';
import supabase from '@/supabaseClient';
import { convertToBeijingTime } from '@/utils/dateUtils';
import { history } from '@umijs/max';
import {
  getInviteCodes,
  createInviteCode,
  updateInviteCode,
  deleteInviteCode,
  getInviteCodeStats,
  generateInviteCode,
} from '@/services/inviteCode';

const { Text } = Typography;

import type { InviteCode } from '@/services/inviteCode';

import type { InviteCodeStats } from '@/services/inviteCode';

const InviteCodeManagement: React.FC = () => {
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<InviteCode | null>(null);
  const [stats, setStats] = useState<InviteCodeStats>({
    total: 0,
    active: 0,
    totalUsed: 0,
  });
  const [tableRef, setTableRef] = useState<any>();

  // 检查管理员权限
  useEffect(() => {
    checkAdminPermission();
  }, []);

  const checkAdminPermission = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        message.error('请先登录');
        history.push('/user/login');
        return;
      }

      // 检查用户角色
      const { data, error } = await supabase
        .from('users')
        .select('role')
        .eq('id', user.id)
        .single();

      if (error || !data || data.role !== 'admin') {
        message.warning('无权限访问此页面，仅限管理员');
        history.push('/');
        return;
      }
    } catch (error) {
      console.error('权限检查失败:', error);
      message.error('权限检查失败');
      history.push('/');
    }
  };



  // 获取统计数据
  const fetchStats = async () => {
    try {
      const stats = await getInviteCodeStats();
      setStats(stats);
    } catch (error) {
      console.error('获取统计数据失败:', error);
    }
  };

  // 复制邀请码
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      message.success('邀请码已复制到剪贴板');
    }).catch(() => {
      message.error('复制失败');
    });
  };

  // 删除邀请码
  const handleDelete = async (id: string) => {
    try {
      await deleteInviteCode(id);
      message.success('删除成功');
      tableRef?.reload();
      fetchStats();
    } catch (error) {
      console.error('删除失败:', error);
      message.error('删除失败');
    }
  };

  // 切换激活状态
  const toggleActive = async (id: string, isActive: boolean) => {
    try {
      await updateInviteCode(id, { is_active: !isActive });
      message.success(`已${!isActive ? '激活' : '禁用'}邀请码`);
      tableRef?.reload();
      fetchStats();
    } catch (error) {
      console.error('更新状态失败:', error);
      message.error('更新状态失败');
    }
  };

  const columns: ProColumns<InviteCode>[] = [
    {
      title: '邀请码',
      dataIndex: 'code',
      key: 'code',
      render: (text: string) => (
        <Space>
          <Text code>{text}</Text>
          <Button
            type="text"
            size="small"
            icon={<CopyOutlined />}
            onClick={() => copyToClipboard(text)}
          />
        </Space>
      ),
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '类型',
      dataIndex: 'is_single_use',
      key: 'is_single_use',
      render: (isSingleUse: boolean) => (
        <Tag color={isSingleUse ? 'orange' : 'blue'}>
          {isSingleUse ? '单次使用' : '多次使用'}
        </Tag>
      ),
    },
    {
      title: '使用情况',
      key: 'usage',
      render: (_, record) => {
        const { current_uses, max_uses } = record;
        const usageText = max_uses ? `${current_uses}/${max_uses}` : `${current_uses}/∞`;
        const isUsedUp = max_uses && current_uses >= max_uses;
        
        return (
          <Tag color={isUsedUp ? 'red' : 'green'}>
            {usageText}
          </Tag>
        );
      },
    },
    {
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (isActive: boolean, record) => {
        const now = new Date();
        const isExpired = record.expires_at && new Date(record.expires_at) <= now;
        const isUsedUp = record.max_uses && record.current_uses >= record.max_uses;
        
        let status = 'success';
        let text = '正常';
        
        if (!isActive) {
          status = 'default';
          text = '已禁用';
        } else if (isExpired) {
          status = 'error';
          text = '已过期';
        } else if (isUsedUp) {
          status = 'warning';
          text = '已用完';
        }
        
        return <Tag color={status}>{text}</Tag>;
      },
    },
    {
      title: '过期时间',
      dataIndex: 'expires_at',
      key: 'expires_at',
      render: (date: string) => date ? convertToBeijingTime(date) : '永不过期',
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => convertToBeijingTime(date),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button
            type="text"
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setEditingRecord(record);
              setEditModalVisible(true);
            }}
          >
            编辑
          </Button>
          <Button
            type="text"
            size="small"
            onClick={() => toggleActive(record.id, record.is_active)}
          >
            {record.is_active ? '禁用' : '激活'}
          </Button>
          <Popconfirm
            title="确定要删除这个邀请码吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button
              type="text"
              size="small"
              danger
              icon={<DeleteOutlined />}
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      title="邀请码管理"
      extra={[
        <Button
          key="create"
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setCreateModalVisible(true)}
        >
          创建邀请码
        </Button>,
      ]}
    >
      {/* 统计卡片 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card>
            <Statistic title="总邀请码" value={stats.total} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="有效邀请码" value={stats.active} valueStyle={{ color: '#3f8600' }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="总使用次数" value={stats.totalUsed} valueStyle={{ color: '#1890ff' }} />
          </Card>
        </Col>
      </Row>

      <ProTable<InviteCode>
        actionRef={(ref) => setTableRef(ref)}
        columns={columns}
        request={async (params) => {
          try {
            const data = await getInviteCodes();
            // 更新统计数据
            fetchStats();

            return {
              data: data || [],
              success: true,
              total: data?.length || 0,
            };
          } catch (error) {
            console.error('获取邀请码列表失败:', error);
            message.error('获取邀请码列表失败');
            return {
              data: [],
              success: false,
              total: 0,
            };
          }
        }}
        rowKey="id"
        search={false}
        pagination={{
          defaultPageSize: 10,
          showSizeChanger: true,
        }}
      />

      {/* 创建邀请码模态框 */}
      <ModalForm
        title="创建邀请码"
        open={createModalVisible}
        onOpenChange={setCreateModalVisible}
        onFinish={async (values) => {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            
            await createInviteCode({
              ...values,
              created_by: user?.id,
            });

            message.success('创建成功');
            setCreateModalVisible(false);
            tableRef?.reload();
            fetchStats();
            return true;
          } catch (error) {
            console.error('创建失败:', error);
            message.error('创建失败');
            return false;
          }
        }}
        initialValues={{
          code: generateInviteCode(),
          is_single_use: false,
          is_active: true,
        }}
      >
        <ProFormText
          name="code"
          label="邀请码"
          rules={[{ required: true, message: '请输入邀请码' }]}
          extra="建议使用大写字母和数字组合"
        />
        <ProFormTextArea
          name="description"
          label="描述"
          placeholder="请输入邀请码的用途描述"
        />
        <ProFormSwitch
          name="is_single_use"
          label="单次使用"
          extra="开启后该邀请码只能使用一次"
        />
        <ProFormDigit
          name="max_uses"
          label="最大使用次数"
          placeholder="留空表示无限制"
          min={1}
          extra="设置该邀请码的最大使用次数"
        />
        <ProFormDateTimePicker
          name="expires_at"
          label="过期时间"
          placeholder="留空表示永不过期"
        />
        <ProFormSwitch
          name="is_active"
          label="立即激活"
          extra="是否立即激活该邀请码"
        />
      </ModalForm>

      {/* 编辑邀请码模态框 */}
      <ModalForm
        title="编辑邀请码"
        open={editModalVisible}
        onOpenChange={setEditModalVisible}
        onFinish={async (values) => {
          try {
            await updateInviteCode(editingRecord?.id, values);

            message.success('更新成功');
            setEditModalVisible(false);
            setEditingRecord(null);
            tableRef?.reload();
            fetchStats();
            return true;
          } catch (error) {
            console.error('更新失败:', error);
            message.error('更新失败');
            return false;
          }
        }}
        initialValues={editingRecord}
      >
        <ProFormText
          name="code"
          label="邀请码"
          rules={[{ required: true, message: '请输入邀请码' }]}
          disabled
        />
        <ProFormTextArea
          name="description"
          label="描述"
          placeholder="请输入邀请码的用途描述"
        />
        <ProFormSwitch
          name="is_single_use"
          label="单次使用"
          extra="开启后该邀请码只能使用一次"
        />
        <ProFormDigit
          name="max_uses"
          label="最大使用次数"
          placeholder="留空表示无限制"
          min={1}
          extra="设置该邀请码的最大使用次数"
        />
        <ProFormDateTimePicker
          name="expires_at"
          label="过期时间"
          placeholder="留空表示永不过期"
        />
        <ProFormSwitch
          name="is_active"
          label="激活状态"
          extra="是否激活该邀请码"
        />
      </ModalForm>
    </PageContainer>
  );
};

export default InviteCodeManagement;