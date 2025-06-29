import CryptoJS from 'crypto-js';
import { message } from 'antd';

// 讯飞语音评测配置
interface XfyunConfig {
  appId: string;
  apiSecret: string;
  apiKey: string;
  hostUrl: string;
}

// 评测参数
interface EvaluationParams {
  category: 'read_syllable' | 'read_word' | 'read_sentence' | 'read_chapter' | 'simple_expression' | 'picture_talk' | 'topic' | 'retell' | 'picture_talk' | 'oral_translation';
  sub: 'ise';
  ent: 'cn_vip' | 'en_vip';
  cmd?: 'ssb';
  auf: 'audio/L16;rate=16000';
  aue: 'raw';
  text?: string; // 待评测文本
  ttp_skip: boolean;
  // 移除 vad_eos 字段，因为API不支持
}

// 评测结果接口
interface XfyunEvaluationResult {
  ret: number;
  sid: string;
  data?: {
    read_syllable?: any;
    read_word?: any;
    read_sentence?: {
      rec_paper: {
        read_chapter: {
          rec_paper: {
            read_sentence: Array<{
              beg_pos: number;
              end_pos: number;
              content: string;
              total_score: number;
              accuracy_score: number;
              standard_score: number;
              fluency_score: number;
              integrity_score: number;
              phone: Array<{
                beg_pos: number;
                end_pos: number;
                content: string;
                dp_message: number;
                time_len: number;
              }>;
              word: Array<{
                beg_pos: number;
                end_pos: number;
                content: string;
                dp_message: number;
                time_len: number;
                total_score: number;
                phone: Array<{
                  beg_pos: number;
                  end_pos: number;
                  content: string;
                  dp_message: number;
                  time_len: number;
                }>;
              }>;
            }>;
          };
        };
      };
    };
  };
}

class XfyunSpeechEvaluation {
  private config: XfyunConfig;

  constructor() {
    this.config = {
      appId: process.env.UMI_APP_XFYUN_APP_ID || '',
      apiSecret: process.env.UMI_APP_XFYUN_API_SECRET || '',
      apiKey: process.env.UMI_APP_XFYUN_API_KEY || '',
      hostUrl: 'https://ise-api.xfyun.cn/v2/open-ise'
    };
    
    // 调试：输出环境变量
    console.log('=== 讯飞语音评测环境变量调试 ===');
    console.log('REACT_APP_XFYUN_APP_ID:', process.env.UMI_APP_XFYUN_APP_ID);
    console.log('REACT_APP_XFYUN_API_SECRET:', process.env.UMI_APP_XFYUN_API_SECRET ? '已设置' : '未设置');
    console.log('REACT_APP_XFYUN_API_KEY:', process.env.UMI_APP_XFYUN_API_KEY ? '已设置' : '未设置');
    console.log('配置对象:', {
      appId: this.config.appId || '空值',
      apiSecret: this.config.apiSecret ? '已配置' : '空值',
      apiKey: this.config.apiKey ? '已配置' : '空值',
      hostUrl: this.config.hostUrl
    });
    console.log('================================');
  }

  // 生成鉴权URL
  private generateAuthUrl(): string {
    const url = new URL(this.config.hostUrl);
    const host = url.host;
    const path = url.pathname;
    
    // 生成RFC1123格式的时间戳
    const date = new Date().toUTCString();
    
    // 拼接字符串
    const signatureOrigin = `host: ${host}\ndate: ${date}\nGET ${path} HTTP/1.1`;
    
    // 进行hmac-sha256加密
    const signature = CryptoJS.HmacSHA256(signatureOrigin, this.config.apiSecret);
    const signatureBase64 = CryptoJS.enc.Base64.stringify(signature);
    
    // 构造authorization
    const authorizationOrigin = `api_key="${this.config.apiKey}", algorithm="hmac-sha256", headers="host date request-line", signature="${signatureBase64}"`;
    const authorization = CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(authorizationOrigin));
    
    // 构造鉴权参数
    const params = new URLSearchParams({
      authorization,
      date,
      host
    });
    
