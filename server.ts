import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';
import { GoogleGenAI } from '@google/genai';

const PORT = 3000;

type Role = 'connector' | 'disruptor';

type GameStatus = 
  | 'lobby' 
  | 'role_reveal'
  | 'phase1_chat' 
  | 'phase1_vote' 
  | 'phase1_results' 
  | 'phase2_scenario' 
  | 'phase2_chat'
  | 'phase2_vote' 
  | 'phase2_results' 
  | 'phase3_chat' 
  | 'phase3_vote' 
  | 'phase3_results' 
  | 'ended';

interface Player {
  id: string;
  name: string;
  status: 'alive' | 'dead';
  ws: WebSocket;
  score: number;
  role?: Role;
  partnerId?: string;
  phase1Vote?: 'trust' | 'betray';
  phase2Response?: string;
  phase2Vote?: string;
  phase3Vote?: string;
}

interface AnonymousResponse {
  id: string;
  authorId: string;
  text: string;
}

interface GameState {
  status: GameStatus;
  players: Omit<Player, 'ws'>[];
  countdown: number | null;
  levelStartTime: number | null;
  phase1Topic?: string;
  phase2Scenario?: string;
  phase2Responses?: AnonymousResponse[];
  winners?: string[];
  winningTeam?: 'connectors' | 'disruptors' | 'none';
}

const players: Map<string, Player> = new Map();
let gameState: GameState = {
  status: 'lobby',
  players: [],
  countdown: null,
  levelStartTime: null,
};

let countdownInterval: NodeJS.Timeout | null = null;
let levelTimer: NodeJS.Timeout | null = null;

const MAX_PLAYERS = 10;
const MIN_PLAYERS = 4;

const TOPICS = [
  "What is your biggest regret?",
  "Share a secret you've never told anyone.",
  "What is your most controversial opinion?",
  "If you had to betray a friend for a million dollars, would you?"
];

const SCENARIOS = [
  "You find a wallet with $1000 and an ID. What do you do?",
  "Your best friend's partner hits on you. How do you handle it?",
  "You accidentally scratch a parked car and no one saw. Do you leave a note?"
];

function broadcastState() {
  // We need to hide roles from other players, except disruptors can see other disruptors.
  // We'll send a custom state to each player.
  players.forEach(p => {
    if (p.ws.readyState === WebSocket.OPEN) {
      const stateToSend = {
        ...gameState,
        players: Array.from(players.values()).map(other => {
          // Hide roles unless:
          // 1. It's the player themselves
          // 2. The game has ended
          // 3. Both are disruptors
          let visibleRole = undefined;
          if (gameState.status === 'ended' || other.id === p.id || (p.role === 'disruptor' && other.role === 'disruptor')) {
            visibleRole = other.role;
          }

          return {
            id: other.id,
            name: other.name,
            status: other.status,
            score: other.score,
            role: visibleRole,
            partnerId: other.partnerId,
            phase1Vote: other.phase1Vote,
            phase2Response: other.phase2Response,
            phase2Vote: other.phase2Vote,
            phase3Vote: other.phase3Vote,
          };
        }),
      };
      p.ws.send(JSON.stringify({ type: 'state', state: stateToSend }));
    }
  });
}

function broadcastMessage(type: string, data: any) {
  const message = JSON.stringify({ type, ...data });
  players.forEach(p => {
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(message);
    }
  });
}

function startGameCountdown() {
  if (gameState.status !== 'lobby' || countdownInterval) return;
  
  gameState.countdown = 10;
  broadcastState();

  countdownInterval = setInterval(() => {
    if (gameState.countdown !== null) {
      gameState.countdown--;
      if (gameState.countdown <= 0) {
        clearInterval(countdownInterval!);
        countdownInterval = null;
        startRoleReveal();
      } else {
        broadcastState();
      }
    }
  }, 1000);
}

function startRoleReveal() {
  gameState.status = 'role_reveal';
  gameState.countdown = null;
  gameState.levelStartTime = Date.now();

  const alivePlayers = Array.from(players.values());
  alivePlayers.sort(() => Math.random() - 0.5);

  // Assign roles: roughly 20-30% disruptors
  const numDisruptors = Math.max(1, Math.floor(alivePlayers.length * 0.25));
  
  for (let i = 0; i < alivePlayers.length; i++) {
    alivePlayers[i].role = i < numDisruptors ? 'disruptor' : 'connector';
    alivePlayers[i].score = 0;
  }

  broadcastState();

  if (levelTimer) clearTimeout(levelTimer);
  levelTimer = setTimeout(() => {
    startPhase1Chat();
  }, 10 * 1000); // 10s to see roles
}

