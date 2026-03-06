import React, { useState, useEffect } from 'react';
import { GameState, ChatMessage } from '../types';
import Chat from './Chat';
import PlayerList from './PlayerList';
import { ShieldAlert, Users, MessageSquare, Brain, Skull, Trophy, EyeOff, Handshake } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface GameProps {
  gameState: GameState;
  playerId: string;
  ws: WebSocket | null;
  chatMessages: ChatMessage[];
}

export default function Game({ gameState, playerId, ws, chatMessages }: GameProps) {
  const [timeLeft, setTimeLeft] = useState<number>(30);
  const [phase2Input, setPhase2Input] = useState('');
  
  const me = gameState.players.find(p => p.id === playerId);
  const isDead = me?.status === 'dead';
  const partner = gameState.players.find(p => p.id === me?.partnerId);

  // Timer logic
  useEffect(() => {
    if (gameState.status !== 'lobby' && gameState.status !== 'ended' && gameState.levelStartTime) {
      let duration = 30;
      if (gameState.status === 'role_reveal') duration = 10;
      else if (gameState.status === 'phase1_chat') duration = 60;
      else if (gameState.status === 'phase1_vote') duration = 30;
      else if (gameState.status === 'phase1_results') duration = 15;
      else if (gameState.status === 'phase2_scenario') duration = 60;
      else if (gameState.status === 'phase2_chat') duration = 90;
      else if (gameState.status === 'phase2_vote') duration = 30;
      else if (gameState.status === 'phase2_results') duration = 15;
      else if (gameState.status === 'phase3_chat') duration = 90;
      else if (gameState.status === 'phase3_vote') duration = 30;
      else if (gameState.status === 'phase3_results') duration = 10;

      const endTime = gameState.levelStartTime + (duration * 1000);
      
      const updateTimer = () => {
        const now = Date.now();
        const remaining = Math.max(0, Math.ceil((endTime - now) / 1000));
        setTimeLeft(remaining);
      };

      updateTimer();
      const interval = setInterval(updateTimer, 1000);
      return () => clearInterval(interval);
    }
  }, [gameState.status, gameState.levelStartTime]);

  const submitPhase1Vote = (vote: 'trust' | 'betray') => {
    if (isDead || me?.phase1Vote) return;
    if (ws) ws.send(JSON.stringify({ type: 'phase1_vote', vote }));
  };

  const submitPhase2 = () => {
    if (isDead || me?.phase2Response || !phase2Input.trim()) return;
    if (ws) ws.send(JSON.stringify({ type: 'phase2_submit', response: phase2Input }));
  };

  const submitPhase2Vote = (voteId: string) => {
    if (isDead || me?.phase2Vote) return;
    if (ws) ws.send(JSON.stringify({ type: 'phase2_vote', vote: voteId }));
  };

  const submitPhase3Vote = (voteId: string) => {
    if (isDead || me?.phase3Vote) return;
    if (ws) ws.send(JSON.stringify({ type: 'phase3_vote', vote: voteId }));
  };

  if (gameState.status === 'ended') {
    return (
      <div className="max-w-4xl mx-auto text-center py-20">
        <Trophy className="w-24 h-24 text-yellow-500 mx-auto mb-6" />
        <h2 className="text-5xl font-bold text-white mb-6">GAME OVER</h2>
        <div className="bg-zinc-900/80 border border-yellow-500/30 p-8 rounded-2xl inline-block">
          <p className="text-2xl text-yellow-400 font-bold mb-4 uppercase">
            {gameState.winningTeam === 'connectors' ? 'Connectors Win' : 
             gameState.winningTeam === 'disruptors' ? 'Disruptors Win' : 'No Winners'}
          </p>
          {gameState.winners && gameState.winners.length > 0 && (
            <div className="flex flex-wrap gap-4 justify-center mt-4">
              {gameState.winners.map((w, i) => (
                <span key={i} className="px-4 py-2 bg-emerald-500/20 text-emerald-400 rounded-lg font-bold">
                  {w}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 relative h-[calc(100vh-8rem)]">
      {/* Main Game Area */}
      <div className="lg:col-span-3 space-y-6 flex flex-col h-full">
        {/* Header Stats */}
        <div className="flex items-center justify-between bg-zinc-900/50 border border-zinc-800 p-4 rounded-xl backdrop-blur-sm shrink-0">
          <div>
            <div className="text-xs text-zinc-500 uppercase tracking-wider mb-1">Current Phase</div>
            <div className="text-xl font-bold text-white uppercase">
              {gameState.status.replace(/_/g, ' ')}
            </div>
          </div>
          <div className="text-center">
            <div className="text-xs text-zinc-500 uppercase tracking-wider mb-1">Time Remaining</div>
            <div className={`text-3xl font-bold font-mono ${timeLeft <= 10 ? 'text-red-500 animate-pulse' : 'text-emerald-500'}`}>
              00:{timeLeft.toString().padStart(2, '0')}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-zinc-500 uppercase tracking-wider mb-1">Score</div>
            <div className="text-2xl font-bold text-yellow-500">{me?.score || 0}</div>
          </div>
        </div>

        {/* Game Content */}
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-8 flex-grow relative overflow-hidden flex flex-col">
          <AnimatePresence mode="wait">
            {isDead ? (
              <motion.div 
                key="dead"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute inset-0 z-50 bg-red-950/95 backdrop-blur-md flex flex-col items-center justify-center border-2 border-red-500/50 rounded-xl"
              >
                <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 2 }}>
                  <Skull className="w-24 h-24 text-red-500 mb-6 drop-shadow-[0_0_15px_rgba(239,68,68,0.5)]" />
                </motion.div>
                <h2 className="text-5xl font-black text-red-500 mb-3 tracking-widest">ELIMINATED</h2>
                <p className="text-red-400/80 font-mono tracking-wide">You have been removed from the network.</p>
              </motion.div>
            ) : (
              <motion.div 
                key={gameState.status}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="h-full flex flex-col"
              >
                {/* ROLE REVEAL */}
                {gameState.status === 'role_reveal' && (
                  <div className="flex flex-col items-center justify-center h-full text-center">
                    <h3 className="text-2xl font-bold text-zinc-400 mb-2">YOUR ROLE IS</h3>
                    <div className={`text-6xl font-black uppercase mb-6 ${me?.role === 'disruptor' ? 'text-red-500' : 'text-emerald-500'}`}>
                      {me?.role}
                    </div>
                    <p className="text-xl text-zinc-300 max-w-md">
                      {me?.role === 'disruptor' 
                        ? "Your goal is to blend in, sow discord, and eliminate the Connectors." 
                        : "Your goal is to find other Connectors, build trust, and eliminate the Disruptors."}
                    </p>
                  </div>
                )}

                {/* PHASE 1: CHAT */}
                {gameState.status === 'phase1_chat' && (
                  <div className="flex flex-col h-full">
                    <div className="mb-4 text-center">
                      <h3 className="text-xl font-bold text-white mb-2 flex items-center justify-center gap-2">
                        <Handshake className="w-5 h-5 text-blue-400" />
                        PHASE 1: THE PRISONER'S DILEMMA
                      </h3>
                      <p className="text-zinc-400">Chat with your partner. Decide if you can trust them.</p>
                      <div className="mt-4 p-4 bg-blue-900/20 border border-blue-500/30 rounded-lg">
                        <span className="text-blue-400 font-bold uppercase text-xs tracking-wider block mb-1">Topic</span>
                        <span className="text-white text-lg">{gameState.phase1Topic}</span>
                      </div>
                    </div>
                    <div className="flex-grow border border-zinc-800 rounded-lg overflow-hidden">
                      <Chat 
                        messages={chatMessages.filter(m => m.isPrivate)} 
                        ws={ws} 
                        isDead={isDead} 
                        isPrivate={true}
                        partnerId={me?.partnerId}
                      />
                    </div>
                  </div>
                )}

                {/* PHASE 1: VOTE */}
                {gameState.status === 'phase1_vote' && (
                  <div className="flex flex-col items-center justify-center h-full max-w-md mx-auto text-center">
                    <Brain className="w-16 h-16 text-purple-500 mb-6" />
                    <h3 className="text-2xl font-bold text-white mb-4">TRUST OR BETRAY?</h3>
                    <p className="text-zinc-400 mb-8">
                      If you both trust: +50 pts each.<br/>
                      If you betray and they trust: +100 to you, -50 to them.<br/>
                      If you both betray: -25 pts each.
                    </p>
                    
                    <div className="grid grid-cols-2 gap-4 w-full">
                      <button
                        onClick={() => submitPhase1Vote('trust')}
                        disabled={!!me?.phase1Vote}
                        className={`p-6 rounded-xl border-2 transition-all font-bold text-xl
                          ${me?.phase1Vote === 'trust' 
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400' 
                            : me?.phase1Vote 
                              ? 'bg-zinc-900 border-zinc-800 text-zinc-600 opacity-50'
                              : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-emerald-500 hover:bg-emerald-500/10'}`}
                      >
                        TRUST
                      </button>
                      <button
                        onClick={() => submitPhase1Vote('betray')}
                        disabled={!!me?.phase1Vote}
                        className={`p-6 rounded-xl border-2 transition-all font-bold text-xl
                          ${me?.phase1Vote === 'betray' 
                            ? 'bg-red-500/20 border-red-500 text-red-400' 
                            : me?.phase1Vote 
                              ? 'bg-zinc-900 border-zinc-800 text-zinc-600 opacity-50'
                              : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-red-500 hover:bg-red-500/10'}`}
                      >
                        BETRAY
                      </button>
                    </div>
                  </div>
                )}

                {/* PHASE 1: RESULTS */}
                {gameState.status === 'phase1_results' && (
                  <div className="flex flex-col items-center justify-center h-full text-center">
                    <h3 className="text-3xl font-bold text-white mb-6">RESULTS CALCULATED</h3>
                    <div className="p-8 bg-zinc-900 border border-zinc-700 rounded-xl">
                      <p className="text-xl text-zinc-300 mb-2">Your current score:</p>
                      <p className="text-6xl font-black text-yellow-500 mb-6">{me?.score}</p>
                      <p className="text-zinc-400">Prepare for the next phase.</p>
                    </div>
                  </div>
                )}

                {/* PHASE 2: SCENARIO */}
                {gameState.status === 'phase2_scenario' && (
                  <div className="flex flex-col h-full max-w-2xl mx-auto w-full">
                    <div className="mb-8 text-center">
                      <h3 className="text-xl font-bold text-white mb-2 flex items-center justify-center gap-2">
                        <EyeOff className="w-5 h-5 text-emerald-400" />
                        PHASE 2: ANONYMOUS RESPONSES
                      </h3>
                      <p className="text-zinc-400">Answer the scenario. Your response will be shown anonymously.</p>
                    </div>
                    
                    <div className="p-6 bg-zinc-950 border border-zinc-800 rounded-xl mb-6">
                      <p className="text-lg text-zinc-200 leading-relaxed">
                        "{gameState.phase2Scenario}"
                      </p>
                    </div>

                    <div className="flex-grow flex flex-col">
                      <textarea
                        value={phase2Input}
                        onChange={(e) => setPhase2Input(e.target.value)}
                        disabled={!!me?.phase2Response}
                        placeholder="Type your response here..."
                        className="flex-grow bg-zinc-900 border border-zinc-700 rounded-xl p-4 text-white resize-none focus:outline-none focus:border-emerald-500 transition-colors mb-4"
                      />
                      <button
                        onClick={submitPhase2}
                        disabled={!!me?.phase2Response || !phase2Input.trim()}
                        className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white font-bold rounded-xl transition-colors"
                      >
                        {me?.phase2Response ? 'RESPONSE SUBMITTED' : 'SUBMIT RESPONSE'}
                      </button>
                    </div>
                  </div>
                )}

                {/* PHASE 2: CHAT & VOTE (Combined for simplicity here, but split in state) */}
                {(gameState.status === 'phase2_chat' || gameState.status === 'phase2_vote') && (
                  <div className="flex flex-col h-full">
                    <div className="mb-4 text-center">
                      <h3 className="text-xl font-bold text-white mb-2">
                        {gameState.status === 'phase2_chat' ? 'DISCUSS RESPONSES' : 'VOTE FOR BEST RESPONSE'}
                      </h3>
                      <p className="text-zinc-400">
                        {gameState.status === 'phase2_chat' 
                          ? 'Read the anonymous responses and discuss them in global chat.' 
                          : 'Vote for the response you think is the best. You cannot vote for your own.'}
                      </p>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto mb-4 p-2">
                      {gameState.phase2Responses?.map((resp) => (
                        <div 
                          key={resp.id}
                          className={`p-4 rounded-xl border ${me?.phase2Vote === resp.id ? 'border-emerald-500 bg-emerald-500/10' : 'border-zinc-700 bg-zinc-900'}`}
                        >
                          <p className="text-zinc-300 italic mb-4">"{resp.text}"</p>
                          {gameState.status === 'phase2_vote' && resp.authorId !== me?.id && (
                            <button
                              onClick={() => submitPhase2Vote(resp.id)}
                              disabled={!!me?.phase2Vote}
                              className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-white rounded font-bold text-sm"
                            >
                              {me?.phase2Vote === resp.id ? 'VOTED' : 'VOTE FOR THIS'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* PHASE 2: RESULTS */}
                {gameState.status === 'phase2_results' && (
                  <div className="flex flex-col items-center justify-center h-full text-center">
                    <h3 className="text-3xl font-bold text-white mb-6">VOTES TALLIED</h3>
                    <div className="p-8 bg-zinc-900 border border-zinc-700 rounded-xl">
                      <p className="text-xl text-zinc-300 mb-2">Your current score:</p>
                      <p className="text-6xl font-black text-yellow-500 mb-6">{me?.score}</p>
                      <p className="text-zinc-400">Prepare for the elimination phase.</p>
                    </div>
                  </div>
                )}

                {/* PHASE 3: CHAT & VOTE */}
                {(gameState.status === 'phase3_chat' || gameState.status === 'phase3_vote') && (
                  <div className="flex flex-col h-full">
                    <div className="mb-4 text-center">
                      <h3 className="text-xl font-bold text-red-500 mb-2 flex items-center justify-center gap-2">
                        <Skull className="w-5 h-5" />
                        PHASE 3: ELIMINATION
                      </h3>
                      <p className="text-zinc-400">
                        {gameState.status === 'phase3_chat'
                          ? 'Discuss who you think the Disruptors are.'
                          : 'Vote to eliminate one player.'}
                      </p>
                    </div>
                    
                    {gameState.status === 'phase3_vote' && (
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
                        {gameState.players.filter(p => p.status === 'alive' && p.id !== me?.id).map(p => (
                          <button
                            key={p.id}
                            onClick={() => submitPhase3Vote(p.id)}
                            disabled={!!me?.phase3Vote}
                            className={`p-4 rounded-xl border font-bold transition-all
                              ${me?.phase3Vote === p.id 
                                ? 'bg-red-500/20 border-red-500 text-red-400' 
                                : me?.phase3Vote
                                  ? 'bg-zinc-900 border-zinc-800 text-zinc-600 opacity-50'
                                  : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-red-500 hover:bg-red-500/10'}`}
                          >
                            {p.name}
                          </button>
                        ))}
                      </div>
                    )}

                    {gameState.status === 'phase3_chat' && (
                      <div className="flex-grow border border-zinc-800 rounded-lg overflow-hidden">
                        <Chat 
                          messages={chatMessages.filter(m => !m.isPrivate)} 
                          ws={ws} 
                          isDead={isDead} 
                          isPrivate={false}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* PHASE 3: RESULTS */}
                {gameState.status === 'phase3_results' && (
                  <div className="flex flex-col items-center justify-center h-full text-center">
                    <h3 className="text-3xl font-bold text-white mb-6">ELIMINATION COMPLETE</h3>
                    <div className="p-8 bg-zinc-900 border border-zinc-700 rounded-xl w-full max-w-md">
                      <p className="text-xl text-zinc-300 mb-6">The group has spoken.</p>
                      <p className="text-zinc-400">Checking win conditions...</p>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Sidebar */}
      <div className="lg:col-span-1 space-y-6 flex flex-col h-full">
        <PlayerList players={gameState.players} />
        {/* Global chat is available in most phases, except when private chat is active */}
        {gameState.status !== 'phase1_chat' && gameState.status !== 'phase3_chat' && (
          <div className="flex-grow border border-zinc-800 rounded-xl overflow-hidden">
            <Chat messages={chatMessages.filter(m => !m.isPrivate)} ws={ws} isDead={isDead} isPrivate={false} />
          </div>
        )}
      </div>
    </div>
  );
}
