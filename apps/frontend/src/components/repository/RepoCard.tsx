import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Github, Trash2, MessageSquare, Zap, AlertCircle, Clock, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { chatApi } from '@/lib/api';
import { Repository } from '@/types';
import { formatRelativeTime } from '@/lib/utils';

interface RepoCardProps {
  repo: Repository;
  onDelete: (id: string) => Promise<void>;
  onAnalyze?: (id: string) => void;
}

const statusConfig = {
  PENDING: { label: 'Pending', variant: 'secondary' as const, icon: Clock },
  INDEXING: { label: 'Indexing...', variant: 'warning' as const, icon: Clock },
  READY: { label: 'Ready', variant: 'success' as const, icon: CheckCircle },
  FAILED: { label: 'Failed', variant: 'destructive' as const, icon: AlertCircle },
};

export default function RepoCard({ repo, onDelete, onAnalyze }: RepoCardProps) {
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [starting, setStarting] = useState(false);

  const config = statusConfig[repo.status];
  const StatusIcon = config.icon;

  const handleChat = async () => {
    if (repo.status !== 'READY') return;
    setStarting(true);
    try {
      const { data } = await chatApi.createConversation(repo.id);
      navigate(`/chat/${data.id}`);
    } catch (err) {
      console.error(err);
    } finally {
      setStarting(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Delete ${repo.name}? This will remove all indexed chunks and conversations.`)) return;
    setDeleting(true);
    try {
      await onDelete(repo.id);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Github size={18} className="shrink-0 text-muted-foreground" />
            <a
              href={repo.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-sm hover:text-primary truncate"
              onClick={e => e.stopPropagation()}
            >
              {repo.name}
            </a>
          </div>
          <Badge variant={config.variant} className="ml-2 shrink-0 flex items-center gap-1">
            <StatusIcon size={10} />
            {config.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{repo.totalChunks > 0 ? `${repo.totalChunks.toLocaleString()} chunks` : 'Not indexed yet'}</span>
          <span>{formatRelativeTime(repo.createdAt)}</span>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            className="flex-1"
            onClick={handleChat}
            disabled={repo.status !== 'READY' || starting}
          >
            {starting ? (
              <span className="animate-spin">⟳</span>
            ) : (
              <>
                <MessageSquare size={14} />
                Chat
              </>
            )}
          </Button>
          {onAnalyze && repo.status === 'READY' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onAnalyze(repo.id)}
              title="Run bug finder agent"
            >
              <Zap size={14} />
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="text-destructive hover:text-destructive"
            onClick={handleDelete}
            disabled={deleting}
          >
            <Trash2 size={14} />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
