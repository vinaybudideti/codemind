export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface Repository {
  id: string;
  name: string;
  githubUrl: string;
  description?: string;
  status: 'PENDING' | 'INDEXING' | 'READY' | 'FAILED';
  totalChunks: number;
  createdAt: string;
  updatedAt: string;
  _count?: { conversations: number };
}

export interface Conversation {
  id: string;
  title: string;
  repositoryId: string;
  createdAt: string;
  updatedAt: string;
  _count?: { messages: number };
  repository?: { id: string; name: string; status: string };
  messages?: Message[];
}

export interface MessageSource {
  filePath: string;
  startLine: number;
  endLine: number;
  similarity?: number;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  sources?: MessageSource[];
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokens {
  user: User;
}

export interface Finding {
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  line: number;
  issue: string;
  suggestion: string;
  filePath?: string;
}

export interface BugFinderSummary {
  totalFindings: number;
  high: number;
  medium: number;
  low: number;
  findings: Finding[];
}
