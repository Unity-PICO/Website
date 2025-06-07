import React, { useEffect, useState } from 'react';
import { PageContainer } from '@ant-design/pro-components';
import { Card, Table, Button, Modal, message, Space, Tag, Input } from 'antd';
import { PlusOutlined, DeleteOutlined, UserOutlined, EditOutlined } from '@ant-design/icons';
import supabase from '@/supabaseClient';
import { convertToBeijingTime } from '../../utils/dateUtils';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from '@umijs/max';

interface Student {
  id: string;
  username: string;
  assigned_at: string;
  notes?: string;
}

interface TeacherStudent {
  student_id: string;
  assigned_at: string;
  notes?: string;
}

const StudentManagement: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isNoteModalVisible, setIsNoteModalVisible] = useState(false);
  const [newStudentEmail, setNewStudentEmail] = useState('');
  const [currentStudent, setCurrentStudent] = useState<Student | null>(null);
  const [noteContent, setNoteContent] = useState('');
  const navigate = useNavigate();

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        message.error('请先登录');
        return;
      }

      const { data: relations, error } = await supabase
        .from('teacher_students')
        .select('student_id, assigned_at, notes')
        .eq('teacher_id', user.id)
        .returns<TeacherStudent[]>();

      if (error) throw error;

      const studentIds = relations.map(r => r.student_id);
      const { data: usersData } = await supabase
        .from('users')
        .select('id, username')
        .in('id', studentIds);

      const formattedStudents = relations.map(relation => ({
        id: relation.student_id,
        username: usersData?.find(u => u.id === relation.student_id)?.username || '未知用户',
        assigned_at: relation.assigned_at,
        notes: relation.notes,
      }));

      setStudents(formattedStudents);
    } catch (error) {
      message.error('获取学生列表失败');
      console.error('Error fetching students:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const checkTeacherStatus = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          message.warning('请先登录');
          navigate('/login');
          return;
        }
        console.log('userid',user.id)
        const { data, error } = await supabase
          .from('users')
          .select('role')
          .eq('id', user.id)
          .single();

        if (error || !data || data.role !== 'teacher' && data.role !== 'admin') {
          message.warning('无教师权限');
          navigate('/');
          return;
        }

        fetchStudents();
      } catch (err) {
        console.error('权限验证失败:', err);
        navigate('/');
      }
    };
    checkTeacherStatus();
  }, [navigate]);

  const handleAddStudent = async () => {
    if (!newStudentEmail) {
      message.error('请输入学生邮箱');
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        message.error('请先登录');
        return;
      }

      // 首先查找学生用户
      const { data: studentData, error: studentError } = await supabase
        .from('users')
        .select('id')
        .eq('username', newStudentEmail)
        .single();

      if (studentError || !studentData) {
        message.error('未找到该用户名对应的学生用户');
        return;
      }

      // 添加师生关系
      const { error } = await supabase
        .from('teacher_students')
        .insert([
          {
            teacher_id: user.id,
            student_id: studentData.id,
          },
        ]);

      if (error) throw error;

      message.success('添加学生成功');
      setIsModalVisible(false);
      setNewStudentEmail('');
      fetchStudents();
    } catch (error) {
      message.error('添加学生失败');
      console.error('Error adding student:', error);
    }
  };

  const handleRemoveStudent = async (studentId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        message.error('请先登录');
        return;
      }

      const { error } = await supabase
        .from('teacher_students')
        .delete()
        .eq('teacher_id', user.id)
        .eq('student_id', studentId);

      if (error) throw error;

      message.success('移除学生成功');
      fetchStudents();
    } catch (error) {
      message.error('移除学生失败');
      console.error('Error removing student:', error);
    }
  };

  const handleUpdateNote = async () => {
    if (!currentStudent) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        message.error('请先登录');
        return;
      }

      const { error } = await supabase
        .from('teacher_students')
        .update({ notes: noteContent })
        .eq('teacher_id', user.id)
        .eq('student_id', currentStudent.id);

      if (error) throw error;

      message.success('更新备注成功');
      setIsNoteModalVisible(false);
      fetchStudents();
    } catch (error) {
      message.error('更新备注失败');
      console.error('Error updating note:', error);
    }
  };

  const columns: ColumnsType<Student> = [
    {
      title: '用户名',
      dataIndex: 'username',
      key: 'username',
    },
    {
      title: '添加时间',
      dataIndex: 'assigned_at',
      key: 'assigned_at',
      render: (text) => convertToBeijingTime(text),
    },
    {
      title: '备注',
      dataIndex: 'notes',
      key: 'notes',
      render: (text, record) => (
        <Space>
          {text || '无'}
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => {
              setCurrentStudent(record);
              setNoteContent(record.notes || '');
              setIsNoteModalVisible(true);
            }}
          />
        </Space>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space size="middle">
          <Button
            type="text"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleRemoveStudent(record.id)}
          >
            移除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
      <Card
        title="学生管理"
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setIsModalVisible(true)}
          >
            添加学生
          </Button>
        }
      >
        <Table
          columns={columns}
          dataSource={students}
          rowKey="id"
          loading={loading}
        />
      </Card>

      <Modal
        title="添加学生"
        open={isModalVisible}
        onOk={handleAddStudent}
        onCancel={() => {
          setIsModalVisible(false);
          setNewStudentEmail('');
        }}
      >
        <p>请输入学生的用户名：</p>
        <input
          type="email"
          value={newStudentEmail}
          onChange={(e) => setNewStudentEmail(e.target.value)}
          style={{ width: '100%', padding: '8px' }}
          placeholder="学生用户名"
        />
      </Modal>

      <Modal
        title="编辑备注"
        open={isNoteModalVisible}
        onOk={handleUpdateNote}
        onCancel={() => {
          setIsNoteModalVisible(false);
          setNoteContent('');
          setCurrentStudent(null);
        }}
      >
        <Input.TextArea
          value={noteContent}
          onChange={(e) => setNoteContent(e.target.value)}
          placeholder="请输入备注内容"
          rows={4}
        />
      </Modal>
    </PageContainer>
  );
};

export default StudentManagement;