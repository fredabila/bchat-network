import React, { useEffect, useState, useRef } from 'react';
import { GameState, Player, ChatMessage } from './types';
import Lobby from './components/Lobby';
import Game from './components/Game';
import Admin from './components/Admin';
import WebcamFeed from './components/WebcamFeed';
import { Terminal, ShieldAlert } from 'lucide-react';

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(`${protocol}//${window.location.host}`);

    socket.onopen = () => {
      console.log('Connected to server');
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'state') {
        setGameState(data.state);
      } else if (data.type === 'joined') {
        setPlayerId(data.id);
      } else if (data.type === 'chat') {
        setChatMessages(prev => [...prev, { 
          id: Date.now().toString() + Math.random().toString(),
          senderId: data.senderId || 'system',
          senderName: data.senderName || data.sender, 
          text: data.text,
          timestamp: Date.now(),
          isPrivate: data.isPrivate,
          isSystem: data.sender === 'SYSTEM'
        }]);
      } else if (data.type === 'error') {
        setError(data.message);
      }
    };

    socket.onclose = () => {
      console.log('Disconnected from server');
    };

    setWs(socket);

    return () => {
      socket.close();
    };
  }, []);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (ws && playerName.trim()) {
      ws.send(JSON.stringify({ type: 'join', name: playerName }));
    }
  };

  const handleAdminToggle = () => {
    setIsAdmin(!isAdmin);
  };

  if (!gameState) {
    return (
      <div className="min-h-screen bg-zinc-950 text-emerald-400 flex items-center justify-center font-mono">
        <div className="animate-pulse flex items-center gap-2">
          <Terminal className="w-6 h-6" />
          <span>INITIALIZING BUZZCHAT NETWORK...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-300 font-mono selection:bg-emerald-500/30">
      {/* Header */}
      <header className="border-b border-emerald-900/50 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Terminal className="w-6 h-6 text-emerald-500" />
              <div className="absolute inset-0 bg-emerald-500 blur-md opacity-50"></div>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              BUZZCHAT <span className="text-emerald-500">NETWORK TRIALS</span>
            </h1>
          </div>
          <button 
            onClick={handleAdminToggle}
            className="p-2 text-zinc-500 hover:text-emerald-400 transition-colors"
            title="Admin Panel"
          >
            <ShieldAlert className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-950/50 border border-red-900 text-red-400 rounded-lg flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" />
            {error}
            <button onClick={() => setError(null)} className="ml-auto text-sm hover:text-red-300">DISMISS</button>
          </div>
        )}

        {isAdmin ? (
          <Admin gameState={gameState} ws={ws} />
        ) : !playerId ? (
          <div className="max-w-md mx-auto mt-20">
            <div className="bg-zinc-900/50 border border-emerald-900/30 p-8 rounded-2xl shadow-2xl shadow-emerald-900/10 backdrop-blur-sm">
              <h2 className="text-2xl font-bold text-white mb-2 text-center">ENTER THE NETWORK</h2>
              <p className="text-zinc-400 text-sm text-center mb-8">
                10 Players. 10 Levels. 500 GHS Prize Pool.
              </p>
              <form onSubmit={handleJoin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-emerald-500 mb-1 uppercase tracking-wider">
                    Operator Designation
                  </label>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                    placeholder="Enter your name..."
                    required
                    maxLength={20}
                  />
                </div>
                <button
                  type="submit"
                  disabled={gameState.players.length >= 10 || gameState.status !== 'lobby'}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-4 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-widest text-sm"
                >
                  {gameState.status !== 'lobby' ? 'TRIAL IN PROGRESS' : 
                   gameState.players.length >= 10 ? 'LOBBY FULL' : 'INITIALIZE CONNECTION'}
                </button>
              </form>
            </div>
          </div>
        ) : gameState.status === 'lobby' ? (
          <Lobby gameState={gameState} playerId={playerId} />
        ) : (
          <Game 
            gameState={gameState} 
            playerId={playerId} 
            ws={ws} 
            chatMessages={chatMessages} 
          />
        )}
      </main>

      {playerId && !isAdmin && <WebcamFeed />}
    </div>
  );
}
