'use client';

import { useRef, useState, useEffect, useCallback } from 'react';
import { motion, useMotionValue, useTransform, useSpring, useAnimation, AnimatePresence } from 'framer-motion';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';

type Expression = 'normal' | 'happy' | 'sad';

export default function SlimeBot() {
  const containerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const bodyControls = useAnimation();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [expression, setExpression] = useState<Expression>('normal');
  const [clickCount, setClickCount] = useState(0);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const expressionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [inputText, setInputText] = useState('');
  const { messages, sendMessage, status, setMessages } = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat/help' }),
  });
  const isLoading = status === 'streaming' || status === 'submitted';

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const rawEyeX = useTransform(mouseX, [-500, 500], [-15, 15]);
  const rawEyeY = useTransform(mouseY, [-500, 500], [-10, 10]);

  const eyeX = useSpring(rawEyeX, { stiffness: 200, damping: 15 });
  const eyeY = useSpring(rawEyeY, { stiffness: 200, damping: 15 });

  // Track mouse globally
  useEffect(() => {
    const handleGlobalMouseMove = (event: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      mouseX.set(event.clientX - centerX);
      mouseY.set(event.clientY - centerY);
    };
    window.addEventListener('mousemove', handleGlobalMouseMove);
    return () => window.removeEventListener('mousemove', handleGlobalMouseMove);
  }, [mouseX, mouseY]);

  // Cleanup timers
  useEffect(() => {
    return () => {
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
      if (expressionTimerRef.current) clearTimeout(expressionTimerRef.current);
    };
  }, []);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const setTemporaryExpression = useCallback((expr: Expression, duration: number) => {
    setExpression(expr);
    if (expressionTimerRef.current) clearTimeout(expressionTimerRef.current);
    expressionTimerRef.current = setTimeout(() => {
      setExpression('normal');
    }, duration);
  }, []);

  const handleClick = () => {
    const newCount = clickCount + 1;
    setClickCount(newCount);

    if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
    clickTimerRef.current = setTimeout(() => setClickCount(0), 1500);

    if (newCount >= 5) {
      setClickCount(0);
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
      bodyControls.start({
        scale: [1, 0.85, 0.95, 0.9, 1],
        rotate: [0, -1, 1, 0],
        transition: { duration: 0.6, ease: 'easeInOut', times: [0, 0.2, 0.5, 0.8, 1] },
      });
      setTemporaryExpression('sad', 3000);
    } else {
      bodyControls.start({
        scale: [1, 0.9, 1.05, 0.95, 1],
        rotate: [0, -2, 2, 0],
        transition: { duration: 0.5, ease: 'easeInOut', times: [0, 0.2, 0.5, 0.8, 1] },
      });
      setTemporaryExpression('happy', 1500);
    }

    setIsChatOpen((prev) => !prev);
  };

  const toggleHide = () => {
    if (!isHidden) setIsChatOpen(false);
    setIsHidden((prev) => !prev);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isLoading) return;
    sendMessage({ text: inputText });
    setInputText('');
  };

  const getMessageText = (msg: typeof messages[0]) => {
    return msg.parts
      ?.filter((p): p is { type: 'text'; text: string } => p.type === 'text')
      .map((p) => p.text)
      .join('') ?? '';
  };

  return (
    <>
      {/* Show tab - at right edge when hidden */}
      <AnimatePresence>
        {isHidden && (
          <motion.button
            initial={{ x: 50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 50, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            onClick={() => setIsHidden(false)}
            className="fixed bottom-6 md:bottom-8 right-0 z-30 bg-[#4EA672] text-white rounded-l-xl px-2 py-4 shadow-lg hover:bg-[#3d8a5e] hover:px-3 transition-all"
            title="도우미 보이기"
          >
            <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
              <path d="M8 1L3 6L8 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Main content - slides off right when hidden */}
      <motion.div
        className="fixed bottom-4 right-3 md:right-6 z-30 flex flex-col items-end gap-2"
        animate={{ x: isHidden ? 'calc(100% + 40px)' : 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        style={{ marginBottom: '8px' }}
      >
        {/* Hide button - near slime */}
        {!isHidden && !isChatOpen && (
          <button
            onClick={(e) => { e.stopPropagation(); toggleHide(); }}
            className="absolute -left-3 bottom-4 md:bottom-6 z-10 w-6 h-6 bg-gray-400/50 hover:bg-gray-500/70 text-white rounded-full flex items-center justify-center shadow-sm transition-colors"
            title="도우미 숨기기"
          >
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
              <path d="M4 1L9 6L4 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        )}

      {/* Chat window */}
      <AnimatePresence>
        {isChatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-[calc(100vw-2rem)] md:w-80 flex flex-col overflow-hidden"
            style={{ height: 'min(420px, calc(100vh - 120px))' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-[#4EA672] text-white px-4 py-3 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-300 rounded-full animate-pulse" />
                <span className="text-sm font-semibold">DGHR 도우미</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setMessages([])}
                  className="text-white/70 hover:text-white text-xs px-2 py-1 rounded hover:bg-white/10 transition-colors"
                  title="대화 초기화"
                >
                  초기화
                </button>
                <button
                  onClick={() => setIsChatOpen(false)}
                  className="text-white/70 hover:text-white text-lg leading-none px-1 hover:bg-white/10 rounded transition-colors"
                >
                  &times;
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-gray-50">
              {/* Welcome */}
              {messages.length === 0 && !isLoading && (
                <div className="flex gap-2">
                  <div className="w-6 h-6 rounded-full bg-[#4EA672] flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-white text-xs font-bold">D</span>
                  </div>
                  <div className="bg-white rounded-xl rounded-tl-sm px-3 py-2 shadow-sm border border-gray-100 max-w-[85%]">
                    <p className="text-sm text-gray-700">안녕하세요! DGHR 사용법에 대해 궁금한 점이 있으시면 물어보세요.</p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {['휴가 신청 방법', '출퇴근 방법', 'KPI 평가'].map((q) => (
                        <button
                          key={q}
                          onClick={() => { sendMessage({ text: q }); }}
                          className="text-xs bg-[#4EA672]/10 text-[#4EA672] px-2 py-1 rounded-full hover:bg-[#4EA672]/20 transition-colors"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {messages.map((msg) => {
                const text = getMessageText(msg);
                if (!text) return null;
                const isUser = msg.role === 'user';
                return (
                  <div key={msg.id} className={`flex gap-2 ${isUser ? 'flex-row-reverse' : ''}`}>
                    {!isUser && (
                      <div className="w-6 h-6 rounded-full bg-[#4EA672] flex items-center justify-center flex-shrink-0 mt-0.5">
                        <span className="text-white text-xs font-bold">D</span>
                      </div>
                    )}
                    <div
                      className={`px-3 py-2 rounded-xl max-w-[85%] text-sm leading-relaxed ${
                        isUser
                          ? 'bg-[#4EA672] text-white rounded-tr-sm'
                          : 'bg-white text-gray-700 rounded-tl-sm shadow-sm border border-gray-100'
                      }`}
                      style={{ whiteSpace: 'pre-wrap' }}
                    >
                      {text}
                    </div>
                  </div>
                );
              })}

              {status === 'submitted' && (
                <div className="flex gap-2">
                  <div className="w-6 h-6 rounded-full bg-[#4EA672] flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-white text-xs font-bold">D</span>
                  </div>
                  <div className="bg-white rounded-xl rounded-tl-sm px-3 py-2.5 shadow-sm border border-gray-100">
                    <div className="flex gap-1.5 items-center">
                      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form onSubmit={handleChatSubmit} className="px-3 py-2 border-t border-gray-200 bg-white flex-shrink-0">
              <div className="flex gap-2">
                <input
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="질문을 입력하세요..."
                  className="flex-1 text-sm px-3 py-2 rounded-lg border border-gray-200 focus:outline-none focus:border-[#4EA672] focus:ring-1 focus:ring-[#4EA672]/30"
                  disabled={isLoading}
                />
                <button
                  type="submit"
                  disabled={isLoading || !inputText.trim()}
                  className="px-3 py-2 bg-[#4EA672] text-white rounded-lg text-sm font-medium hover:bg-[#3d8a5e] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex-shrink-0"
                >
                  전송
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slime character */}
      <div
        ref={containerRef}
        onClick={handleClick}
        className="w-14 h-14 md:w-20 md:h-20 flex items-center justify-center cursor-pointer select-none"
      >
        <motion.div
          animate={bodyControls}
          whileHover={{ scale: 1.08 }}
          className="w-full h-full relative flex justify-center"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 200 200"
            className="w-full h-full overflow-visible drop-shadow-md"
          >
            {/* Shadow */}
            <ellipse cx="100" cy="185" rx="70" ry="10" fill="rgba(0,0,0,0.1)" />

            {/* Body - slightly irregular */}
            <ellipse cx="103" cy="103" rx="94" ry="86" fill="#4EA672" />

            {/* Highlight */}
            <ellipse cx="70" cy="60" rx="15" ry="10" fill="rgba(255,255,255,0.3)" transform="rotate(-30 70 60)" />
            <circle cx="55" cy="80" r="5" fill="rgba(255,255,255,0.3)" />

            {expression === 'normal' && (
              <>
                <circle cx="70" cy="90" r="16" fill="white" />
                <motion.g style={{ x: eyeX, y: eyeY }}>
                  <circle cx="70" cy="90" r="9" fill="#2F6A48" />
                  <circle cx="73" cy="87" r="3" fill="white" />
                </motion.g>
                <circle cx="130" cy="90" r="16" fill="white" />
                <motion.g style={{ x: eyeX, y: eyeY }}>
                  <circle cx="130" cy="90" r="9" fill="#2F6A48" />
                  <circle cx="133" cy="87" r="3" fill="white" />
                </motion.g>
                <path d="M 85 115 Q 100 130 115 115" fill="none" stroke="#2F6A48" strokeWidth="5" strokeLinecap="round" />
              </>
            )}

            {expression === 'happy' && (
              <>
                <path d="M 56 90 Q 70 76 84 90" fill="none" stroke="#2F6A48" strokeWidth="5" strokeLinecap="round" />
                <path d="M 116 90 Q 130 76 144 90" fill="none" stroke="#2F6A48" strokeWidth="5" strokeLinecap="round" />
                <path d="M 75 112 Q 100 140 125 112" fill="none" stroke="#2F6A48" strokeWidth="5" strokeLinecap="round" />
              </>
            )}

            {expression === 'sad' && (
              <>
                <defs>
                  {/* Diagonal clip: eyebrow line cuts deep into the eye from above */}
                  <clipPath id="angryLeftEye">
                    <polygon points="48,92 92,100 92,120 48,120" />
                  </clipPath>
                  <clipPath id="angryRightEye">
                    <polygon points="108,100 152,92 152,120 108,120" />
                  </clipPath>
                </defs>

                {/* Left eye white - heavily clipped by diagonal */}
                <g clipPath="url(#angryLeftEye)">
                  <circle cx="70" cy="96" r="17" fill="white" />
                </g>
                {/* Left pupil */}
                <circle cx="74" cy="100" r="8" fill="#1a1a1a" />
                <circle cx="71" cy="97" r="2.5" fill="white" />

                {/* Right eye white */}
                <g clipPath="url(#angryRightEye)">
                  <circle cx="130" cy="96" r="17" fill="white" />
                </g>
                {/* Right pupil */}
                <circle cx="126" cy="100" r="8" fill="#1a1a1a" />
                <circle cx="123" cy="97" r="2.5" fill="white" />

                {/* Very thick bold eyebrows - V shape, dark, biting into eyes */}
                <path d="M 40 80 L 94 98 L 92 88 L 40 70 Z" fill="#2a5e3f" />
                <path d="M 160 80 L 106 98 L 108 88 L 160 70 Z" fill="#2a5e3f" />

                {/* Mouth: wide へ shaped frown with downturned ends */}
                <path
                  d="M 74 128 Q 84 118 100 118 Q 116 118 126 128"
                  fill="none"
                  stroke="#2a5e3f"
                  strokeWidth="5"
                  strokeLinecap="round"
                />

                {/* Anger vein mark - big manga style cross (top-right on head) */}
                <g transform="translate(158, 24)">
                  <path d="M 0 -16 Q 5 -5 16 0" fill="none" stroke="#E53935" strokeWidth="5" strokeLinecap="round" />
                  <path d="M 16 0 Q 5 5 0 16" fill="none" stroke="#E53935" strokeWidth="5" strokeLinecap="round" />
                  <path d="M 0 -16 Q -5 -5 -16 0" fill="none" stroke="#E53935" strokeWidth="5" strokeLinecap="round" />
                  <path d="M -16 0 Q -5 5 0 16" fill="none" stroke="#E53935" strokeWidth="5" strokeLinecap="round" />
                </g>
              </>
            )}

            {expression !== 'sad' && (
              <>
                <ellipse cx="50" cy="115" rx={10} ry={6} fill="#F48FB1" opacity={0.7} />
                <ellipse cx="150" cy="115" rx={10} ry={6} fill="#F48FB1" opacity={0.7} />
              </>
            )}
          </svg>
        </motion.div>
      </div>
      </motion.div>
    </>
  );
}
