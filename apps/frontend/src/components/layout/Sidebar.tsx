import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Github,
  MessageSquare,
  LayoutDashboard,
  LogOut,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/authStore';
import { chatApi } from '@/lib/api';
import { Repository, Conversation } from '@/types';
import { cn } from '@/lib/utils';

interface SidebarProps {
  repositories: Repository[];
  conversations?: Conversation[];
  activeRepoId?: string;
  onRepoSelect?: (repoId: string) => void;
}

export default function Sidebar({
  repositories,
  conversations = [],
  activeRepoId,
  onRepoSelect,
}: SidebarProps) {
  const navigate = useNavigate();
  const { conversationId } = useParams();
  const { user, logout } = useAuthStore();
  const [expandedRepo, setExpandedRepo] = useState<string | null>(activeRepoId || null);
  const [creatingChat, setCreatingChat] = useState<string | null>(null);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleNewChat = async (repoId: string) => {
    setCreatingChat(repoId);
    try {
      const { data } = await chatApi.createConversation(repoId);
      navigate(`/chat/${data.id}`);
    } catch (err) {
      console.error(err);
    } finally {
      setCreatingChat(null);
    }
  };

  return (
    <div className="w-64 bg-card border-r flex flex-col h-full shrink-0">
      {/* Header */}
      <div className="p-4 border-b">
        <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2">
          <span className="text-xl">🧠</span>
          <span className="font-bold text-lg">CodeMind</span>
        </button>
      </div>

      {/* Navigation */}
      <div className="p-2">
        <Button
          variant="ghost"
          className="w-full justify-start gap-2"
          onClick={() => navigate('/dashboard')}
        >
          <LayoutDashboard size={16} />
          Dashboard
        </Button>
      </div>

      {/* Repositories */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-2 py-1">
          Repositories
        </p>
        {repositories.length === 0 ? (
          <p className="text-xs text-muted-foreground px-2 py-1">No repositories yet</p>
        ) : (
          repositories.map(repo => (
            <div key={repo.id}>
              <button
                onClick={() => {
                  setExpandedRepo(expandedRepo === repo.id ? null : repo.id);
                  onRepoSelect?.(repo.id);
                }}
                className={cn(
                  'w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm hover:bg-muted transition-colors text-left',
                  activeRepoId === repo.id && 'bg-muted',
                )}
              >
                <Github size={14} className="shrink-0 text-muted-foreground" />
                <span className="truncate flex-1">{repo.name.split('/')[1] || repo.name}</span>
                <ChevronRight
                  size={14}
                  className={cn(
                    'shrink-0 text-muted-foreground transition-transform',
                    expandedRepo === repo.id && 'rotate-90',
                  )}
                />
              </button>

              {expandedRepo === repo.id && repo.status === 'READY' && (
                <div className="ml-4 mt-1 space-y-0.5">
                  <button
                    onClick={() => handleNewChat(repo.id)}
                    disabled={!!creatingChat}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded-md text-xs text-primary hover:bg-muted transition-colors"
                  >
                    <Plus size={12} />
                    New Chat
                  </button>
                  {conversations
                    .filter(c => c.repositoryId === repo.id)
                    .map(conv => (
                      <button
                        key={conv.id}
                        onClick={() => navigate(`/chat/${conv.id}`)}
                        className={cn(
                          'w-full flex items-center gap-2 px-2 py-1 rounded-md text-xs hover:bg-muted transition-colors text-left',
                          conversationId === conv.id && 'bg-muted font-medium',
                        )}
                      >
                        <MessageSquare size={12} className="shrink-0 text-muted-foreground" />
                        <span className="truncate">{conv.title}</span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary">
            {user?.name?.[0]?.toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{user?.name}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" className="w-full justify-start gap-2" onClick={handleLogout}>
          <LogOut size={14} />
          Sign Out
        </Button>
      </div>
    </div>
  );
}
