import React, { useEffect, useState } from 'react';
import supabase from '../supabaseClient';
import {
  message,
  Form,
  Select,
  Button,
  Table,
  Input,
  Card,
  Divider,
  Row,
  Col,
  Popconfirm,
  Spin,
  Layout
} from 'antd';
import { PageHeader } from '@ant-design/pro-components'
import { useNavigate } from 'umi';
const { Content } = Layout;
const { Option } = Select;
const { TextArea } = Input;

const AdminWordlistPage: React.FC = () => {
    const [isAdmin, setIsAdmin] = useState<boolean>(false);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const [users, setUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [userWordlists, setUserWordlists] = useState([]);
    const [allWordlists, setAllWordlists] = useState([]);
    const [form] = Form.useForm();
    const [readingArticles, setReadingArticles] = useState([]);
    const [selectedArticles, setSelectedArticles] = useState([]);
    const [groupName, setGroupName] = useState('');
    const [groupDescription, setGroupDescription] = useState('');
    const [readingGroups, setReadingGroups] = useState([]); // 新增：存储阅读题目组列表

    useEffect(() => {
        const checkAdminStatus = async () => {
            try {
                // 检查登录状态
                const { data: session } = await supabase.auth.getSession();
                if (!session?.session) {
                    message.warning('请先登录');
                    navigate('/login');
                    return;
                }

                // 检查管理员权限
                const { data, error } = await supabase
                   .from('users')
                   .select('role')
                   .eq('id', session.session.user.id)
                   .single();

                if (error) throw error;

                if (!data || data.role !== 'admin') {
                    message.warning('你不是管理员');
                    navigate('/');
                    return;
                }

                setIsAdmin(true);
            } catch (err) {
                message.error('检查权限时出错');
                navigate('/');
            } finally {
                setLoading(false);
            }
        };

        checkAdminStatus();
    }, [navigate]);

    // 获取所有用户信息，包含用户名
    useEffect(() => {
        const fetchUsers = async () => {
            const { data, error } = await supabase.from('users').select('id, username');
            if (error) {
                message.error('获取用户信息失败');
            } else {
                setUsers(data);
            }
        };
        if (isAdmin) {
            fetchUsers();
        }
    }, [isAdmin]);

    // 获取所有单词表
    useEffect(() => {
        const fetchWordlists = async () => {
            const { data, error } = await supabase.from('wordlist').select('id, name, description');
            if (error) {
                message.error('获取单词表信息失败');
            } else {
                setAllWordlists(data);
            }
        };
        if (isAdmin) {
            fetchWordlists();
        }
    }, [isAdmin]);

    // 当选中用户时，获取该用户已有的单词表
    useEffect(() => {
        if (selectedUser) {
            const fetchUserWordlists = async () => {
                const { data, error } = await supabase
                   .from('user_wordlists')
                   .select('wordlist_id')
                   .eq('user_id', selectedUser);
                if (error) {
                    message.error('获取用户已有单词表失败');
                } else {
                    setUserWordlists(data.map(item => item.wordlist_id));
                }
            };
            fetchUserWordlists();
        }
    }, [selectedUser]);

    // 获取所有阅读文章
    useEffect(() => {
        const fetchReadingArticles = async () => {
            const { data, error } = await supabase.from('reading_articles').select('id, title, difficulty_level');
            if (error) {
                message.error('获取阅读文章信息失败');
            } else {
                setReadingArticles(data);
            }
        };
        if (isAdmin) {
            fetchReadingArticles();
        }
    }, [isAdmin]);

    // 获取所有阅读题目组
    useEffect(() => {
        const fetchReadingGroups = async () => {
            const { data, error } = await supabase.from('reading_groups').select('id, group_name, description');
            if (error) {
                message.error('获取阅读题目组信息失败');
            } else {
                setReadingGroups(data);
            }
        };
        if (isAdmin) {
            fetchReadingGroups();
        }
    }, [isAdmin]);

    const handleUserChange = (value) => {
        setSelectedUser(value);
    };

    const handleAddWordlists = async () => {
        const values = await form.validateFields();
        const newWordlists = values.wordlists.filter(id => !userWordlists.includes(id));
        if (newWordlists.length > 0) {
            const insertData = newWordlists.map(wordlistId => ({
                user_id: selectedUser,
                wordlist_id: wordlistId
            }));
            const { error } = await supabase.from('user_wordlists').insert(insertData);
            if (error) {
                message.error('添加单词表失败');
            } else {
                message.success('单词表添加成功');
                setUserWordlists([...userWordlists, ...newWordlists]);
            }
        }
    };

    const handleDeleteWordlist = async (wordlistId) => {
        const { error } = await supabase
           .from('user_wordlists')
           .delete()
           .eq('user_id', selectedUser)
           .eq('wordlist_id', wordlistId);
        if (error) {
            message.error('删除单词表失败');
        } else {
            message.success('单词表删除成功');
            setUserWordlists(userWordlists.filter(id => id!== wordlistId));
        }
    };

    const handleArticleSelect = (values) => {
        setSelectedArticles(values);
    };

    const handleGroupNameChange = (e) => {
        setGroupName(e.target.value);
    };

    const handleGroupDescriptionChange = (e) => {
        setGroupDescription(e.target.value);
    };

    const handleCreateReadingGroup = async () => {
        if (!groupName || selectedArticles.length === 0) {
            message.warning('请输入组名并选择文章');
            return;
        }

        try {
            // 创建阅读题目组
            const { data: groupData, error: groupError } = await supabase
               .from('reading_groups')
               .insert([{ group_name: groupName, description: groupDescription }])
               .select();

            if (groupError) throw groupError;

            const groupId = groupData[0].id;

            // 关联文章和题目组
            const insertData = selectedArticles.map(articleId => ({
                group_id: groupId,
                article_id: articleId
            }));

            const { error: memberError } = await supabase.from('article_group_members').insert(insertData);

            if (memberError) throw memberError;

            message.success('阅读题目组创建成功');
            setGroupName('');
            setGroupDescription('');
            setSelectedArticles([]);
        } catch (err) {
            message.error('创建阅读题目组失败');
        }
    };

    const handleDeleteReadingGroup = async (groupId) => {
        try {
            // 先删除文章与题目组的关联记录
            const { error: memberError } = await supabase
               .from('article_group_members')
               .delete()
               .eq('group_id', groupId);
            if (memberError) throw memberError;

            // 再删除阅读题目组记录
            const { error: groupError } = await supabase
               .from('reading_groups')
               .delete()
               .eq('id', groupId);
            if (groupError) throw groupError;

            message.success('阅读题目组删除成功');
            // 更新阅读题目组列表
            setReadingGroups(readingGroups.filter(group => group.id!== groupId));
        } catch (err) {
            message.error('删除阅读题目组失败');
        }
    };

    const wordlistColumns = [
        {
            title: '单词表名称',
            dataIndex: 'name',
            key: 'name',
            width: 200,
        },
        {
            title: '描述',
            dataIndex: 'description',
            key: 'description',
            ellipsis: true,
        },
        {
            title: '操作',
            key: 'action',
            width: 100,
            render: (_, record) => (
                <Button
                    type="link"
                    danger
                    onClick={() => handleDeleteWordlist(record.id)}
                >
                    移除
                </Button>
            )
        }
    ];


    const articleColumns = [
        {
            title: '文章 ID',
            dataIndex: 'id',
            key: 'id'
        },
        {
            title: '标题',
            dataIndex: 'title',
            key: 'title'
        },
        {
            title: '难度等级',
            dataIndex: 'difficulty_level',
            key: 'difficulty_level'
        }
    ];

    const readingGroupColumns = [
        {
            title: '题目组名称',
            dataIndex: 'group_name',
            key: 'group_name',
            width: 200,
        },
        {
            title: '描述',
            dataIndex: 'description',
            key: 'description',
            ellipsis: true,
        },
        {
            title: '操作',
            key: 'action',
            width: 120,
            render: (_, record) => (
                <Popconfirm
                    title="确定要删除这个题目组？"
                    onConfirm={() => handleDeleteReadingGroup(record.id)}
                    okText="确认"
                    cancelText="取消"
                >
                    <Button type="link" danger>删除组</Button>
                </Popconfirm>
            )
        }
    ];

    if (loading) {
        return <Spin size="large" className="global-spin" />;
    }
    if (!isAdmin) {
        return null;
    }

    return (
        <Layout className="admin-layout">
            <PageHeader
                title="学习资源管理"
                ghost={false}
                extra={[
                    <Button key="refresh" onClick={() => window.location.reload()}>
                        刷新数据
                    </Button>
                ]}
            />

            <Content className="content-container">
                <Card title="用户单词表管理" bordered={false}>
                    <Form form={form} layout="vertical">
                        <Row gutter={24}>
                            <Col span={8}>
                                <Form.Item label="选择用户" required>
                                    <Select
                                        placeholder="请选择用户"
                                        onChange={handleUserChange}
                                        size="large"
                                        showSearch
                                        optionFilterProp="children"
                                    >
                                        {users.map(user => (
                                            <Option key={user.id} value={user.id}>
                                                {user.username}
                                            </Option>
                                        ))}
                                    </Select>
                                </Form.Item>
                            </Col>
                        </Row>
                        {selectedUser && (
                            <>
                                <Divider orientation="left">
                                    {users.find(u => u.id === selectedUser)?.username} 的单词表
                                </Divider>

                                <Table
                                    dataSource={allWordlists.filter(w => userWordlists.includes(w.id))}
                                    columns={wordlistColumns}
                                    pagination={false}
                                    bordered
                                    size="middle"
                                    rowKey="id"
                                />
                                <Divider orientation="left">添加新单词表</Divider>

                                <Row gutter={24}>
                                    <Col span={16}>
                                        <Form.Item
                                            name="wordlists"
                                            label="选择要添加的单词表"
                                        >
                                            <Select
                                                mode="multiple"
                                                placeholder="请选择单词表"
                                                size="large"
                                                optionLabelProp="label"
                                            >
                                                {allWordlists.map(wordlist => (
                                                    <Option
                                                        key={wordlist.id}
                                                        value={wordlist.id}
                                                        label={wordlist.name}
                                                    >
                                                        <div>
                                                            <b>{wordlist.name}</b>
                                                            <p style={{ margin: 0, color: '#666' }}>
                                                                {wordlist.description}
                                                            </p>
                                                        </div>
                                                    </Option>
                                                ))}
                                            </Select>
                                        </Form.Item>
                                    </Col>
                                    <Col span={8}>
                                        <Button
                                            type="primary"
                                            size="large"
                                            onClick={handleAddWordlists}
                                            style={{ marginTop: 30 }}
                                        >
                                            确认添加
                                        </Button>
                                    </Col>
                                </Row>
                            </>
                        )}
                    </Form>
                </Card>
                <Card
                    title="阅读题目组管理"
                    bordered={false}
                    style={{ marginTop: 24 }}
                >
                    <Row gutter={24}>
                        <Col span={24}>
                            <Table
                                dataSource={readingGroups}
                                columns={readingGroupColumns}
                                pagination={false}
                                bordered
                                size="middle"
                                rowKey="id"
                                scroll={{ x: 'max-content' }}
                            />
                        </Col>
                    </Row>
                    <Divider orientation="left">新建题目组</Divider>

                    <Row gutter={24}>
                        <Col span={12}>
                            <Form.Item label="组名" required>
                                <Input
                                    placeholder="请输入题目组名称"
                                    size="large"
                                    value={groupName}
                                    onChange={handleGroupNameChange}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item label="选择关联文章" required>
                                <Select
                                    mode="multiple"
                                    placeholder="请选择阅读文章"
                                    size="large"
                                    value={selectedArticles}
                                    onChange={handleArticleSelect}
                                    optionLabelProp="label"
                                >
                                    {readingArticles.map(article => (
                                        <Option
                                            key={article.id}
                                            value={article.id}
                                            label={article.title}
                                        >
                                            <div>
                                                <b>{article.title}</b>
                                                <p style={{ margin: 0, color: '#666' }}>
                                                    难度等级：{article.difficulty_level}
                                                </p>
                                            </div>
                                        </Option>
                                    ))}
                                </Select>
                            </Form.Item>
                        </Col>
                    </Row>
                    <Row>
                        <Col span={24}>
                            <Form.Item label="组描述">
                                <TextArea
                                    rows={3}
                                    placeholder="请输入题目组描述信息"
                                    value={groupDescription}
                                    onChange={handleGroupDescriptionChange}
                                    maxLength={200}
                                    showCount
                                />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Row justify="end">
                        <Button
                            type="primary"
                            size="large"
                            onClick={handleCreateReadingGroup}
                            style={{ width: 200 }}
                        >
                            创建新题目组
                        </Button>
                    </Row>
                </Card>
            </Content>
        </Layout>
    );

};

export default AdminWordlistPage;
