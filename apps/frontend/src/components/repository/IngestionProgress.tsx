import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/authStore';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';

interface IngestionProgressProps {
  repositoryId: string;
  onComplete: (totalChunks: number) => void;
  onError: () => void;
}

interface ProgressData {
  type: 'progress' | 'complete' | 'error';
  percent?: number;
  message?: string;
  totalChunks?: number;
  error?: string;
}

export default function IngestionProgress({
  repositoryId,
  onComplete,
  onError,
}: IngestionProgressProps) {
  const [progress, setProgress] = useState<ProgressData>({
    type: 'progress',
    percent: 0,
    message: 'Starting...',
  });
  const { accessToken } = useAuthStore();

  useEffect(() => {
    let cancelled = false;

    const connect = async () => {
      try {
        const response = await fetch(`/api/repositories/${repositoryId}/status`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (!response.ok || !response.body) {
          if (!cancelled) onError();
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;

          const text = decoder.decode(value, { stream: true });
          for (const line of text.split('\n')) {
            if (!line.startsWith('data: ')) continue;
            try {
              const data: ProgressData = JSON.parse(line.slice(6));
              if (cancelled) return;
              setProgress(data);
              if (data.type === 'complete') { onComplete(data.totalChunks || 0); return; }
              if (data.type === 'error') { onError(); return; }
            } catch { /* skip malformed */ }
          }
        }
      } catch {
        if (!cancelled) onError();
      }
    };

    connect();
    return () => { cancelled = true; };
  }, [repositoryId, accessToken, onComplete, onError]);

  return (
    <div className="bg-muted rounded-lg p-4 space-y-2">
      <div className="flex items-center gap-2 text-sm">
        {progress.type === 'complete' ? (
          <CheckCircle size={16} className="text-green-500" />
        ) : progress.type === 'error' ? (
          <XCircle size={16} className="text-destructive" />
        ) : (
          <Loader2 size={16} className="animate-spin text-primary" />
        )}
        <span className="font-medium">
          {progress.type === 'complete'
            ? `Indexed ${progress.totalChunks?.toLocaleString()} chunks`
            : progress.type === 'error'
              ? 'Indexing failed'
              : progress.message}
        </span>
      </div>
      {progress.type === 'progress' && (
        <div className="w-full bg-background rounded-full h-2">
          <div
            className="bg-primary h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress.percent || 5}%` }}
          />
        </div>
      )}
      {progress.type === 'error' && (
        <p className="text-xs text-destructive">{progress.error}</p>
      )}
    </div>
  );
}
