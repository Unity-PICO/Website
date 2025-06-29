import supabase from '@/supabaseClient';
import { getBeijingTimestamp } from '../utils/dateUtils';
import XfyunSpeechEvaluation from './xfyunSpeechEvaluation';
import { message } from 'antd';

export interface SpeakingQuestion {
  id: number;
  part: number;
  topic: string;
  question: string;
  difficulty: number;
  tags: string[];
  source: string;
  created_at: string;
  updated_at: string;
}

export interface SpeakingEvaluation {
  id: number;
  question_id: number;
  audio_url: string;
  total_score: number;      // 总分
  feedback: string;
  accuracy_score: number;   // 准确度分
  standard_score: number;   // 标准度分
  fluency_score: number;    // 流利度分
  integrity_score: number;  // 完整度分
  created_at: string;
  
  // 兼容旧字段
  score?: number;
  accuracy?: number;
  fluency?: number;
  completeness?: number;
  expansion?: number;
}

export const getRandomSpeakingQuestion = async (): Promise<SpeakingQuestion> => {
  try {
    // 首先获取总数
    const { count, error: countError } = await supabase
      .from('speaking_question')
      .select('*', { count: 'exact', head: true });

    if (countError) {
      throw countError;
    }

    if (!count) {
      throw new Error('没有找到口语题目');
    }

    // 生成随机偏移量
    const randomOffset = Math.floor(Math.random() * count);

    // 使用偏移量获取随机题目
    const { data, error } = await supabase
      .from('speaking_question')
      .select('*')
      .range(randomOffset, randomOffset)
      .single();

    if (error) {
      throw error;
    }

    if (!data) {
      throw new Error('没有找到口语题目');
    }

    return data;
  } catch (error) {
    console.error('获取随机口语题目失败:', error);
    throw error;
  }
};