function startPhase1Chat() {
  gameState.status = 'phase1_chat';
  gameState.levelStartTime = Date.now();
  gameState.phase1Topic = TOPICS[Math.floor(Math.random() * TOPICS.length)];

  const alivePlayers = Array.from(players.values()).filter(p => p.status === 'alive');
  alivePlayers.sort(() => Math.random() - 0.5);

  // Pair up
  for (let i = 0; i < alivePlayers.length; i += 2) {
    const p1 = alivePlayers[i];
    const p2 = alivePlayers[i + 1];
    if (p2) {
      p1.partnerId = p2.id;
      p2.partnerId = p1.id;
    } else {
      p1.partnerId = undefined; // Odd one out
    }
  }

  broadcastState();

  if (levelTimer) clearTimeout(levelTimer);
  levelTimer = setTimeout(() => {
    startPhase1Vote();
  }, 60 * 1000);
}

function startPhase1Vote() {
  gameState.status = 'phase1_vote';
  gameState.levelStartTime = Date.now();
  broadcastState();

  if (levelTimer) clearTimeout(levelTimer);
  levelTimer = setTimeout(() => {
    endPhase1();
  }, 30 * 1000);
}

function endPhase1() {
  gameState.status = 'phase1_results';
  const alivePlayers = Array.from(players.values()).filter(p => p.status === 'alive');
  
  // Resolve Prisoner's Dilemma
  const processed = new Set<string>();

  alivePlayers.forEach(p1 => {
    if (processed.has(p1.id)) return;
    
    const p2 = p1.partnerId ? players.get(p1.partnerId) : null;
    
    if (p2) {
      const v1 = p1.phase1Vote || 'trust'; // default to trust if no vote
      const v2 = p2.phase1Vote || 'trust';

      if (v1 === 'trust' && v2 === 'trust') {
        p1.score += 50;
        p2.score += 50;
      } else if (v1 === 'betray' && v2 === 'trust') {
        p1.score += 100;
        p2.score -= 50;
      } else if (v1 === 'trust' && v2 === 'betray') {
        p1.score -= 50;
        p2.score += 100;
      } else {
        p1.score -= 25;
        p2.score -= 25;
      }
      processed.add(p1.id);
      processed.add(p2.id);
    } else {
      // Odd one out gets a free pass
      p1.score += 25;
      p1.phase1Vote = 'trust';
    }
  });

  broadcastState();

  if (levelTimer) clearTimeout(levelTimer);
  levelTimer = setTimeout(() => {
    startPhase2Scenario();
  }, 15 * 1000);
}

function startPhase2Scenario() {
  gameState.status = 'phase2_scenario';
  gameState.levelStartTime = Date.now();
  gameState.phase2Scenario = SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)];
  gameState.phase2Responses = [];
  
  // Clear previous phase data
  players.forEach(p => {
    p.partnerId = undefined;
    p.phase1Vote = undefined;
    p.phase3Vote = undefined; // Clear previous elimination votes
  });

  broadcastState();

  if (levelTimer) clearTimeout(levelTimer);
  levelTimer = setTimeout(() => {
    startPhase2Chat();
  }, 60 * 1000);
}

async function startPhase2Chat() {
  gameState.status = 'phase2_chat';
  gameState.levelStartTime = Date.now();
  
  // Collect responses
  const alivePlayers = Array.from(players.values()).filter(p => p.status === 'alive');
  const responses: AnonymousResponse[] = [];
  
  alivePlayers.forEach(p => {
    if (p.phase2Response) {
      responses.push({
        id: Math.random().toString(36).substring(2, 9),
        authorId: p.id,
        text: p.phase2Response
      });
    }
  });

  // Add an AI generated response to confuse them
  let aiText = "I would try to understand their perspective first before jumping to conclusions. Communication is key.";
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `You are playing a social deduction game. The scenario is: "${gameState.phase2Scenario}". Provide a short, realistic 1-2 sentence response that a human player might type. Do not reveal you are an AI.`,
    });
    if (response.text) aiText = response.text;
  } catch (e) {
    console.error("AI generation failed", e);
  }

  responses.push({
    id: Math.random().toString(36).substring(2, 9),
    authorId: 'ai',
    text: aiText
  });

  // Shuffle responses
  responses.sort(() => Math.random() - 0.5);
  gameState.phase2Responses = responses;

  broadcastState();

  if (levelTimer) clearTimeout(levelTimer);
  levelTimer = setTimeout(() => {
    startPhase2Vote();
  }, 90 * 1000);
}

