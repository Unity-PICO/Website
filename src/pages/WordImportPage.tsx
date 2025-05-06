import { PlusOutlined, SearchOutlined, UploadOutlined } from '@ant-design/icons'; // 引入ant-design图标
import { Button, Card, Col, Form, Input, message, Row, Spin, Typography, Upload } from 'antd'; // 引入ant-design组件
import Papa from 'papaparse'; // 引入 papaparse 库，用于解析 CSV 文件
import React, { useState } from 'react'; // 引入 React 和相关钩子
import * as XLSX from 'xlsx'; // 引入 xlsx 库，用于解析 Excel 文件
import supabase from '../supabaseClient'; // 引入 Supabase 客户端，用于与数据库交互

const { Title, Paragraph } = Typography;

/**
 * @name 单词导入页面
 * @returns {JSX.Element} 单词导入页面组件
 */
const WordImportPage: React.FC = () => {
  // 定义组件状态
  const [loading, setLoading] = useState(false); // 控制加载状态
  const [form] = Form.useForm(); // 表单实例，用于手动添加单词
  const [searchForm] = Form.useForm(); // 表单实例，用于查询单词
  const [resultForm] = Form.useForm(); // 表单实例，用于显示查询结果

  /**
   * @name 查询单词
   * @param values
   */
  const handleSearch = async (values: any) => {
    setLoading(true); // 开始加载
    try {
      const { word, phonetic, definition, examples, list_id } = values; // 获取查询条件

      // 构建查询条件
      let query = supabase.from('words').select('*').order('id', { ascending: true });

      if (word) query = query.ilike('word', `%${word}%`); // 模糊匹配单词
      if (phonetic) query = query.ilike('phonetic', `%${phonetic}%`); // 模糊匹配音标
      if (definition) query = query.ilike('definition', `%${definition}%`); // 模糊匹配释义
      if (examples) query = query.ilike('examples', `%${examples}%`); // 模糊匹配例句
      if (list_id) query = query.eq('list_id', parseInt(list_id)); // 精确匹配列表 ID

      const { data, error } = await query; // 执行查询

      if (error) throw error; // 如果有错误，抛出异常

      if (data && data.length > 0) {
        resultForm.setFieldsValue(data[0]); // 将查询结果填充到表单中
        message.success('查询成功'); // 显示成功提示
      } else {
        message.warning('未找到匹配的单词'); // 显示未找到提示
        resultForm.resetFields(); // 清空结果表单
      }
    } catch (error) {
      console.error('查询失败:', error); // 打印错误信息
      message.error('查询失败，请检查输入条件'); // 显示错误提示
    } finally {
      setLoading(false); // 停止加载
    }
  }
  /**
   * @name 从CSV文件导入单词
   * @param file
   */
  const handleCSVUpload = async (file: File) => {
    setLoading(true); // 开始加载
    try {
      const reader = new FileReader(); // 创建文件读取器
      reader.onload = async (e) => {
        const content = e.target?.result as string; // 获取文件内容

        // 使用 PapaParse 解析 CSV 文件
        const parsed = Papa.parse(content, {
          header: false, // 不使用标题行
          skipEmptyLines: true, // 跳过空行
        });

        if (parsed.errors.length > 0) {
          throw new Error('CSV 文件解析失败'); // 如果解析失败，抛出异常
        }

        const rows = parsed.data as string[][]; // 获取解析后的数据
        const { data: maxIdData, error: maxIdError } = await supabase
          .from('words') // 查询 words 表
          .select('id') // 选择 id 字段
          .order('id', { ascending: false }) // 按 id 降序排序
          .limit(1); // 只取一条记录

        if (maxIdError) throw maxIdError; // 如果有错误，抛出异常

        let nextId = maxIdData?.[0]?.id || 0; // 获取当前最大 id

        const words = rows
          .slice(1) // 跳过标题行
          .map((row) => {
            const [word, phonetic, definition, examples, list_id_str] = row; // 解构每一行数据
            const sanitizedPhonetic = phonetic?.trim(); // 去除音标的多余空格
            const list_id = parseInt(list_id_str); // 转换列表 ID 为整数

            // 检查 list_id 是否有效
            if ([1, 2].includes(list_id)) {
              nextId += 1; // 生成连续的 id
              return {
                id: nextId,
                word,
                phonetic: sanitizedPhonetic,
                definition,
                examples,
                list_id,
              };
            }
            return null; // 如果 list_id 无效，返回 null
          })
          .filter(Boolean); // 过滤掉无效数据

        // 批量插入数据
        const { error } = await supabase.from('words').insert(words);
        if (error) {
          throw error; // 如果插入失败，抛出异常
        }

        message.success('单词表导入成功'); // 显示成功提示
        // fetchAllWords(); // 重新获取单词数据
      };

      reader.readAsText(file, 'UTF-8'); // 以 UTF-8 编码读取文件
    } catch (error) {
      console.error('导入失败:', error); // 打印错误信息
      message.error('单词表导入失败，请检查文件格式'); // 显示错误提示
    } finally {
      setLoading(false);
    }
  };

  /**
   * @name 从Excel文件导入单词
   * @param file
   */
  const handleExcelUpload = async (file: File) => {
    setLoading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as string[][];

        if (rows.length <= 1) {
          throw new Error('Excel 文件内容为空或格式不正确');
        }

        const { data: maxIdData, error: maxIdError } = await supabase
          .from('words')
          .select('id')
          .order('id', { ascending: false })
          .limit(1);

        if (maxIdError) throw maxIdError;

        let nextId = maxIdData?.[0]?.id || 0;

        const words = rows
          .slice(1)
          .map((row) => {
            const [word, phonetic, definition, examples, list_id_str] = row;
            const sanitizedPhonetic = phonetic?.trim();
            const list_id = parseInt(list_id_str);

            // 检查 list_id 是否有效
            if ([1, 2].includes(list_id)) {
              nextId += 1; // 手动生成连续的 id
              return {
                id: nextId,
                word,
                phonetic: sanitizedPhonetic,
                definition,
                examples,
                list_id,
              };
            }
            return null;
          })
          .filter(Boolean);

        // 批量插入数据
        const { error } = await supabase.from('words').insert(words);
        if (error) {
          throw error;
        }

        // 提示成功
        message.success('Excel 文件导入成功');
      };

      reader.readAsArrayBuffer(file);
    } catch (error) {
      console.error('导入失败:', error);
      message.error('Excel 文件导入失败，请检查文件格式');
    } finally {
      setLoading(false);
    }
  };

  /**
   * @name 检查CSV文件格式
   * @param file
   * @returns isCSV: boolean
   */
  const beforeCSVUpload = (file: File) => {
    const isCSV = file.type === 'text/csv';
    if (!isCSV) {
      message.error('只能上传 CSV 文件!');
    }
    return isCSV;
  };

  /**
   * @name 检查Excel文件格式
   * @param file
   * @returns isExcel: boolean
   */
  const beforeExcelUpload = (file: File) => {
    const isExcel =
      file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    if (!isExcel) {
      message.error('只能上传 Excel 文件!');
    }
    return isExcel;
  };

  /**
   * @name 手动添加单词
   * @param values
   */
  const handleAddWord = async (values: any) => {
    setLoading(true);
    try {
      const { word, phonetic, definition, examples, list_id } = values;

      // 查询当前最大单词 ID
      const { data: maxIdData, error: maxIdError } = await supabase
        .from('words')
        .select('id')
        .order('id', { ascending: false })
        .limit(1);

      if (maxIdError) throw maxIdError;

      const nextId = (maxIdData?.[0]?.id || 0) + 1; // 在最大 ID 基础上累加

      // 插入单词到数据库
      const { error } = await supabase.from('words').insert([
        {
          id: nextId, // 使用累加后的 ID
          word,
          phonetic: phonetic?.trim(),
          definition,
          examples,
          list_id: parseInt(list_id),
        },
      ]);

      if (error) {
        throw error;
      }

      message.success('单词添加成功');
      form.resetFields(); // 清空表单
    } catch (error) {
      console.error('添加单词失败:', error);
      message.error('添加单词失败，请检查输入格式');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '20px', backgroundColor: '#f0f2f5', minHeight: '100vh' }}>
      <Card style={{ marginBottom: '20px' }}>
        <Title level={3}>单词表导入</Title>
        <Paragraph>请上传一个包含单词的 CSV 或 Excel 文件，文件格式需正确。</Paragraph>
        <Spin spinning={loading}>
          <Upload
            beforeUpload={beforeCSVUpload}
            customRequest={({ file }) => handleCSVUpload(file as File)}
            showUploadList={false}
          >
            <Button type="primary" icon={<UploadOutlined />} loading={loading}>
              选择 CSV 文件导入
            </Button>
          </Upload>
          <Upload
            beforeUpload={beforeExcelUpload}
            customRequest={({ file }) => handleExcelUpload(file as File)}
            showUploadList={false}
          >
            <Button
              type="primary"
              icon={<UploadOutlined />}
              loading={loading}
              style={{ marginLeft: '10px' }}
            >
              选择 Excel 文件导入
            </Button>
          </Upload>
        </Spin>
      </Card>

      <Card style={{ marginBottom: '20px' }}>
        <Title level={4}>手动添加单词</Title>
        <Form form={form} layout="vertical" onFinish={handleAddWord}>
          <Form.Item label="单词" name="word" rules={[{ required: true, message: '请输入单词' }]}>
            <Input placeholder="请输入单词" />
          </Form.Item>
          <Form.Item label="音标" name="phonetic">
            <Input placeholder="请输入音标" />
          </Form.Item>
          <Form.Item label="释义" name="definition">
            <Input placeholder="请输入释义" />
          </Form.Item>
          <Form.Item label="例句" name="examples">
            <Input placeholder="请输入例句" />
          </Form.Item>
          <Form.Item
            label="列表 ID"
            name="list_id"
            rules={[{ required: true, message: '请输入列表 ID（1 或 2）' }]}
          >
            <Input placeholder="请输入列表 ID（1 或 2）" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={loading}>
              添加单词
            </Button>
          </Form.Item>
        </Form>
      </Card>

      {/* <Card style={{ marginBottom: '20px' }}>
        <Title level={4}>统计信息</Title>
        <Paragraph>总单词数：{stats.total}</Paragraph>
        <Paragraph>列表 1 单词数：{stats.list1}</Paragraph>
        <Paragraph>列表 2 单词数：{stats.list2}</Paragraph>
      </Card> */}

      <Card style={{ marginBottom: '20px' }}>
        <Title level={3}>单词查询</Title>
        <Form form={searchForm} layout="vertical" onFinish={handleSearch}>
          <Row gutter={16}>
            <Col span={6}>
              <Form.Item label="单词" name="word">
                <Input placeholder="请输入单词" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item label="音标" name="phonetic">
                <Input placeholder="请输入音标" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item label="释义" name="definition">
                <Input placeholder="请输入释义" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item label="例句" name="examples">
                <Input placeholder="请输入例句" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item label="列表 ID" name="list_id">
                <Input placeholder="请输入列表 ID（1 或 2）" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item>
            <Button type="primary" htmlType="submit" icon={<SearchOutlined />} loading={loading}>
              查询单词
            </Button>
          </Form.Item>
        </Form>
      </Card>

      <Card style={{ marginBottom: '20px' }}>
        <Title level={4}>查询结果</Title>
        <Form form={resultForm} layout="vertical">
          <Form.Item label="单词" name="word">
            <Input placeholder="查询结果单词" disabled />
          </Form.Item>
          <Form.Item label="音标" name="phonetic">
            <Input placeholder="查询结果音标" disabled />
          </Form.Item>
          <Form.Item label="释义" name="definition">
            <Input placeholder="查询结果释义" disabled />
          </Form.Item>
          <Form.Item label="例句" name="examples">
            <Input placeholder="查询结果例句" disabled />
          </Form.Item>
          <Form.Item label="列表 ID" name="list_id">
            <Input placeholder="查询结果列表 ID" disabled />
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default WordImportPage;
