import React from 'react';
import { GameState } from '../types';
import { ShieldAlert, Play, FastForward, HeartPulse } from 'lucide-react';

interface AdminProps {
  gameState: GameState;
  ws: WebSocket | null;
}

export default function Admin({ gameState, ws }: AdminProps) {
  const handleStart = () => {
    if (ws) ws.send(JSON.stringify({ type: 'admin_start' }));
  };

  const handleSkip = () => {
    if (ws) ws.send(JSON.stringify({ type: 'admin_skip' }));
  };

  const handleRevive = (targetId: string) => {
    if (ws) ws.send(JSON.stringify({ type: 'admin_revive', targetId }));
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-zinc-900 border border-red-900/50 rounded-2xl overflow-hidden">
        <div className="p-4 bg-red-950/30 border-b border-red-900/50 flex items-center gap-3">
          <ShieldAlert className="w-6 h-6 text-red-500" />
          <h2 className="text-xl font-bold text-red-500 tracking-widest">SYSTEM OVERRIDE PANEL</h2>
        </div>

        <div className="p-6 space-y-8">
          {/* Status Overview */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-zinc-950 p-4 rounded-lg border border-zinc-800">
              <div className="text-xs text-zinc-500 uppercase mb-1">Status</div>
              <div className="text-lg font-bold text-white uppercase">{gameState.status.replace('_', ' ')}</div>
            </div>
            <div className="bg-zinc-950 p-4 rounded-lg border border-zinc-800">
              <div className="text-xs text-zinc-500 uppercase mb-1">Players</div>
              <div className="text-lg font-bold text-white">{gameState.players.length} / 10</div>
            </div>
            <div className="bg-zinc-950 p-4 rounded-lg border border-zinc-800">
              <div className="text-xs text-zinc-500 uppercase mb-1">Alive</div>
              <div className="text-lg font-bold text-emerald-500">{gameState.players.filter(p => p.status === 'alive').length}</div>
            </div>
          </div>

          {/* Controls */}
          <div>
            <h3 className="text-sm font-bold text-zinc-400 uppercase mb-4">Global Controls</h3>
            <div className="flex gap-4">
              <button
                onClick={handleStart}
                disabled={gameState.status !== 'lobby'}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded font-bold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play className="w-4 h-4" />
                FORCE START
              </button>
              <button
                onClick={handleSkip}
                disabled={gameState.status === 'lobby' || gameState.status === 'ended'}
                className="flex items-center gap-2 bg-yellow-600 hover:bg-yellow-500 text-white px-4 py-2 rounded font-bold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FastForward className="w-4 h-4" />
                SKIP PHASE
              </button>
            </div>
          </div>

          {/* Player Management */}
          <div>
            <h3 className="text-sm font-bold text-zinc-400 uppercase mb-4">Operator Management</h3>
            <div className="bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-900 text-zinc-400">
                  <tr>
                    <th className="p-3 font-medium">ID</th>
                    <th className="p-3 font-medium">Name</th>
                    <th className="p-3 font-medium">Status</th>
                    <th className="p-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {gameState.players.map(p => (
                    <tr key={p.id} className="hover:bg-zinc-900/50">
                      <td className="p-3 font-mono text-zinc-500">{p.id}</td>
                      <td className="p-3 text-zinc-300">{p.name}</td>
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded text-xs font-bold ${p.status === 'alive' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                          {p.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="p-3">
                        {p.status === 'dead' && (
                          <button
                            onClick={() => handleRevive(p.id)}
                            className="flex items-center gap-1 text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-2 py-1 rounded transition-colors"
                          >
                            <HeartPulse className="w-3 h-3 text-red-400" />
                            REVIVE
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {gameState.players.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-zinc-500">No operators connected</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