export const uploadSpeakingRecording = async (
  questionId: number,
  audioBlob: Blob,
  questionText?: string
): Promise<SpeakingEvaluation> => {
  try {
    // 创建音频URL用于播放
    const audioUrl = URL.createObjectURL(audioBlob);
    
    // 使用讯飞语音评测
    if (questionText) {
      try {
        const xfyunEvaluator = new XfyunSpeechEvaluation();
        
        // 为英文文本添加特殊标记，确保格式正确
        // 根据讯飞文档，英文评测需要确保文本格式符合要求
        let formattedText = questionText.trim();
        
        // 移除可能导致问题的特殊字符，只保留英文字母、数字和基本标点
        formattedText = formattedText.replace('，', ',').replace('。', '.').replace(/[^a-zA-Z0-9\s.,!?;:'-]/g, '');
        // 讯飞要求英文评测文本以"[content]"开头,文本前加入UTF-8 BOM标记
        formattedText = `\uFEFF[content]${formattedText}`;
        
        // 确保文本长度在限制范围内（英文建议100个字符以内）
        if (formattedText.length > 100) {
          formattedText = formattedText.substring(0, 100).trim();
        }

        console.log('=== 调用讯飞语音评测 ===');
        console.log('原始文本:', questionText);
        console.log('格式化文本:', formattedText);
        console.log('文本长度:', formattedText.length);
        console.log('评测参数:', {
          category: 'read_sentence',
          language: 'en_vip',
          audioFormat: 'audio/L16;rate=16000',
          textLength: formattedText.length
        });
        console.log('========================');
        
        const result = await xfyunEvaluator.evaluate(
          audioBlob,
          formattedText,
          'read_sentence', // 改回句子朗读评测，更适合短文本
          'en_vip' // 英语评测
        );
        
        const parsedResult = xfyunEvaluator.parseEvaluationResult(result);
        
        // 生成详细反馈
        const feedback = generateDetailedFeedback(
          parsedResult.accuracyScore,
          parsedResult.standardScore,
          parsedResult.fluencyScore,
          parsedResult.integrityScore,
          parsedResult.totalScore
        );
        
        const evaluation: SpeakingEvaluation = {
          id: Math.floor(Math.random() * 1000),
          question_id: questionId,
          audio_url: audioUrl,
          score: Math.round(parsedResult.totalScore),
          feedback,
          accuracy_score: Math.round(parsedResult.accuracyScore),
          standard_score: Math.round(parsedResult.standardScore),
          fluency_score: Math.round(parsedResult.fluencyScore),
          completeness: Math.round(parsedResult.integrityScore),
          expansion: Math.round((parsedResult.totalScore + parsedResult.fluencyScore) / 2), // 基于总分和流畅度计算思路拓展
          created_at: getBeijingTimestamp()
        };
        
        message.success('语音评测完成！');
        return evaluation;
      } catch (xfyunError) {
        console.warn('讯飞语音评测失败，使用模拟评测:', xfyunError);
        message.warning('语音评测服务暂时不可用，使用模拟评测结果');
        
        // 降级到模拟评测
        return generateMockEvaluation(questionId, audioUrl);
      }
    } else {
      // 没有题目文本时使用模拟评测
      return generateMockEvaluation(questionId, audioUrl);
    }
  } catch (error) {
    console.error('上传录音失败:', error);
    throw error;
  }
};

// 生成模拟评测结果
const generateMockEvaluation = (questionId: number, audioUrl: string): SpeakingEvaluation => {
  const accuracy = Math.floor(Math.random() * 20) + 80;
  const standard = Math.floor(Math.random() * 20) + 80;
  const fluency = Math.floor(Math.random() * 20) + 80;
  const completeness = Math.floor(Math.random() * 20) + 80;
  const expansion = Math.floor(Math.random() * 20) + 80;
  const score = Math.round((accuracy + fluency + completeness + expansion) / 4);
  
  return {
    id: Math.floor(Math.random() * 10000),
    question_id: questionId,
    audio_url: audioUrl,
    total_score: score,
    feedback: generateDetailedFeedback(accuracy, standard, fluency, completeness, score),
    accuracy_score: accuracy,
    standard_score: standard,
    fluency_score: fluency,
    integrity_score: completeness,
    created_at: getBeijingTimestamp(),
    // 兼容旧字段
    score,
    accuracy,
    fluency,
    completeness,
    expansion
  };
};

// 生成详细反馈
const generateDetailedFeedback = (
  accuracy: number,
  standard: number,
  fluency: number,
  completeness: number,
  totalScore: number
): string => {

  // 定义评分等级
  const level1 = 85; // 优秀
  const level2 = 75; // 良好
  const level3 = 65; // 中等

  const getScoreLevel = (score: number) => {
    if (score >= level1) return '优秀';
    if (score >= level2) return '良好';
    if (score >= level3) return '中等';
    return '需要改进';
  };
  
  const accuracyLevel = getScoreLevel(accuracy);
  const standardLevel = getScoreLevel(standard);
  const fluencyLevel = getScoreLevel(fluency);
  const completenessLevel = getScoreLevel(completeness);

  const accuracyFeedback = accuracy >= level1
    ? '发音清晰准确，语音语调自然。'
    : accuracy >= level2
    ? '发音基本准确，个别音素需要注意。建议多练习元音和辅音的发音。'
    : '发音需要改进，建议跟读标准发音，注意口型和舌位。';

  const standardFeedback = standard >= level1
    ? '语法结构正确，使用了丰富的词汇。'
    : standard >= level2
    ? '语法基本正确，个别用法需要注意。建议多阅读优秀范文。'
    : '语法错误较多，建议加强语法基础知识的学习。';

  const fluencyFeedback = fluency >= level1
    ? '语速适中，表达流畅自然。'
    : fluency >= level2
    ? '表达较为流畅，偶有停顿。建议增强语言连贯性。'
    : '表达不够流畅，建议多练习连读和语音节奏。';

  const completenessFeedback = completeness >= level1
    ? '回答完整，结构清晰。'
    : completeness >= level2
    ? '回答基本完整，可以增加更多细节。'
    : '回答不够完整，建议围绕主题展开更多内容。';

  return `【总体评价】${getScoreLevel(totalScore)}（${Math.round(totalScore)}分）
【准确度 - ${accuracyLevel}（${Math.round(accuracy)}分）】${accuracyFeedback}
【标准度 - ${standardLevel}（${Math.round(standard)}分）】${standardFeedback}
【流畅度 - ${fluencyLevel}（${Math.round(fluency)}分）】${fluencyFeedback}
【改进建议】${totalScore >= level1 ? '继续保持，可以尝试更复杂的表达方式。' : totalScore >= level2 ? '整体表现良好，注意提高薄弱环节。' : '建议多练习基础发音和表达，循序渐进提高口语水平。'}`;
};

export const getSpeakingEvaluation = async (
  evaluationId: number
): Promise<SpeakingEvaluation> => {
  try {
    // 模拟获取评测报告（10分制）
    const accuracy = Math.floor(Math.random() * 3) + 8;
    const fluency = Math.floor(Math.random() * 3) + 8;
    const completeness = Math.floor(Math.random() * 3) + 8;
    const standard = Math.floor(Math.random() * 3) + 8;
    const totalScore = Math.floor(Math.random() * 3) + 8;
    
    const evaluation: SpeakingEvaluation = {
      id: evaluationId,
      question_id: Math.floor(Math.random() * 1000),
      audio_url: "https://example.com/audio.mp3",
      total_score: totalScore,
      feedback: "你的发音清晰，语速适中。建议在语法结构上多加练习，可以尝试使用更丰富的词汇。",
      accuracy_score: accuracy,
      standard_score: standard,
      fluency_score: fluency,
      integrity_score: completeness,
      created_at: getBeijingTimestamp(),
      // 兼容旧字段
      score: totalScore,
      accuracy,
      fluency,
      completeness,
      expansion: Math.floor(Math.random() * 3) + 8
    };

    // 在实际应用中，这里应该从数据库获取真实的评测报告
    // const { data, error } = await supabase
    //   .from('speaking_evaluation')
    //   .select('*')
    //   .eq('id', evaluationId)
    //   .single();

    // if (error) throw error;
    // return data;

    return evaluation;
  } catch (error) {
    console.error('获取评测报告失败:', error);
    throw error;
  }
};