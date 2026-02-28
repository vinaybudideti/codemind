import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Github, Zap } from 'lucide-react';
import Sidebar from '@/components/layout/Sidebar';
import ChatWindow from '@/components/chat/ChatWindow';
import { chatApi } from '@/lib/api';
import { useChat } from '@/hooks/useChat';
import { useRepositories } from '@/hooks/useRepositories';
import { Conversation } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default function ChatPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const navigate = useNavigate();
  const { repositories } = useRepositories();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const { messages, isStreaming, streamingContent, sendMessage, loadMessages } = useChat(
    conversationId!,
  );

  useEffect(() => {
    if (!conversationId) return;

    const load = async () => {
      setLoading(true);
      try {
        const { data } = await chatApi.getConversation(conversationId);
        setConversation(data);
        loadMessages(data.messages || []);

        // Load all conversations for this repo for sidebar
        const { data: convs } = await chatApi.listConversations(data.repositoryId);
        setConversations(convs);
      } catch {
        navigate('/dashboard');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [conversationId, navigate, loadMessages]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4 animate-pulse">🧠</div>
          <p className="text-muted-foreground">Loading conversation...</p>
        </div>
      </div>
    );
  }

  const repo = conversation?.repository;

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar
        repositories={repositories}
        conversations={conversations}
        activeRepoId={conversation?.repositoryId}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Chat header */}
        <div className="border-b px-6 py-3 flex items-center gap-3 bg-card">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/dashboard')}
            className="shrink-0"
          >
            <ArrowLeft size={16} />
          </Button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Github size={16} className="text-muted-foreground shrink-0" />
              <span className="font-semibold truncate">{repo?.name || 'Repository'}</span>
              {repo?.status === 'READY' && (
                <Badge variant="success" className="text-xs shrink-0">
                  Ready
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground truncate">{conversation?.title}</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
            <Zap size={12} />
            RAG + Claude
          </div>
        </div>

        {/* Chat window */}
        <div className="flex-1 overflow-hidden">
          <ChatWindow
            messages={messages}
            isStreaming={isStreaming}
            streamingContent={streamingContent}
            onSendMessage={sendMessage}
            repoName={repo?.name}
          />
        </div>
      </div>
    </div>
  );
}
