// src/components/GoalSetting/index.tsx
import { Modal, Form, InputNumber, message } from 'antd';
import supabase from "@/supabaseClient"

export default ({ visible, onClose }) => {
  const [form] = Form.useForm();

  const loadSettings = async () => {
    const user = await supabase.auth.getUser();
    const { data } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.data.user?.id)
      .single();

    form.setFieldsValue(data || {
      target_words: 50,
      target_minutes: 30
    });
  };

  const handleSubmit = async (values) => {
    try {
      const user = await supabase.auth.getUser();
      const { error } = await supabase
        .from('user_settings')
        .upsert({
          user_id: user.data.user?.id,
          ...values
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;
      message.success('目标设置成功！');
      onClose();
    } catch (err) {
      message.error('保存失败: ' + err.message);
    }
  };

  return (
    <Modal
      title="设置学习目标"
      visible={visible}
      onOk={() => form.submit()}
      onCancel={onClose}
      afterOpen={loadSettings}
    >
      <Form form={form} onFinish={handleSubmit}>
        <Form.Item
          name="target_words"
          label="每日单词目标"
          rules={[{ required: true }]}
        >
          <InputNumber min={10} max={1000} />
        </Form.Item>

        <Form.Item
          name="target_minutes"
          label="每日学习时间（分钟）"
          rules={[{ required: true }]}
        >
          <InputNumber min={5} max={300} />
        </Form.Item>
      </Form>
    </Modal>
  );
};
