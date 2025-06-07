import { Card, Descriptions, message, Spin, Typography, Upload, Input, List, Space } from 'antd'; 
import { InboxOutlined } from '@ant-design/icons';
import Papa from 'papaparse'; 
import React, { useState, useEffect } from 'react'; 
import supabase from '../supabaseClient';
import { getBeijingTimestamp } from '../utils/dateUtils'; 
import Fuse from 'fuse.js'; // 引入 fuse.js
import { CozeAPI, ChatEventType, RoleType } from '@coze/api';
import { history } from '@umijs/max';
const { Title, Paragraph, Text } = Typography;
const { Search } = Input;
const { Dragger } = Upload;
const apiClient = new CozeAPI({
  token: 'pat_2zpERMryul7HEZoZ7JeJ5MFNFKxo7WHI1P3nJ8XqapuKH7uVRppL7rCtEfg3StHa',
  baseURL: 'https://api.coze.cn',
  allowPersonalAccessTokenInBrowser: true
});

type wordItem = {
  word: string;  // 单词
  phonetic: string;  // 音标
  part_of_speech: string;  // 词性
  definition: string;  // 释义
  examples: string;  // 例句
  synonyms: string;  // 同义词
}

/**
 * @name 单词导入页面
 * @returns {JSX.Element} 单词导入页面组件
 */
