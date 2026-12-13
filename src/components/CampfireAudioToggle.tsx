import React, { useEffect, useRef, useState } from 'react';
import { PixelCampfireIcon } from './HiBitSprites';

// 篝火音乐：播放上传的 MP3（public/audio/campfire.mp3），循环播放。
// 用 fetch() 取字节、再用 Blob 地址播放，不用 new Audio(链接)：
// 原生媒体加载在某些预览外壳里会绕过资源通道，直接播放会失败、
// 按钮回落到“音效不可用”。fetch() 在桌面和手机上都能解析本地资源，
// Blob 也避开了内容类型/分段请求的问题。
// 13MB 文件在访客点按钮前不下载，Blob 会缓存，后面切换立刻响。
const AUDIO_URL = '/audio/campfire.mp3';

export default function CampfireAudioToggle() {
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const fetchingRef = useRef(false);
  const wantedRef = useRef(false);

  useEffect(() => {
    const audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audioRef.current = audio;
    audio.addEventListener('play', () => {
      setPlaying(true);
      setLoading(false);
    });
    audio.addEventListener('pause', () => setPlaying(false));
    audio.addEventListener('error', () => {
      if (wantedRef.current && audio.src) {
        setUnavailable(true);
        setPlaying(false);
        setLoading(false);
      }
    });
    return () => {
      audio.pause();
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      audioRef.current = null;
    };
  }, []);

  const playAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const attempt = audio.play();
    if (attempt && attempt.catch) {
      attempt.catch((err: unknown) => {
        // pause() 打断等待中的 play() 会以 AbortError 拒绝，
        // 那是访客自己关掉，不是播放失败。
        if (err && (err as Error).name === 'AbortError') return;
        setUnavailable(true);
        setPlaying(false);
        setLoading(false);
      });
    }
  };

  const loadThenPlay = () => {
    setLoading(true);
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    fetch(AUDIO_URL)
      .then((r) => {
        if (!r.ok) throw new Error('audio ' + r.status);
        return r.blob();
      })
      .then((blob) => {
        fetchingRef.current = false;
        const audio = audioRef.current;
        if (!audio) return;
        blobUrlRef.current = URL.createObjectURL(
          blob.type ? blob : new Blob([blob], { type: 'audio/mpeg' }),
        );
        audio.src = blobUrlRef.current;
        setLoading(false);
        if (wantedRef.current) playAudio();
      })
      .catch(() => {
        // fetch 失败时最后用直链兜底，直链在原生媒体能直达资源的地方可以播。
        fetchingRef.current = false;
        setLoading(false);
        const audio = audioRef.current;
        if (!audio) return;
        if (!wantedRef.current) return;
        audio.src = AUDIO_URL;
        playAudio();
      });
  };

  const handleToggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing || loading || !audio.paused) {
      wantedRef.current = false;
      audio.pause();
      setPlaying(false);
      setLoading(false);
    } else {
      setUnavailable(false);
      wantedRef.current = true;
      if (blobUrlRef.current || audio.src) playAudio();
      else loadThenPlay();
    }
  };

  const label = playing ? '弦音轻响中' : loading ? '弦音加载中…' : unavailable ? '音效不可用' : '篝火弦音';

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={playing}
      aria-label={playing ? '关闭篝火弦音' : '开启篝火弦音'}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] border transition-colors text-xs whitespace-nowrap shrink-0 cursor-pointer ${
        playing || loading
          ? 'border-[#B44A1F] text-[#B44A1F] bg-[#B44A1F]/6 dark:border-[#E37E4E] dark:text-[#E37E4E] dark:bg-[#E37E4E]/10'
          : 'border-[#2A2018]/15 dark:border-white/15 text-[#5C4E3E] dark:text-[#A3A8B3] hover:text-[#2A2018] dark:hover:text-[#F2F0EB]'
      }`}
    >
      <PixelCampfireIcon className={`w-3.5 h-3.5 shrink-0 ${playing ? '' : 'opacity-75 grayscale'}`} />
      <span>{label}</span>
    </button>
  );
}
