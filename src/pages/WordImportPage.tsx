import { UploadOutlined } from '@ant-design/icons'; // 引入ant-design图标
import { Button, Card, Form, message, Spin, Typography, Upload } from 'antd'; // 引入ant-design组件
import Papa from 'papaparse'; // 引入 papaparse 库，用于解析 CSV 文件
import React, { useState } from 'react'; // 引入 React 和相关钩子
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
   * @name 从CSV文件导入单词
   * @param file
   */
  const handleCSVUpload = async (file: File) => {
    setLoading(true); // 开始加载
    try {
      // 读取文件内容
      const reader = new FileReader(); // 创建文件读取器
      reader.onload = async (e) => {
        // 获取文件内容
        const content = e.target?.result as string;

        // 使用 PapaParse 解析 CSV 文件
        const parsed = Papa.parse(content, {header: true, skipEmptyLines: true});
        if (parsed.errors.length > 0) throw new Error('CSV 文件解析失败');  // 如果解析失败，抛出异常

        // 获取解析后的数据
        const rows = parsed.data as {
          word: string;
          phonetic: string;
          part_of_speech: string;
          meaning: string;
          example_sentence: string;
          synonyms: string;
        }[];

        // 创建单词数据映射
        const wordMap = new Map<string, {
          phonetics: string[];
          partsOfSpeech: string[];
          meanings: string[];
          example_sentences: string[];
          synonyms: string[];
        }>();

        // 按单词合并数据
        rows.forEach((row) => {
          const { word, phonetic, part_of_speech, meaning, example_sentence, synonyms } = row;
          if (!wordMap.has(word)) {
            wordMap.set(word, {
              phonetics: [],
              partsOfSpeech: [],
              meanings: [],
              example_sentences: [],
              synonyms: [],
            });
          }
          const entry = wordMap.get(word)!;
          entry.phonetics.push(phonetic);
          entry.partsOfSpeech.push(part_of_speech);
          entry.meanings.push(meaning);
          entry.example_sentences.push(example_sentence);
          entry.synonyms.push(synonyms);
        });

        // 先为所有单词分配 ID
        let Id = 1;
        const wordToIdMap = new Map<string, number>();
        for (const word of wordMap.keys()) wordToIdMap.set(word, Id++);

        // 转换为单词表数据格式
        const words = Array
          .from(wordMap.entries())
          .map(([word, entry]) => {
            const synonymIds = entry.synonyms.map((synonymStr) => {
              const synonyms = synonymStr.split(',');
              const ids = synonyms
                .map((synonym) => wordToIdMap.get(synonym.trim()))
                .filter((id): id is number => id !== undefined)
                .join(',');
              return ids;
            }).join(';');

            return {
              id: wordToIdMap.get(word)!,
              word,
              phonetic: entry.phonetics.join(';'),
              part_of_speech: entry.partsOfSpeech.join(';'),
              meaning: entry.meanings.join(';'),
              example_sentence: entry.example_sentences.join(';'),
              synonyms: entry.synonyms.join(';'),
              synonym_ids: synonymIds,
            };
          });

        // 更新数据库中的单词
        for (const wordItem of words){
          // 查找数据库中是否存在该单词
          const { data: existingWordData, error: selectError } = await supabase
          .from('words_test')
          .select('*')
          .eq('word', wordItem.word)

          // 如果查询出错，抛出异常
          if (selectError) {
            throw selectError;
          }

          // 如果单词不存在，插入新单词
          if (existingWordData.length === 0) {
            const { error: insertError } = await supabase.from('words_test').insert(wordItem);  // 插入新单词
            if (insertError) throw insertError;  // 如果插入出错，抛出异常
          }
          else if (existingWordData.length === 1) {  // 单词存在，更新单词
            const { error: updateError } = await supabase.from('words_test').update(wordItem).eq('word', wordItem.word);
            if (updateError) throw updateError;  // 如果更新出错，抛出异常
          }
          else {
            throw new Error(`数据库中存在多个 "${wordItem.word}" 单词记录，请检查数据。`);
          } // 若有两条及以上数据，抛出错误
        }

        // 显示成功提示
        message.success('单词表导入成功');
      };

      // 以 UTF-8 编码读取文件
      reader.readAsText(file, 'UTF-8');
    } catch (error) {
      console.error('导入失败:', error); // 打印错误信息
      message.error('单词表导入失败，请检查文件格式'); // 显示错误提示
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
        </Spin>
      </Card>
    </div>
  );
};

export default WordImportPage;