const WordImportPage: React.FC = () => {
  const [loading, setLoading] = useState(false);  // 加载状态
  const [userId, setUserId] = useState<string | null>(null);  // 用户 ID
  const [searchWord, setSearchWord] = useState<string>('');  // 搜索单词
  const [searchdefinition, setSearchdefinition] = useState<string>('');  // 搜索单词
  const [allWords, setAllWords] = useState<wordItem[]>([]); // 存储所有单词数据
  const [searchResults, setSearchResults] = useState<wordItem[]>([]);  // 搜索结果
  const [selectedWordDetails, setSelectedWordDetails] = useState<wordItem | null>(null);  // 选中的单词详情

  // 检查用户权限
  const checkUserPermission = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        message.warning('请先登录');
        return;
      }

      // 检查用户角色
      const { data, error } = await supabase
        .from('users')
        .select('role')
        .eq('id', user.id)
        .single();

      if (error || !data || (data.role !== 'admin' && data.role !== 'teacher')) {
        message.warning('无权限访问此页面');
        history.push('/');
        return;
      }

      setUserId(user.id);
    } catch (err) {
      console.error('权限验证失败:', err);
      message.error('权限验证失败');
    }
  };

  // 获取所有单词数据
  const fetchAllWords = async () => {
    try {
      const { data, error } = await supabase
        .from('words')
        .select('word, phonetic, part_of_speech, definition, examples, synonyms');

      if (error) throw error;
      setAllWords(data);
    } catch (error) {
      console.error('获取所有单词数据失败:', error);
      message.error('获取所有单词数据失败，请稍后重试');
    }
  };

  // 在组件挂载时检查用户权限
  useEffect(() => {checkUserPermission();}, []);

  // 在组件挂载时获取所有单词数据
  useEffect(() => {fetchAllWords();}, []);

  /**
   * 调用 Coze 智能体平台处理数据
   * @param row 原始 CSV 行数据
   * @returns 处理后符合数据库格式的数据
   */
  const processDataWithCoze = async (row: any) => {
      try {
          const stream = apiClient.chat.stream({
              bot_id: '7506850189765476371',
              user_id: userId || '1',
              additional_messages: [
                  {
                      "content_type": "text",
                      "content": row,
                      "role": RoleType.User,
                      "type": "answer"
                  }
              ],
          });
  
          for await (const chatData of stream) {
              switch (chatData.event) {
                  case ChatEventType.CONVERSATION_MESSAGE_COMPLETED:
                      console.log(`${row} 解析成功`);  // 打印成功信息
                      try {
                        // 尝试解析返回的 JSON 数据
                        const parsedData = JSON.parse(chatData.data.content);
                        return parsedData;
                      } catch (parseError) {
                        console.error('解析 Coze 返回的 JSON 数据失败:', parseError);
                        throw new Error('解析 Coze 返回的数据失败');
                      }
                  case ChatEventType.ERROR:
                      throw new Error(`Coze 错误: ${chatData.data.code} - ${chatData.data.msg}`);
                  default:  // conversation.chat.created/in_progress/delta/done
                      break;
              }
          }
      } catch (error) {
          console.error('Coze 处理数据失败:', error);
          throw new Error('Coze 处理数据失败');
      }
  };

  /**
   * @name 从CSV文件导入单词
   * @param file
   */
  const handleCSVUpload = async (file: File) => {
    if (!userId) {
      message.error('请先登录再导入单词');
      return;
    }
    setLoading(true); 
    try {
      // 读取文件内容
      const reader = new FileReader(); 
      reader.onload = async (e) => {
        const content = e.target?.result as string;
        const parsed = Papa.parse(content, {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: true
        });
        if (parsed.errors.length > 0) throw new Error('CSV 文件解析失败'); 
        else console.log('CSV 文件解析成功');
        const rows = parsed.data;

        // 使用 Coze 处理数据
        const processedWords: wordItem[] = [];
        for (const row of rows) {
          const processedRow = await processDataWithCoze(row);
          if (!processedRow) throw new Error('处理数据失败');
          processedWords.push(processedRow);
        }

        // 查找 wordlist 表中的最大 id
        const { data: maxWordListIdData, error: maxWordListIdError } = await supabase
          .from('wordlist')
          .select('id')
          .order('id', { ascending: false })
          .limit(1);
        if (maxWordListIdError) throw maxWordListIdError;  // 如果有错误，抛出错误
        const ListId = maxWordListIdData?.length > 0 ? maxWordListIdData[0].id + 1 : 1;

        // 格式化 synonyms 字段
        const wordsToInsert = processedWords.map((processedWord) => {
          const synonymsArray = processedWord.synonyms.split(';').map(synonym => synonym.trim()).filter(synonym => synonym);
          const formattedSynonyms = `{${synonymsArray.join(',')}}`;
          return {
            word: processedWord.word,
            phonetic: processedWord.phonetic,
            part_of_speech: processedWord.part_of_speech,
            definition: processedWord.definition,
            examples: processedWord.examples,
            synonyms: formattedSynonyms,
            user_id: userId,
            list_id: ListId
          };
        });

        // 向 wordlist 表插入数据
        const { error: wordListInsertError } = await supabase
          .from('wordlist')
          .insert([{
            id: ListId,
            name: file.name,
            created_at: getBeijingTimestamp()
          }]);
        if (wordListInsertError) throw wordListInsertError;
        else console.log('wordlist 表插入成功');

        // 向 user_wordlists 表插入数据
        const { error: userWordListsInsertError } = await supabase
          .from('user_wordlists')
          .insert([{
            user_id: userId,
            wordlist_id: ListId
          }]);
        if (userWordListsInsertError) throw userWordListsInsertError;
        else console.log('user_wordlists 表插入成功');

        // 向 words 表插入数据
        const { error: wordsInsertError } = await supabase
          .from('words')
          .upsert(wordsToInsert)
          .select();
        if (wordsInsertError) throw wordsInsertError;
        else console.log('words 表插入成功');

        message.success('单词表导入成功');
      };

      reader.readAsText(file, 'UTF-8');
    } catch (error) {
      console.error('导入失败:', error); 
      message.error('单词表导入失败，请检查文件格式'); 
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

  // 处理单词搜索
  const handleWordSearch = () => {
    const fuseOptions = {
      keys: ['word', 'definition'], // 搜索的字段
      includeScore: true, // 包含匹配分数
    };

    const fuse = new Fuse(allWords, fuseOptions);
    const combinedSearchTerm = `${searchWord} ${searchdefinition}`;
    const searchResult = fuse.search(combinedSearchTerm);
    const sortedResults = searchResult.map(result => result.item);
    setSearchResults(sortedResults);
  };

  // 处理点击单词查看详情
  const handleWordClick = async (word: string) => {
    const { data, error } = await supabase
      .from('words')
      .select('word, phonetic, part_of_speech, definition, examples, synonyms')
      .eq('word', word)
      .single();

    if (error) {
      console.error('获取单词详细信息失败:', error);
      return;
    }
    setSelectedWordDetails(data);
  };

  useEffect(() => {
    handleWordSearch();
  }, [searchWord, searchdefinition, allWords]);

  return (
  <div style={{ padding: '40px', backgroundColor: '#f0f2f5', minHeight: '100vh', display: 'flex', justifyContent: 'center' }}>
    <div style={{ maxWidth: 1000, width: '100%' }}>
      {/* 单词导入 */}
      <Card
        style={{ marginBottom: '24px', borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}
        bodyStyle={{ padding: '24px' }}
      >
        <Title level={3}>📥 单词表导入</Title>
        <Paragraph>请上传一个包含单词的 CSV 文件，内容将由 AI 处理后导入数据库。</Paragraph>
        <Spin spinning={loading}>
          <Dragger
            name="file"
            multiple={false}
            showUploadList={false}
            beforeUpload={beforeCSVUpload}
            customRequest={({ file }) => handleCSVUpload(file as File)}
            accept=".csv"
            style={{
              borderRadius: 8,
              padding: 20,
              backgroundColor: '#fafafa',
            }}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined style={{ fontSize: 48, color: '#1890ff' }} />
            </p>
            <p className="ant-upload-text">点击或将 CSV 文件拖拽到此区域上传</p>
            <p className="ant-upload-hint">仅支持 .csv 格式，上传后将由 AI 自动解析</p>
          </Dragger>
        </Spin>
      </Card>

      {/* 单词查询 */}
      <Card
        style={{ marginBottom: '24px', borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}
        bodyStyle={{ padding: '24px' }}
      >
        <Title level={3}>🔍 单词查询</Title>
        <Space
          direction="horizontal"
          style={{ width: '100%', marginBottom: '20px', display: 'flex', gap: '16px' }}
          wrap
        >
          <Search
            placeholder="输入英文单词"
            value={searchWord}
            onChange={(e) => setSearchWord(e.target.value)}
            style={{ flex: 1, minWidth: 200 }}
            size="large"
            allowClear
          />
          <Search
            placeholder="输入中文释义"
            value={searchdefinition}
            onChange={(e) => setSearchdefinition(e.target.value)}
            style={{ flex: 1, minWidth: 200 }}
            size="large"
            allowClear
          />
        </Space>
        <List
          bordered
          dataSource={searchResults}
          renderItem={(item) => (
            <List.Item
              onClick={() => handleWordClick(item.word)}
              style={{ cursor: 'pointer', padding: '12px 16px' }}
            >
              <Text strong>{item.word}</Text> - {item.definition}
            </List.Item>
          )}
        />

        {/* 单词详情 */}
        {selectedWordDetails && (
          <Card
            title={`📚 ${selectedWordDetails.word} 详情`}
            style={{ marginTop: '24px', borderRadius: 8 }}
            type="inner"
          >
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="音标">{selectedWordDetails.phonetic || '—'}</Descriptions.Item>
              <Descriptions.Item label="词性">{selectedWordDetails.part_of_speech || '—'}</Descriptions.Item>
              <Descriptions.Item label="释义">{selectedWordDetails.definition || '—'}</Descriptions.Item>
              <Descriptions.Item label="例句">{selectedWordDetails.examples || '—'}</Descriptions.Item>
              <Descriptions.Item label="近义词">{selectedWordDetails.synonyms || '—'}</Descriptions.Item>
            </Descriptions>
          </Card>
        )}
      </Card>
    </div>
  </div>
  );
};

export default WordImportPage;
