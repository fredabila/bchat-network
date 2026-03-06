import React from 'react';
import { Player } from '../types';
import { Users, Skull } from 'lucide-react';

interface PlayerListProps {
  players: Player[];
}

export default function PlayerList({ players }: PlayerListProps) {
  const aliveCount = players.filter(p => p.status === 'alive').length;

  return (
    <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl overflow-hidden backdrop-blur-sm">
      <div className="p-3 border-b border-zinc-800 bg-zinc-900/80 flex justify-between items-center">
        <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
          <Users className="w-4 h-4" />
          Operators
        </h3>
        <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded">
          {aliveCount} ALIVE
        </span>
      </div>
      
      <div className="p-2 space-y-1 max-h-[300px] overflow-y-auto">
        {players.map(p => (
          <div 
            key={p.id} 
            className={`flex items-center justify-between p-2 rounded ${p.status === 'dead' ? 'opacity-50' : 'bg-zinc-800/30'}`}
          >
            <div className="flex items-center gap-2">
              {p.status === 'dead' ? (
                <Skull className="w-4 h-4 text-red-500" />
              ) : (
                <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
              )}
              <span className={`font-mono text-sm ${p.status === 'dead' ? 'text-red-400 line-through' : 'text-zinc-200'}`}>
                {p.name}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
