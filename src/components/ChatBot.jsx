import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { X, Send } from 'lucide-react';
import { PRODUCTS } from '../data/products';
import { offlineAnswer } from '../lib/chatOffline';

const INSTAGRAM_URL = 'https://www.instagram.com/twentythreepreppy?igsh=MXZnY3MybjY1MXVvbA==';
const PAGES = { '/shop': 'the Shop', '/ai-studio': 'the 23 Studio', '/lookbook': 'the Lookbook', '/stylist': 'the Stylist', '/faq': 'the FAQ', '/size-guide': 'the size guide', '/creatives': 'For creatives', '/contact': 'Contact', '/about': 'About 23', '/cart': 'your bag', '/account': 'your account' };

// Matches external URLs (without trailing punctuation), product and page
// routes, and the brand IG handle so every reference renders clickable.
const LINK_PATTERN = /(https?:\/\/[^\s]*[^\s.,!?)]|(?<![\w/])\/product\/[a-zA-Z0-9-]+|(?<![\w/])\/(?:shop|ai-studio|lookbook|stylist|faq|size-guide|creatives|contact|about|cart|account)\b|@twentythreepreppy)/g;

const TURNS = 12, LENGTH = 1500;
const wait = ms => new Promise(resolve => { setTimeout(resolve, ms); });

// Asks the Claude assistant (api/chat.js). Calls onText with each piece of the
// reply as it streams in. Only real turns are sent: the greeting and the basic
// answers given while Claude was away are left out, so they cannot mislead it.
async function askClaude(history, onText) {
  const messages = history.filter((m, i) => !m.local && !history[i + 1]?.local).slice(-TURNS).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content.slice(0, LENGTH) }));
  const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages }) });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('text/plain')) {
    const error = new Error('assistant-unavailable');
    error.reason = (await response.json().catch(() => ({}))).reason || 'busy';
    throw error;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onText(text);
  }
  if (!text.trim()) throw new Error('assistant-empty');
  return text;
}

export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'bot', local: true, content: "Hello. I'm 23, your personal fashion assistant. Ask me about our products, styling, shipping, payment, or clothing care." },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  // Turn every URL / route / handle in a bot message into a real link:
  // internal product links navigate the app (and close the chat), external
  // links open in a new tab.
  const renderMessageContent = (content) => {
    const parts = String(content).replace(/\*\*/g, '').split(LINK_PATTERN);
    return parts.map((part, index) => {
      if (!part) return null;
      if (/^https?:\/\//.test(part)) {
        const label = part.includes('wa.me')
          ? 'WhatsApp ↗'
          : part.includes('instagram')
            ? 'Instagram ↗'
            : part;
        return (
          <a key={index} href={part} target="_blank" rel="noreferrer" className="font-bold underline underline-offset-2 hover:text-black/60 break-all">
            {label}
          </a>
        );
      }
      if (part === '@twentythreepreppy') {
        return (
          <a key={index} href={INSTAGRAM_URL} target="_blank" rel="noreferrer" className="font-bold underline underline-offset-2 hover:text-black/60">
            @twentythreepreppy
          </a>
        );
      }
      if (part.startsWith('/product/')) {
        const product = PRODUCTS.find(item => `/product/${item.id}` === part);
        return (
          <Link key={index} to={part} onClick={() => setIsOpen(false)} className="font-bold underline underline-offset-2 hover:text-black/60">
            {product ? `${product.name} ↗` : 'the piece ↗'}
          </Link>
        );
      }
      if (PAGES[part]) {
        return (
          <Link key={index} to={part} onClick={() => setIsOpen(false)} className="font-bold underline underline-offset-2 hover:text-black/60">
            {PAGES[part]} ↗
          </Link>
        );
      }
      return part;
    });
  };

  // Claude answers every message. A short hiccup is tried again; only when it
  // really cannot be reached does the chat repeat plain store facts instead.
  const handleSend = async (e) => {
    e.preventDefault();
    const question = inputValue.trim();
    if (!question || busy) return;
    const history = [...messages, { role: 'user', content: question }];
    setMessages(history);
    setInputValue('');
    setBusy(true);
    setIsTyping(true);
    let shown = false, reason = 'busy';
    const show = (content, local) => { setIsTyping(false); setMessages([...history, { role: 'bot', content, local }]); };
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        await askClaude(history, text => { shown = true; show(text); });
        setBusy(false);
        return;
      } catch (error) {
        reason = error.reason || 'busy';
        if (shown || reason !== 'busy') break;
        await wait(1200);
      }
    }
    if (!shown) show(reason === 'slow_down' ? 'Give me a few seconds, then send that again.' : offlineAnswer(question), true);
    setIsTyping(false);
    setBusy(false);
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-8 right-8 z-40 w-16 h-16 rounded-full bg-black text-white shadow-[0_20px_50px_rgba(0,0,0,0.3)] hover:scale-110 active:scale-95 transition-all duration-300 border border-white/10 flex items-center justify-center group/chat overflow-hidden ${isOpen ? 'hidden' : 'flex'}`}
        aria-label="Open 23 chat"
      >
        <div className="absolute inset-0 bg-[var(--accent)] translate-y-full group-hover/chat:translate-y-0 transition-transform duration-500" />
        <div className="relative z-10 brand-wordmark text-lg group-hover/chat:text-black transition-colors duration-500">
          23
        </div>
        <div className="absolute top-4 right-4 w-1.5 h-1.5 bg-[var(--accent)] rounded-full group-hover/chat:bg-black transition-colors" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <div className="fixed bottom-8 right-4 md:right-8 w-[90vw] md:w-[400px] h-[500px] bg-white z-50 rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-100">
            <div className="bg-black text-white p-4 flex justify-between items-center">
              <div className="flex items-center space-x-3">
                <div className="bg-white/20 w-10 h-10 rounded-full flex items-center justify-center border border-white/30">
                  <span className="font-bold text-sm">23</span>
                </div>
                <div>
                  <h3 className="font-bold uppercase tracking-widest text-sm">23 Chat</h3>
                  <p className="text-[10px] text-gray-300 uppercase tracking-wider">Fashion Assistant</p>
                </div>
              </div>
              <button onClick={() => setIsOpen(false)} className="hover:text-gray-300 transition-colors" aria-label="Close chat">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
              {messages.map((msg, idx) => (
                <div
                  key={`${msg.role}-${idx}`}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] whitespace-pre-line p-3 rounded-2xl text-sm leading-relaxed ${msg.role === 'user'
                      ? 'bg-black text-white rounded-tr-none'
                      : 'bg-white text-gray-800 shadow-sm border border-gray-100 rounded-tl-none'
                      }`}
                  >
                    {msg.role === 'bot' ? renderMessageContent(msg.content) : msg.content}
                  </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex justify-start">
                  <div className="bg-white text-gray-400 p-3 rounded-2xl rounded-tl-none shadow-sm border border-gray-100 text-xs">
                    23 is thinking...
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSend} className="p-4 bg-white border-t border-gray-100 flex gap-2">
              <input
                type="text"
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder="Ask about fashion, 23, or style..."
                className="flex-1 bg-gray-50 border border-gray-200 rounded-full px-4 py-2 text-sm outline-none focus:border-black transition-colors"
              />
              <button
                type="submit"
                disabled={busy || !inputValue.trim()}
                className="bg-black text-white p-2 rounded-full hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Send message"
              >
                <Send size={18} />
              </button>
            </form>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
