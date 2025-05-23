import { UploadOutlined } from '@ant-design/icons'; 
import { Button, Card, Form, message, Spin, Typography, Upload, Input, List, Space } from 'antd'; 
import Papa from 'papaparse'; 
import React, { useState, useEffect } from 'react'; 
import supabase from '../supabaseClient'; 
import axios from 'axios'; 
import Fuse from 'fuse.js'; // 引入 fuse.js
import { CozeAPI, ChatEventType } from '@coze/api';
const { Title, Paragraph, Text } = Typography;
const { Search } = Input;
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

  // 获取用户 ID
  const fetchUserId = async () => {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) {
      console.error('获取用户信息失败:', error);
      message.error('获取用户信息失败，请重新登录');
    } else if (user) {
      setUserId(user.id);
    } else {
      console.log('用户未登录');
      message.warning('请先登录再导入单词');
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

  // 在组件挂载时获取用户 ID
  useEffect(() => {fetchUserId();}, []);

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
                      "role": "user",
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

        // 添加 ID 信息
        let Id = 1;
        const wordToIdMap = new Map<string, number>();
        for (const processedWord of processedWords) {
          if (!wordToIdMap.has(processedWord?.word)) {
            wordToIdMap.set(processedWord.word, Id++);
          }
        }
        const words = processedWords.map((processedWord) => {
          const synonymIds = processedWord.synonyms.split(',').map((synonymStr: string) => {
            const synonyms: string[] = synonymStr.split(',');
            const ids: string = synonyms
              .map((synonym) => wordToIdMap.get(synonym.trim()))
              .filter((id): id is number => id !== undefined)
              .join(',');
            return ids;
          }).join(';');
        console.log("单词信息解析完成");  // 打印成功信息

          return {
            id: wordToIdMap.get(processedWord.word)!,
            word: processedWord.word,
            phonetic: processedWord.phonetic,
            part_of_speech: processedWord.part_of_speech,
            definition: processedWord.definition,
            examples: processedWord.examples,
            synonyms: processedWord.synonyms,
            synonym_ids: synonymIds,
            user_id: userId 
          };
        });

        for (const _word of words) {
          const { data: existingWordData, error: selectError } = await supabase
            .from('words_test')
            .select('*')
            .eq('word', _word.word);

          if (selectError) {
            throw selectError;
          }

          if (existingWordData.length === 0) {
            const { error: insertError } = await supabase.from('words_test').insert(_word); 
            if (insertError) throw insertError; 
          } else if (existingWordData.length === 1) { 
            const { error: updateError } = await supabase.from('words_test').update(_word).eq('word', _word.word);
            if (updateError) throw updateError; 
          } else {
            throw new Error(`数据库中存在多个 "${_word.word}" 单词记录，请检查数据。`);
          } 
        }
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
    <div style={{ padding: '20px', backgroundColor: '#f0f2f5', minHeight: '100vh' }}>
      <Card style={{ marginBottom: '20px' }}>
        <Title level={3}>单词表导入</Title>
        <Paragraph>请上传一个包含单词的 CSV 文件，文件内容将由 AI 处理后导入数据库。</Paragraph>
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
      <Card style={{ marginBottom: '20px' }}>
        <Title level={3}>单词查询</Title>
        <Space direction="horizontal" style={{ width: '100%', marginBottom: '16px' }}>
          <Search
            placeholder="输入单词"
            value={searchWord}
            onChange={(e) => setSearchWord(e.target.value)}
            style={{ width: '50%' }}
          />
          <Search
            placeholder="输入中文释义"
            value={searchdefinition}
            onChange={(e) => setSearchdefinition(e.target.value)}
            style={{ width: '50%' }}
          />
        </Space>
        <List
          dataSource={searchResults}
          renderItem={(item) => (
            <List.Item onClick={() => handleWordClick(item.word)} style={{ cursor: 'pointer' }}>
              <Text strong>{item.word}</Text> - {item.definition}
            </List.Item>
          )}
        />
        {selectedWordDetails && (
          <Card title={`${selectedWordDetails.word} 详情`} style={{ marginTop: '16px' }}>
            <Text type="secondary">音标: {selectedWordDetails.phonetic}</Text>
            <br />
            <Text type="secondary">词性: {selectedWordDetails.part_of_speech}</Text>
            <br />
            <Text type="secondary">释义: {selectedWordDetails.definition}</Text>
            <br />
            <Text type="secondary">例句: {selectedWordDetails.examples}</Text>
            <br />
            <Text type="secondary">近义词: {selectedWordDetails.synonyms}</Text>
          </Card>
        )}
      </Card>
    </div>
  );
};

export default WordImportPage;
