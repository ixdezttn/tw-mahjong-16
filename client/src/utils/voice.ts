// 國語報牌語音管理器
// 預留擴充路徑：將錄製好的 MP3 放入 client/public/audio/zh-TW/{voiceKey}.mp3
// 例如：m1.mp3(一萬)、w1.mp3(東風)、d1.mp3(紅中)、chow.mp3(吃)、pong.mp3(碰)、kong.mp3(槓)、hu.mp3(胡了)、tsumo.mp3(自摸)、flower.mp3(補花)
// 若尚未放入對應 MP3，會自動退回瀏覽器內建 Web Speech API (zh-TW) 朗讀國語報牌。

class VoiceManager {
  enabled = true;
  private missingKeys = new Set<string>();

  speak(text: string, voiceKey?: string): void {
    if (!this.enabled || typeof window === 'undefined') return;

    if (voiceKey && !this.missingKeys.has(voiceKey)) {
      const audio = new Audio(`/audio/zh-TW/${voiceKey}.mp3`);
      audio.volume = 0.9;
      audio
        .play()
        .catch(() => {
          // 找不到自訂 MP3 時快取起來，並改用瀏覽器國語語音
          this.missingKeys.add(voiceKey);
          this.speakWithTTS(text);
        });
      return;
    }

    this.speakWithTTS(text);
  }

  private speakWithTTS(text: string): void {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-TW';
      utter.rate = 1.18;
      utter.pitch = 1.12;
      utter.volume = 0.9;

      const voices = window.speechSynthesis.getVoices();
      const twVoice =
        voices.find((v) => v.lang.toLowerCase().includes('zh-tw')) ??
        voices.find((v) => v.lang.toLowerCase().startsWith('zh'));
      if (twVoice) utter.voice = twVoice;

      window.speechSynthesis.speak(utter);
    } catch {
      // 忽略部分瀏覽器未啟用 TTS 的錯誤
    }
  }
}

export const voiceManager = new VoiceManager();
