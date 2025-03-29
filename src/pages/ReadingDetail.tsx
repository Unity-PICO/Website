import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Card, Spin, message, Segmented, Tabs, Tag } from 'antd';
import supabase from '@/supabaseClient';
import { PageContainer } from '@ant-design/pro-layout';

interface ArticleGroup {
  id: string;
  group_name: string;
  description: string;
}

interface UserResponse {
  id: string;
  question_id: string;
  response_data: string[] | string;
  is_correct: boolean;
}

interface ReadingArticle {
  id: string;
  title: string;
  content: string;
  difficulty_level: number;
}

interface ReadingQuestion {
  id: string;
  question_type: string;
  question_text: string;
  options: string[];
  correct_answers: { values: string[] };
  paragraph_ref: number;
  explanation?: string;
  article_id?: string;
}

interface EnhancedQuestion extends ReadingQuestion {
  userAnswer: string | string[];
  isCorrect: boolean;
  explanation: string;
}

const HistoryDetailPage: React.FC = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const [searchParams] = useSearchParams();
  const timestamp = searchParams.get('time');

  const [loading, setLoading] = useState(true);
  const [groupInfo, setGroupInfo] = useState<ArticleGroup>();
  const [articles, setArticles] = useState<ReadingArticle[]>([]);
  const [questions, setQuestions] = useState<EnhancedQuestion[]>([]);
  const [activeArticleId, setActiveArticleId] = useState<string>();

  // 获取用户ID
  const [userId, setUserId] = useState<string>();
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUserId(user?.id);
    };
    getUser();
  }, []);

  // 主数据加载
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // 获取文章组信息
        const { data: groupData } = await supabase
          .from('reading_groups')
          .select('*')
          .eq('id', groupId)
          .single();
        setGroupInfo(groupData);

        // 获取用户作答记录
        const { data: responses } = await supabase
          .from('user_responses_reading')
          .select('question_id, response_data, is_correct')
          .eq('user_id', userId)
          .eq('article_groups', groupId)
          .eq('created_at', timestamp);

        // 获取相关题目数据
        const questionIds = responses?.map(r => r.question_id) || [];
        const { data: questionsData } = await supabase
          .from('reading_questions')
          .select('*, article_id, explanation')
          .in('id', questionIds);

        // 合并用户答案和题目数据
        const enhancedQuestions = questionsData?.map(q => {
          const response = responses?.find(r => r.question_id === q.id);
          return {
            ...q,
            userAnswer: response?.response_data || [],
            isCorrect: response?.is_correct || false,
            explanation: q.explanation
          };
        }) || [];
        setQuestions(enhancedQuestions);

        // 获取相关文章数据
        const articleIds = [...new Set(questionsData?.map(q => q.article_id))];
        const { data: articlesData } = await supabase
          .from('reading_articles')
          .select('*')
          .in('id', articleIds);
        setArticles(articlesData || []);
        setActiveArticleId(articlesData?.[0]?.id);

      } catch (error) {
        message.error('数据加载失败');
      } finally {
        setLoading(false);
      }
    };

    if (userId) fetchData();
  }, [groupId, userId, timestamp]);

  // 当前文章相关问题
  const currentQuestions = questions.filter(q => q.article_id === activeArticleId);
  const activeArticle = articles.find(a => a.id === activeArticleId);

  return (
    <PageContainer
      header={{
        title: groupInfo?.group_name || '题目详情',
        breadcrumb: {}
      }}
      footer={false}
    >
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        height: 'calc(100vh - 64px)', // 减去头部高度
        position: 'relative'
      }}>
        {/* 上半部分 - 可滚动内容区 */}
        <div style={{
          flex: 1,
          overflow: 'auto',
          padding: 24,
          marginBottom: 8
        }}>
          <Card className="mb-4" title="基本信息">
            <p className="text-gray-600">{groupInfo?.description}</p>
            <p className="text-gray-500 text-sm mt-2">
              完成时间：{new Date(timestamp!).toLocaleString()}
            </p>
          </Card>
          <Segmented
            options={articles.map(a => ({
              label: a.title,
              value: a.id
            }))}
            value={activeArticleId}
            onChange={v => setActiveArticleId(v as string)}
            className="mb-4"
          />
          <Card title="文章内容" style={{ minHeight: 600 }}>
            {activeArticle?.content.split('\n').map((para, i) => (
              <p key={i} className="mb-4 indent-8 text-justify">{para}</p>
            ))}
          </Card>
        </div>
        {/* 下半部分 - 固定答题结果区 */}
        <div style={{
          background: '#fff',
          padding: 24,
          borderTop: '1px solid #e8e8e8',
          boxShadow: '0 -2px 8px rgba(0, 0, 0, 0.05)',
          position: 'sticky',
          bottom: 0,
          zIndex: 1,
          height: '30vh',
          overflow: 'auto'
        }}>
          <Card title="答题结果分析" bodyStyle={{ padding: 0 }}>
            <Tabs
              tabPosition="left"
              items={currentQuestions.map((q, i) => ({
                label: (
                  <span style={{ color: q.isCorrect ? '#52c41a' : '#ff4d4f' }}>
                    Q{i + 1}
                  </span>
                ),
                key: q.id,
                children: (
                  <div className="p-4">
                    <div className="mb-4">
                      <Tag color={q.isCorrect ? 'green' : 'red'}>
                        {q.isCorrect ? '正确' : '错误'}
                      </Tag>
                      <span className="ml-2 text-gray-500">（第{q.paragraph_ref}段）</span>
                    </div>

                    <p className="font-medium mb-2">{q.question_text}</p>
                    <div className="mb-4">
                      {q.options?.map((opt, j) => (
                        <div key={j} className="my-1">
                          <Tag color={
                            q.correct_answers.values.includes(String.fromCharCode(65 + j))
                              ? 'green' : 'default'
                          }>
                            {String.fromCharCode(65 + j)}. {opt}
                          </Tag>
                        </div>
                      ))}
                    </div>
                    <div className="bg-blue-50 p-3 rounded">
                      <p className="text-blue-800">
                        <span className="font-medium">你的答案：</span>
                        {Array.isArray(q.userAnswer)
                          ? q.userAnswer.join(', ')
                          : q.userAnswer}
                      </p>
                      {q.explanation && (
                        <p className="mt-2 text-blue-800">
                          <span className="font-medium">解析：</span>
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  </div>
                )
              }))}
            />
          </Card>
        </div>
      </div>
    </PageContainer>
  );
};

export default HistoryDetailPage;