    return `${this.config.hostUrl}?${params.toString()}`;
  }

  // 音频转Base64
  private async audioToBase64(audioBlob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const arrayBuffer = reader.result as ArrayBuffer;
        const uint8Array = new Uint8Array(arrayBuffer);
        
        // 分块处理大型数组，避免栈溢出
        let binaryString = '';
        const chunkSize = 8192; // 8KB chunks
        
        for (let i = 0; i < uint8Array.length; i += chunkSize) {
          const chunk = uint8Array.slice(i, i + chunkSize);
          binaryString += String.fromCharCode(...chunk);
        }
        
        const base64 = btoa(binaryString);
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(audioBlob);
    });
  }

  // 音频格式转换（WebM转PCM）
  private async convertAudioToPCM(audioBlob: Blob): Promise<Blob> {
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const arrayBuffer = await audioBlob.arrayBuffer();
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
      
      // 转换为16kHz单声道PCM
      const sampleRate = 16000;
      const channels = 1;
      const length = Math.floor(audioBuffer.duration * sampleRate);
      const pcmData = new Float32Array(length);
      
      // 重采样到16kHz
      const ratio = audioBuffer.sampleRate / sampleRate;
      for (let i = 0; i < length; i++) {
        const index = Math.floor(i * ratio);
        if (index < audioBuffer.length) {
          pcmData[i] = audioBuffer.getChannelData(0)[index];
        }
      }
      
      // 转换为16位PCM
      const pcm16 = new Int16Array(length);
      for (let i = 0; i < length; i++) {
        pcm16[i] = Math.max(-32768, Math.min(32767, Math.floor(pcmData[i] * 32767)));
      }
      
      return new Blob([pcm16.buffer], { type: 'audio/pcm' });
    } catch (error) {
      console.error('音频转换失败:', error);
      throw new Error('音频格式转换失败');
    }
  }

  // 执行语音评测
  async evaluate(
    audioBlob: Blob,
    text: string,
    category: EvaluationParams['category'] = 'read_chapter',
    language: 'cn_vip' | 'en_vip' = 'en_vip'
  ): Promise<XfyunEvaluationResult> {
    try {
      // 检查配置
      if (!this.config.appId || !this.config.apiSecret || !this.config.apiKey) {
        throw new Error('讯飞语音评测配置不完整，请检查环境变量');
      }

      // 转换音频格式
      const pcmBlob = await this.convertAudioToPCM(audioBlob);
      const audioBase64 = await this.audioToBase64(pcmBlob);
      
      // 构造评测参数（移除不支持的字段）
      const businessParams = {
        category,
        sub: 'ise',
        ent: language,
        cmd: 'ssb',
        auf: 'audio/L16;rate=16000',
        aue: 'raw',
        text: text,
        ttp_skip: true
        // 移除 vad_eos 字段，因为API不支持
      };
      
      // 生成鉴权URL
      const authUrl = this.generateAuthUrl();
      
      // 构造WebSocket连接
      return new Promise((resolve, reject) => {
        const ws = new WebSocket(authUrl.replace('https://', 'wss://').replace('http://', 'ws://'));
        let result: XfyunEvaluationResult | null = null;
        
        ws.onopen = () => {
          // 第一帧：发送参数配置
          const frame1 = {
            common: {
              app_id: this.config.appId
            },
            business: {
              sub: 'ise',
              ent: businessParams.ent,
              category: businessParams.category,
              text: businessParams.text,
              tte: 'utf-8',
              rstcd: 'utf8',
              ttp_skip: true,
              cmd: 'ssb',
              aue: 'raw',
              auf: 'audio/L16;rate=16000'
            },
            data: {
              status: 0
            }
          };
          
          console.log('=== 向讯飞发送的参数 ===');
          console.log('第一帧配置参数:', JSON.stringify(frame1, null, 2));
          console.log('业务参数详情:', {
            category: businessParams.category,
            language: businessParams.ent,
            originalText: text,
            encodedText: businessParams.text,
            audioFormat: businessParams.auf,
            audioEncoding: businessParams.aue
          });
          console.log('========================');
          
          ws.send(JSON.stringify(frame1));
          
          // 音频数据分片发送
          const maxChunkSize = 20000; // 设置每片最大20KB，小于26KB限制
          const audioChunks = [];
          
          // 将音频数据分割成小块
          for (let i = 0; i < audioBase64.length; i += maxChunkSize) {
            audioChunks.push(audioBase64.slice(i, i + maxChunkSize));
          }
          
          console.log(`音频数据总长度: ${audioBase64.length}, 分割成 ${audioChunks.length} 片`);
          
          let frameIndex = 0;
          
          const sendAudioFrame = () => {
            if (frameIndex < audioChunks.length) {
              const isFirstFrame = frameIndex === 0;
              const isLastFrame = frameIndex === audioChunks.length - 1;
              
              const audioFrame = {
                business: {
                  aus: isFirstFrame ? 1 : (isLastFrame ? 4 : 2),
                  cmd: 'auw',
                  aue: 'raw'
                },
                data: {
                  status: isLastFrame ? 2 : 1,
                  data: audioChunks[frameIndex]
                }
              };
              
              console.log(`=== 向讯飞发送音频帧 ${frameIndex + 1}/${audioChunks.length} ===`);
              console.log(`音频帧参数:`, {
                aus: audioFrame.business.aus,
                cmd: audioFrame.business.cmd,
                aue: audioFrame.business.aue,
                status: audioFrame.data.status,
                dataLength: audioChunks[frameIndex].length,
                isFirstFrame,
                isLastFrame
              });
              console.log('=======================================');
              
              ws.send(JSON.stringify(audioFrame));
              
              frameIndex++;
              
              if (frameIndex < audioChunks.length) {
                setTimeout(sendAudioFrame, 50); // 每50ms发送一帧
              }
              // 注意：不需要额外的结束帧，最后一个音频帧的 status: 2 已经表示结束
            }
          };
          
          setTimeout(sendAudioFrame, 100);
        };
        
        ws.onmessage = (event) => {
          console.log('收到原始响应:', event.data);
          
          // 检查响应格式
          if (typeof event.data === 'string' && event.data.trim().startsWith('<?xml')) {
            console.error('收到XML错误响应:', event.data);
            reject(new Error('API返回XML错误响应，请检查请求参数'));
            return;
          }
          
          try {
            const response = JSON.parse(event.data);
            console.log('解析后的响应:', response);
            
            if (response.code === 0) {
              if (response.data && response.data.data) {
                // 解码base64得到XML数据
                const xmlData = atob(response.data.data);
                console.log('解码后的XML数据:', xmlData);
                
                // 讯飞API返回的是XML格式的评测结果，需要解析XML
                // 这里先返回原始XML数据，后续可以添加XML解析逻辑
                result = {
                  ret: 0,
                  sid: response.sid,
                  data: {
                    xml: xmlData,
                    // 可以在这里添加XML解析后的结构化数据
                  }
                };
                console.log('评测结果:', result);
                
                // 收到评测结果后立即关闭连接并返回结果
                ws.close();
                resolve(result);
                return;
              }
            } else {
              console.error('API返回错误:', response);
              ws.close();
              reject(new Error(`评测失败: ${response.message || '未知错误'} (错误码: ${response.code})`));
              return;
            }
          } catch (error) {
            console.error('解析响应失败:', error);
            console.error('原始响应数据:', event.data);
            reject(new Error(`响应解析失败: ${error.message}`));
          }
        };
        
        ws.onclose = () => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error('评测连接关闭，未收到结果'));
          }
        };
        
        ws.onerror = (error) => {
          console.error('WebSocket错误:', error);
          reject(new Error('网络连接错误'));
        };
        
        // 设置超时
        setTimeout(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.close();
            reject(new Error('评测超时'));
          }
        }, 30000);
      });
    } catch (error) {
      console.error('语音评测失败:', error);
      throw error;
    }
  }

  // 解析评测结果
  parseEvaluationResult(result: XfyunEvaluationResult) {
    if (!result.data) {
      throw new Error('评测结果格式错误');
    }

    // 处理新的XML格式数据
    if (result.data.xml) {
      try {
        // 简单的XML解析，提取关键评分信息
        const xmlData = result.data.xml;
        
        // 提取read_chapter部分
        const readChapterMatch = xmlData.match(/<read_chapter\b([^>]*)?>/)[0];

        // 使用正则表达式提取评分信息
        const totalScoreMatch = readChapterMatch.match(/total_score="([^"]+)"/);
        const accuracyScoreMatch = readChapterMatch.match(/accuracy_score="([^"]+)"/);
        const fluencyScoreMatch = readChapterMatch.match(/fluency_score="([^"]+)"/);
        const integrityScoreMatch = readChapterMatch.match(/integrity_score="([^"]+)"/);
        const standardScoreMatch = readChapterMatch.match(/standard_score="([^"]+)"/);

        return {
          totalScore: totalScoreMatch ? parseFloat(totalScoreMatch[1]) * 20: 0,
          accuracyScore: accuracyScoreMatch ? parseFloat(accuracyScoreMatch[1]) * 20: 0,
          standardScore: standardScoreMatch ? parseFloat(standardScoreMatch[1]) * 20: 0,
          fluencyScore: fluencyScoreMatch ? parseFloat(fluencyScoreMatch[1]) * 20: 0,
          integrityScore: integrityScoreMatch ? parseFloat(integrityScoreMatch[1]) * 20: 0,
          xmlData: xmlData, // 保留原始XML数据供进一步分析
        };
      } catch (error) {
        console.error('XML解析失败:', error);
        throw new Error('XML评测结果解析失败');
      }
    }

    // 兼容旧的JSON格式（如果有的话）
    if (result.data.read_sentence) {
      const sentences = result.data.read_sentence.rec_paper.read_chapter.rec_paper.read_sentence;
      if (!sentences || sentences.length === 0) {
        throw new Error('未找到评测结果');
      }

      const sentence = sentences[0];
      
      return {
         totalScore: sentence.total_score || 0,
         accuracyScore: sentence.accuracy_score || 0,
         standardScore: sentence.standard_score || 0,
         fluencyScore: sentence.fluency_score || 0,
         integrityScore: sentence.integrity_score || 0,
         words: sentence.word || [],
         phones: sentence.phone || []
       };
     }

     // 如果既没有XML也没有read_sentence，抛出错误
     throw new Error('不支持的评测结果格式');
  }
}

export default XfyunSpeechEvaluation;
export type { XfyunEvaluationResult, EvaluationParams };