function startPhase2Vote() {
  gameState.status = 'phase2_vote';
  gameState.levelStartTime = Date.now();
  broadcastState();

  if (levelTimer) clearTimeout(levelTimer);
  levelTimer = setTimeout(() => {
    endPhase2();
  }, 30 * 1000);
}

function endPhase2() {
  gameState.status = 'phase2_results';
  
  const alivePlayers = Array.from(players.values()).filter(p => p.status === 'alive');
  
  // Tally votes for responses
  const voteCounts: Record<string, number> = {};
  alivePlayers.forEach(p => {
    if (p.phase2Vote) {
      voteCounts[p.phase2Vote] = (voteCounts[p.phase2Vote] || 0) + 1;
    }
  });

  // Award points to authors of highly voted responses
  gameState.phase2Responses?.forEach(resp => {
    const votes = voteCounts[resp.id] || 0;
    if (votes > 0 && resp.authorId !== 'ai') {
      const author = players.get(resp.authorId);
      if (author) {
        author.score += votes * 20;
      }
    }
  });

  broadcastState();

  if (levelTimer) clearTimeout(levelTimer);
  levelTimer = setTimeout(() => {
    startPhase3Chat();
  }, 15 * 1000);
}

function startPhase3Chat() {
  gameState.status = 'phase3_chat';
  gameState.levelStartTime = Date.now();
  
  // Clear previous phase data
  players.forEach(p => {
    p.phase2Response = undefined;
    p.phase2Vote = undefined;
  });

  broadcastState();

  if (levelTimer) clearTimeout(levelTimer);
  levelTimer = setTimeout(() => {
    startPhase3Vote();
  }, 90 * 1000);
}

function startPhase3Vote() {
  gameState.status = 'phase3_vote';
  gameState.levelStartTime = Date.now();
  broadcastState();

  if (levelTimer) clearTimeout(levelTimer);
  levelTimer = setTimeout(() => {
    endPhase3();
  }, 30 * 1000);
}

function endPhase3() {
  gameState.status = 'phase3_results';
  
  const alivePlayers = Array.from(players.values()).filter(p => p.status === 'alive');
  
  // Tally elimination votes
  const voteCounts: Record<string, number> = {};
  alivePlayers.forEach(p => {
    if (p.phase3Vote) {
      voteCounts[p.phase3Vote] = (voteCounts[p.phase3Vote] || 0) + 1;
    }
  });

  let maxVotes = 0;
  let eliminatedId: string | null = null;
  let tie = false;

  for (const [id, votes] of Object.entries(voteCounts)) {
    if (votes > maxVotes) {
      maxVotes = votes;
      eliminatedId = id;
      tie = false;
    } else if (votes === maxVotes) {
      tie = true;
    }
  }

  if (eliminatedId && !tie) {
    const p = players.get(eliminatedId);
    if (p) {
      p.status = 'dead';
      broadcastMessage('chat', { senderId: 'system', senderName: 'SYSTEM', text: `${p.name} was eliminated. They were a ${p.role?.toUpperCase()}.` });
    }
  } else {
    broadcastMessage('chat', { senderId: 'system', senderName: 'SYSTEM', text: `Vote tied or skipped. No one was eliminated.` });
  }

  broadcastState();

  if (levelTimer) clearTimeout(levelTimer);
  levelTimer = setTimeout(() => {
    checkWinCondition();
  }, 10 * 1000);
}

function checkWinCondition() {
  const alivePlayers = Array.from(players.values()).filter(p => p.status === 'alive');
  const disruptors = alivePlayers.filter(p => p.role === 'disruptor');
  const connectors = alivePlayers.filter(p => p.role === 'connector');

  if (disruptors.length === 0) {
    endGame('connectors');
  } else if (disruptors.length >= connectors.length) {
    endGame('disruptors');
  } else {
    // Loop back to Phase 2
    startPhase2Scenario();
  }
}

