import React from 'react';
import { GameState } from '../types';
import { Users, Timer, ShieldAlert } from 'lucide-react';

interface LobbyProps {
  gameState: GameState;
  playerId: string;
}

export default function Lobby({ gameState, playerId }: LobbyProps) {
  const me = gameState.players.find(p => p.id === playerId);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-12">
        <h2 className="text-4xl font-bold text-white mb-4 tracking-tight">WAITING FOR OPERATORS</h2>
        <p className="text-zinc-400 text-lg">
          {gameState.players.length} / 10 connections established
        </p>
      </div>

      {gameState.countdown !== null && (
        <div className="mb-12 flex flex-col items-center justify-center">
          <div className="text-emerald-500 font-bold text-6xl animate-pulse mb-2">
            00:{gameState.countdown.toString().padStart(2, '0')}
          </div>
          <div className="text-emerald-400/70 text-sm tracking-widest uppercase">
            Initialization Imminent
          </div>
        </div>
      )}

      <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden backdrop-blur-sm">
        <div className="p-4 border-b border-zinc-800 bg-zinc-900/80 flex items-center justify-between">
          <div className="flex items-center gap-2 text-zinc-400 font-medium">
            <Users className="w-5 h-5" />
            <span>CONNECTED OPERATORS</span>
          </div>
          <div className="text-emerald-500 font-bold">
            {gameState.players.length}/10
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-zinc-800">
          {Array.from({ length: 10 }).map((_, i) => {
            const player = gameState.players[i];
            return (
              <div 
                key={i} 
                className={`p-4 bg-zinc-950 flex items-center gap-3 ${player?.id === playerId ? 'ring-1 ring-emerald-500/50 relative z-10' : ''}`}
              >
                <div className={`w-2 h-2 rounded-full ${player ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]' : 'bg-zinc-800'}`}></div>
                <span className={`font-mono ${player ? 'text-zinc-200' : 'text-zinc-700'}`}>
                  {player ? player.name : 'AWAITING CONNECTION...'}
                </span>
                {player?.id === playerId && (
                  <span className="ml-auto text-xs font-bold text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded">YOU</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
