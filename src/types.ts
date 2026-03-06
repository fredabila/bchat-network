export type Role = 'connector' | 'disruptor';

export type GameStatus = 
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

export interface Player {
  id: string;
  name: string;
  status: 'alive' | 'dead';
  score: number;
  role?: Role;
  partnerId?: string;
  phase1Vote?: 'trust' | 'betray';
  phase2Response?: string;
  phase2Vote?: string; // ID of the response they voted for
  phase3Vote?: string; // ID of the player they voted to eliminate
}

export interface AnonymousResponse {
  id: string;
  authorId: string; // 'ai' or player id
  text: string;
}

export interface GameState {
  status: GameStatus;
  players: Player[];
  countdown: number | null;
  levelStartTime: number | null;
  phase1Topic?: string;
  phase2Scenario?: string;
  phase2Responses?: AnonymousResponse[];
  winners?: string[];
  winningTeam?: 'connectors' | 'disruptors' | 'none';
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
  isPrivate?: boolean;
  recipientId?: string;
}
