import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Card, Spin, message, Segmented, Tabs, Tag, theme } from 'antd';
import type { TabsProps } from 'antd';
import supabase from '@/supabaseClient';
import { convertToBeijingTime } from '../../utils/dateUtils';
import { PageContainer } from '@ant-design/pro-layout';
import {
  BulbOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  CloseCircleFilled,
  FileTextOutlined
} from '@ant-design/icons';
import './HistoryDetail.less';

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
  const { token } = theme.useToken();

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
        breadcrumb: {},
        style: { background: token.colorBgContainer }
      }}
      footer={false}
      className="history-detail-container"
    >
      <div className="layout-container">
        {/* 左侧文章区 */}
        <div className="article-pane">
          <Card
            title="基本信息"
            bordered={false}
            headStyle={{ fontSize: 16, borderBottom: 0 }}
            className="info-card"
          >
            <div className="meta-info">
              <Tag color="geekblue">文章组</Tag>
              <span className="description">{groupInfo?.description}</span>
              <div className="timestamp">
                <ClockCircleOutlined />
                <span>{convertToBeijingTime(timestamp!)}</span>
              </div>
            </div>
          </Card>
          <Segmented
            options={articles.map(a => ({
              label: (
                <div className="segment-label">
                  <FileTextOutlined />
                  <span>{a.title}</span>
                </div>
              ),
              value: a.id
            }))}
            value={activeArticleId}
            onChange={v => setActiveArticleId(v as string)}
            className="article-switcher"
          />
          <Card
            title={activeArticle?.title}
            bordered={false}
            headStyle={{
              fontSize: 18,
              padding: '0 24px',
              borderBottom: `1px solid ${token.colorBorderSecondary}`
            }}
            className="article-card"
          >
            <div className="article-content">
              {activeArticle?.content.split('\n').map((para, i) => (
                <p key={i} className="paragraph">{para}</p>
              ))}
            </div>
          </Card>
        </div>
        {/* 右侧答题结果区 */}
        <div className="result-pane">
          <Card
            title="答题分析"
            bordered={false}
            headStyle={{
              fontSize: 18,
              padding: '0 24px',
              borderBottom: `1px solid ${token.colorBorderSecondary}`
            }}
            className="analysis-card"
          >
            <Tabs
              tabPosition="left"
              tabBarStyle={{ width: 80 }}
              items={currentQuestions.map((q, i) => ({
                label: (
                  <div className={`tab-label ${q.isCorrect ? 'correct' : 'wrong'}`}>
                    {q.isCorrect ? <CheckCircleFilled /> : <CloseCircleFilled />}
                    <span>Q{i+1}</span>
                  </div>
                ),
                key: q.id,
                children: (
                  <div className="question-detail">
                    <div className="status-tag">
                      <Tag color={q.isCorrect ? 'success' : 'error'}>
                        {q.isCorrect ? '正确' : '错误'}（第{q.paragraph_ref}段）
                      </Tag>
                    </div>

                    <h3 className="question-title">{q.question_text}</h3>

                    {/* 填空题显示逻辑 */}
                    {q.question_type === 'fill_in_blank' ? (
                      <div className="fill-blank-answers">
                        <div className="answer-comparison">
                          <div className="user-answer-section">
                            <h4 className="answer-label">您的答案：</h4>
                            <div className={`answer-box ${q.isCorrect ? 'correct-answer' : 'wrong-answer'}`}>
                              {Array.isArray(q.userAnswer) ? q.userAnswer[0] : q.userAnswer || '未作答'}
                            </div>
                          </div>
                          <div className="correct-answer-section">
                            <h4 className="answer-label">参考答案：</h4>
                            <div className="answer-box correct-reference">
                              {q.correct_answers?.values?.join(', ') || '暂无参考答案'}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* 原有的选择题显示逻辑 */
                      <div className="options-grid">
                        {q.options?.map((opt, j) => {
                          const isCorrect = q.correct_answers?.values?.includes(String.fromCharCode(65 + j)) ?? false;
                          const isUserAnswer = Array.isArray(q.userAnswer)
                            ? q.userAnswer.includes(String.fromCharCode(65 + j))
                            : q.userAnswer === String.fromCharCode(65 + j);

                          return (
                            <div
                              key={j}
                              className={`option ${isCorrect ? 'correct' : ''} ${isUserAnswer ? 'user-choice' : ''}`}
                            >
                              <span className="option-letter">{String.fromCharCode(65 + j)}.</span>
                              <span className="option-text">{opt}</span>
                              {isCorrect && <CheckCircleFilled className="correct-icon" />}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {q.explanation && (
                      <div className="explanation">
                        <div className="explanation-header">
                          <BulbOutlined />
                          <h4>题目解析</h4>
                        </div>
                        <div>
                          {q.explanation.split('\n').map((line, index) => (
                            <p key={index}>{line}</p>
                          ))}
                        </div>
                      </div>
                    )}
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