function endGame(winningTeam: 'connectors' | 'disruptors' | 'none') {
  gameState.status = 'ended';
  gameState.winningTeam = winningTeam;
  
  if (levelTimer) clearTimeout(levelTimer);
  
  const alivePlayers = Array.from(players.values()).filter(p => p.status === 'alive');
  gameState.winners = alivePlayers.filter(p => p.role === (winningTeam === 'connectors' ? 'connector' : 'disruptor')).map(p => p.name);
  
  broadcastState();
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    let playerId: string | null = null;

    // Send initial state to the new client
    ws.send(JSON.stringify({ type: 'state', state: gameState })); // Will be updated correctly on join

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());

        if (data.type === 'join') {
          if (gameState.status !== 'lobby') {
            ws.send(JSON.stringify({ type: 'error', message: 'Game already in progress' }));
            return;
          }
          if (players.size >= MAX_PLAYERS) {
            ws.send(JSON.stringify({ type: 'error', message: 'Lobby is full' }));
            return;
          }

          playerId = Math.random().toString(36).substring(2, 9);
          players.set(playerId, {
            id: playerId,
            name: data.name || `Player ${players.size + 1}`,
            status: 'alive',
            ws,
            score: 0
          });

          ws.send(JSON.stringify({ type: 'joined', id: playerId }));
          broadcastState();

          if (players.size >= MIN_PLAYERS && !countdownInterval) {
             // We can start with fewer than max if admin forces, but let's auto start at max
             if (players.size === MAX_PLAYERS) {
               startGameCountdown();
             }
          }
        } else if (data.type === 'chat') {
          const p = playerId ? players.get(playerId) : null;
          if (p && p.status === 'alive') {
            if (data.isPrivate && p.partnerId) {
              const partner = players.get(p.partnerId);
              if (partner && partner.ws.readyState === WebSocket.OPEN) {
                partner.ws.send(JSON.stringify({ type: 'chat', senderId: p.id, senderName: p.name, text: data.text, isPrivate: true }));
                p.ws.send(JSON.stringify({ type: 'chat', senderId: p.id, senderName: p.name, text: data.text, isPrivate: true }));
              }
            } else {
              broadcastMessage('chat', { senderId: p.id, senderName: p.name, text: data.text });
            }
          }
        } else if (data.type === 'phase1_vote') {
          const p = playerId ? players.get(playerId) : null;
          if (p && p.status === 'alive' && gameState.status === 'phase1_vote') {
            p.phase1Vote = data.vote;
            broadcastState();
          }
        } else if (data.type === 'phase2_submit') {
          const p = playerId ? players.get(playerId) : null;
          if (p && p.status === 'alive' && gameState.status === 'phase2_scenario') {
            p.phase2Response = data.response;
            broadcastState();
          }
        } else if (data.type === 'phase2_vote') {
          const p = playerId ? players.get(playerId) : null;
          if (p && p.status === 'alive' && gameState.status === 'phase2_vote') {
            p.phase2Vote = data.vote;
            broadcastState();
          }
        } else if (data.type === 'phase3_vote') {
          const p = playerId ? players.get(playerId) : null;
          if (p && p.status === 'alive' && gameState.status === 'phase3_vote') {
            p.phase3Vote = data.vote;
            broadcastState();
          }
        } else if (data.type === 'admin_start') {
           if (gameState.status === 'lobby' && players.size >= 1) {
             startGameCountdown();
           }
        } else if (data.type === 'admin_skip') {
           if (gameState.status === 'role_reveal') startPhase1Chat();
           else if (gameState.status === 'phase1_chat') startPhase1Vote();
           else if (gameState.status === 'phase1_vote') endPhase1();
           else if (gameState.status === 'phase1_results') startPhase2Scenario();
           else if (gameState.status === 'phase2_scenario') startPhase2Chat();
           else if (gameState.status === 'phase2_chat') startPhase2Vote();
           else if (gameState.status === 'phase2_vote') endPhase2();
           else if (gameState.status === 'phase2_results') startPhase3Chat();
           else if (gameState.status === 'phase3_chat') startPhase3Vote();
           else if (gameState.status === 'phase3_vote') endPhase3();
           else if (gameState.status === 'phase3_results') checkWinCondition();
        }
      } catch (e) {
        console.error('Invalid message', e);
      }
    });

    ws.on('close', () => {
      if (playerId) {
        players.delete(playerId);
        broadcastState();
        
        if (gameState.status === 'lobby' && players.size < MAX_PLAYERS && countdownInterval) {
          clearInterval(countdownInterval);
          countdownInterval = null;
          gameState.countdown = null;
          broadcastState();
        }
      }
    });
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
