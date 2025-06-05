import axios from 'axios';
import { message } from 'antd';

class SpeechService {
  private audioRef: HTMLAudioElement | null = null;

  async speakWord(text: string): Promise<void> {
    try {
      const response = await axios.post(
        'https://api.coze.cn/v1/audio/speech',
        {
          voice_id: "7426720361732997129",
          input: text
        },
        {
          headers: {
            "Authorization": "Bearer pat_2zpERMryul7HEZoZ7JeJ5MFNFKxo7WHI1P3nJ8XqapuKH7uVRppL7rCtEfg3StHa",
            "Content-Type": "application/json"
          },
          responseType: 'arraybuffer'
        }
      );

      const url = URL.createObjectURL(new Blob([response.data], { type: 'audio/mpeg' }));
      if (this.audioRef) {
        this.audioRef.src = url;
        this.audioRef.play();
      } else {
        const audio = new Audio(url);
        this.audioRef = audio;
        audio.play();
      }
    } catch (error) {
      console.error('Error fetching audio:', error);
      message.error('获取音频失败，请稍后重试');
    }
  }
}

export const speechService = new SpeechService();