import { useRef, useState } from 'react';
import { Send, Bot, User, X, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Language } from '../lib/types';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

interface AiAssistantPanelProps {
  language: Language;
  embedded?: boolean;
  onClose?: () => void;
}

export function AiAssistantPanel({ language, embedded = false, onClose }: AiAssistantPanelProps) {
  const bn = language === 'bn';
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: bn
        ? 'আসসালামু আলাইকুম! আমি SYLHETI GHOTOK-এর এআই সহকারী। বাংলা, সিলেটি ভাষা (যেমন: "ভালা ফুয়া/ফুরি চাই, নিয়ম কিতা?") এবং ইংরেজিতে প্রশ্ন করতে পারেন। নিবন্ধন, বায়োডাটা, বিকাশ পেমেন্ট, ভিআইপি বা প্রমোশন প্যাকেজ সম্পর্কে জানতে লিখুন।'
        : 'Welcome! I am the SYLHETI GHOTOK AI Assistant. I understand Bangla, Sylheti dialect phrases, and English. Ask about registration, biodata drafting, bKash payment, VIP packages, or matchmaking privacy.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const quickPrompts = bn
    ? [
        'সিলেটি ভাষায়: ভালা পাত্র/পাত্রী চাই, নিয়ম কিতা?',
        'ভিআইপি ও প্রমোশন প্যাকেজ কত টাকা?',
        'কীভাবে সুন্দর বায়োডাটা ও পরিচিতি বার্তা লিখব?',
        'বিকাশ পেমেন্ট ও যোগাযোগের নম্বর কী?',
      ]
    : [
        'How do I submit my biodata safely?',
        'List all VIP & Promotion packages',
        'Help me write a respectful family introduction',
        'Official bKash numbers & service hours?',
      ];

  const sendMessage = async (textToSend?: string) => {
    const clean = (textToSend ?? input).trim();
    if (!clean || loading) return;
    setError('');
    const nextHistory = [...messages, { role: 'user' as const, text: clean }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    try {
      const res = await apiRequest<{ reply: string }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: clean,
          language,
          history: messages.slice(-6),
        }),
      });
      setMessages([...nextHistory, { role: 'assistant', text: res.reply }]);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI assistant');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`flex flex-col bg-white rounded-2xl overflow-hidden frame-wedding ${
        embedded ? 'h-[560px]' : 'h-[80vh] max-h-[640px] w-full max-w-md shadow-2xl'
      }`}
    >
      <div className="flex items-center justify-between px-5 py-4 bg-islamic-crimson text-white border-b border-[#E4C16D]/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-white/15 border border-[#E4C16D]/70 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5 text-[#E4C16D]" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold truncate">
              {bn ? 'সিলেটি ঘটক এআই সহকারী' : 'Sylheti Ghotok AI Assistant'}
            </p>
            <p className="text-xs text-[#FBF6E9]/90 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#E4C16D]" />
              {bn ? 'বাংলা · সিলেটি · English' : 'Bangla · Sylheti · English'}
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
            aria-label="Close AI Assistant"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FDFBF8]">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {m.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full bg-[#9E1B32] text-[#E4C16D] flex items-center justify-center shrink-0 mt-1">
                <Bot className="w-4 h-4" />
              </div>
            )}
            <div
              className={`max-w-[84%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-[#9E1B32] text-white rounded-br-sm'
                  : 'bg-white border border-[#C4932E]/35 text-[#1F1517] rounded-bl-sm shadow-xs'
              }`}
            >
              {m.text}
            </div>
            {m.role === 'user' && (
              <div className="w-7 h-7 rounded-full bg-[#F9EFF1] text-[#9E1B32] flex items-center justify-center shrink-0 mt-1">
                <User className="w-4 h-4" />
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex gap-2.5 items-center text-sm text-[#9E1B32] font-medium pl-9">
            <span>{bn ? 'উত্তর তৈরি হচ্ছে...' : 'Thinking...'}</span>
          </div>
        )}
        {error && (
          <div className="rounded-lg bg-[#9E1B32]/8 border border-[#9E1B32]/30 px-3.5 py-2.5 text-sm text-[#7C1427]">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="px-3 pt-2.5 pb-1.5 bg-[#F8F2EE] border-t border-[#C4932E]/25 flex gap-2 overflow-x-auto">
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => sendMessage(p)}
            className="px-3 py-1.5 rounded-lg bg-white border border-[#C4932E]/40 text-xs font-medium text-[#7C1427] hover:bg-[#9E1B32] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex items-center gap-2 p-3 bg-[#F8F2EE]"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={bn ? 'বাংলা, সিলেটি বা ইংরেজিতে লিখুন...' : 'Type in Bangla, Sylheti, or English...'}
          className="flex-1 px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[15px] text-[#1F1517] focus:border-[#9E1B32]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="p-2.5 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white disabled:opacity-50 cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
      <p className="px-4 py-1.5 bg-white border-t border-[#C4932E]/20 text-[11px] text-[#5C4B4F] text-center">
        {bn
          ? 'এআই কোনো ব্যক্তিগত তথ্য বা ভুয়া প্রস্তাব দেয় না; সকল পরিচয় ও পেমেন্ট মালিক যাচাই করেন।'
          : 'AI never shares private member data or confirms payments; the Owner approves all introductions.'}
      </p>
    </div>
  );
}
