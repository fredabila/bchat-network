import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage } from '../types';
import { Send, Bot } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';

interface ChatProps {
  messages: ChatMessage[];
  ws: WebSocket | null;
  isDead: boolean;
  isPrivate?: boolean;
  partnerId?: string;
  isPartnerAI?: boolean;
  topic?: string;
}

export default function Chat({ messages, ws, isDead, isPrivate, partnerId, isPartnerAI, topic }: ChatProps) {
  const [input, setInput] = useState('');
  const [localMessages, setLocalMessages] = useState<ChatMessage[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const aiRef = useRef<GoogleGenAI | null>(null);

  useEffect(() => {
    if (!aiRef.current) {
      aiRef.current = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '' });
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, localMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isDead || !ws) return;

    const messageText = input.trim();
    setInput('');

    // If it's a private chat and the partner is AI, handle locally
    if (isPrivate && isPartnerAI) {
      // Add user message locally
      const userMsg: ChatMessage = {
        id: Date.now().toString(),
        senderId: 'me',
        senderName: 'You',
        text: messageText,
        timestamp: Date.now(),
        isPrivate: true
      };
      setLocalMessages(prev => [...prev, userMsg]);

      try {
        const prompt = `You are playing a social connection game. You have taken over a chat from a human player.
Topic: "${topic || 'General conversation'}"
The other player says: "${messageText}"
Respond naturally as a human in 1-2 short sentences. Be casual, maybe a little imperfect. Do NOT reveal you are an AI.`;

        const response = await aiRef.current?.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: prompt,
        });

        if (response && response.text) {
          const aiMsg: ChatMessage = {
            id: (Date.now() + 1).toString(),
            senderId: partnerId || 'ai',
            senderName: 'Partner',
            text: response.text,
            timestamp: Date.now(),
            isPrivate: true
          };
          setLocalMessages(prev => [...prev, aiMsg]);
        }
      } catch (error) {
        console.error("AI response failed", error);
      }
    } else {
      // Send to server
      ws.send(JSON.stringify({
        type: 'chat',
        text: messageText,
        isPrivate
      }));
    }
  };

  const displayMessages = isPrivate && isPartnerAI ? localMessages : messages;

  return (
    <div className="flex flex-col h-full bg-zinc-900/50 rounded-xl overflow-hidden">
      <div className="p-4 border-b border-zinc-800 bg-zinc-900/80 flex items-center justify-between">
        <h3 className="font-bold text-white uppercase tracking-wider text-sm flex items-center gap-2">
          {isPrivate ? 'PRIVATE CHANNEL' : 'GLOBAL COMMS'}
        </h3>
        {isPrivate && (
          <span className="text-xs text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20">
            ENCRYPTED
          </span>
        )}
      </div>
      
      <div className="flex-grow overflow-y-auto p-4 space-y-4">
        {displayMessages.map((msg, i) => (
          <div 
            key={msg.id || i} 
            className={`flex flex-col ${msg.senderName === 'You' || msg.senderId === 'me' ? 'items-end' : 'items-start'}`}
          >
            <div className="flex items-baseline gap-2 mb-1">
              <span className={`text-xs font-bold ${msg.isSystem ? 'text-red-500' : 'text-zinc-500'}`}>
                {msg.senderName}
              </span>
              <span className="text-[10px] text-zinc-700">
                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
            <div 
              className={`px-4 py-2 rounded-2xl max-w-[85%] break-words
                ${msg.isSystem 
                  ? 'bg-red-950/50 border border-red-500/30 text-red-400 rounded-tl-sm' 
                  : msg.senderName === 'You' || msg.senderId === 'me'
                    ? 'bg-emerald-600 text-white rounded-tr-sm' 
                    : 'bg-zinc-800 text-zinc-200 rounded-tl-sm'}`}
            >
              {msg.text}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSend} className="p-4 bg-zinc-900/80 border-t border-zinc-800">
        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isDead}
            placeholder={isDead ? "Connection severed..." : "Transmit message..."}
            className="w-full bg-zinc-950 border border-zinc-700 rounded-lg pl-4 pr-12 py-3 text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500 transition-colors disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || isDead}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-zinc-400 hover:text-emerald-400 disabled:opacity-50 transition-colors"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
}
