import React, { useEffect, useState } from 'react';
import supabase from '../supabaseClient';
import { message } from 'antd';
import { useNavigate } from 'umi';

const AdminPage: React.FC = () => {
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAdminStatus = async () => {
      try {
        // 检查登录状态
        const { data: session } = await supabase.auth.getSession();
        if (!session?.session) {
          message.warning('Please log in');
          navigate('/login');
          return;
        }

        // 检查管理员权限
        const { data, error } = await supabase
          .from('admin_users')
          .select('id') // 注意这里要改成实际的字段名
          .eq('id', session.session.user.id); // 这里要用实际的字段名

        if (error) throw error;

        if (data.length === 0) {
          message.warning('你不是管理员');
          navigate('/');
          return;
        }

        setIsAdmin(true);
      } catch (err) {
        message.error('Error checking permissions');
        navigate('/');
      } finally {
        setLoading(false);
      }
    };

    checkAdminStatus();
  }, [navigate]);

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      <h1>Admin Page</h1>
      {/* 管理员内容 */}
    </div>
  );
};

export default AdminPage;
