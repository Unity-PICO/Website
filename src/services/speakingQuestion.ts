import supabase from '@/supabaseClient';
import { getBeijingTimestamp } from '../utils/dateUtils';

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
  score: number;
  feedback: string;
  accuracy: number;    // 准确度
  fluency: number;     // 流畅度
  completeness: number; // 完整度
  expansion: number;   // 思路拓展
  created_at: string;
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
  audioBlob: Blob
): Promise<SpeakingEvaluation> => {
  try {
    // 模拟上传录音文件
    const audioUrl = URL.createObjectURL(audioBlob);
    
    // 生成模拟评测报告
    const evaluation: SpeakingEvaluation = {
      id: Math.floor(Math.random() * 1000),
      question_id: questionId,
      audio_url: audioUrl,
      score: Math.floor(Math.random() * 20) + 80, // 80-100的随机分数
      feedback: `【准确度】发音清晰，用词准确。建议注意一些专业词汇的发音，可以多加练习。
【流畅度】语速适中，表达自然。建议在句子之间的连接上可以更加流畅，适当使用过渡词。
【完整度】回答结构完整，包含了必要的要点。建议在细节描述上可以更加丰富。
【思路合理性】逻辑清晰，论证充分。建议可以多举一些具体的例子来支持你的观点。`,
      accuracy: Math.floor(Math.random() * 20) + 80,
      fluency: Math.floor(Math.random() * 20) + 80,
      completeness: Math.floor(Math.random() * 20) + 80,
      expansion: Math.floor(Math.random() * 20) + 80,
      created_at: getBeijingTimestamp()
    };

    return evaluation;
  } catch (error) {
    console.error('上传录音失败:', error);
    throw error;
  }
};

export const getSpeakingEvaluation = async (
  evaluationId: number
): Promise<SpeakingEvaluation> => {
  try {
    // 模拟获取评测报告
    const evaluation: SpeakingEvaluation = {
      id: evaluationId,
      question_id: Math.floor(Math.random() * 1000),
      audio_url: "https://example.com/audio.mp3",
      score: Math.floor(Math.random() * 20) + 80,
      feedback: "你的发音清晰，语速适中。建议在语法结构上多加练习，可以尝试使用更丰富的词汇。",
      accuracy: Math.floor(Math.random() * 20) + 80,
      fluency: Math.floor(Math.random() * 20) + 80,
      completeness: Math.floor(Math.random() * 20) + 80,
      expansion: Math.floor(Math.random() * 20) + 80,
      created_at: getBeijingTimestamp()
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