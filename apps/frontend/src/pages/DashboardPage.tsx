import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, Database, MessageSquare } from 'lucide-react';
import Sidebar from '@/components/layout/Sidebar';
import AddRepoForm from '@/components/repository/AddRepoForm';
import RepoCard from '@/components/repository/RepoCard';
import IngestionProgress from '@/components/repository/IngestionProgress';
import { useRepositories } from '@/hooks/useRepositories';
import { useAuthStore } from '@/store/authStore';
import { BugFinderSummary, Finding } from '@/types';
import { Badge } from '@/components/ui/badge';

interface ActiveIngestion {
  repoId: string;
  repoName: string;
}

interface BugReport {
  repoId: string;
  summary: BugFinderSummary | null;
  findings: Finding[];
  running: boolean;
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { repositories, loading, addRepository, removeRepository, updateRepoStatus } = useRepositories();
  const { user, accessToken } = useAuthStore();
  const [addingRepo, setAddingRepo] = useState(false);
  const [activeIngestions, setActiveIngestions] = useState<ActiveIngestion[]>([]);
  const [bugReport, setBugReport] = useState<BugReport | null>(null);

  const handleAddRepo = async (githubUrl: string) => {
    setAddingRepo(true);
    try {
      const repo = await addRepository(githubUrl);
      if (repo) {
        setActiveIngestions(prev => [...prev, { repoId: repo.id, repoName: repo.name }]);
      }
    } finally {
      setAddingRepo(false);
    }
  };

  const handleIngestionComplete = (repoId: string, totalChunks: number) => {
    updateRepoStatus(repoId, 'READY', totalChunks);
    setActiveIngestions(prev => prev.filter(i => i.repoId !== repoId));
  };

  const handleIngestionError = (repoId: string) => {
    updateRepoStatus(repoId, 'FAILED');
    setActiveIngestions(prev => prev.filter(i => i.repoId !== repoId));
  };

  const handleAnalyze = async (repoId: string) => {
    setBugReport({ repoId, summary: null, findings: [], running: true });

    const response = await fetch(`/api/agent/analyze/${repoId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('event: ')) continue;
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.findings) {
              setBugReport(prev =>
                prev ? { ...prev, findings: [...prev.findings, ...data.findings] } : prev,
              );
            }
            if (data.totalFindings !== undefined) {
              setBugReport(prev =>
                prev ? { ...prev, summary: data, running: false } : prev,
              );
            }
          } catch {
            // skip
          }
        }
      }
    }
  };

  const readyRepos = repositories.filter(r => r.status === 'READY');

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar repositories={repositories} />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold">Welcome back, {user?.name?.split(' ')[0]} 👋</h1>
            <p className="text-muted-foreground mt-1">
              {repositories.length === 0
                ? 'Add your first GitHub repository to get started'
                : `${readyRepos.length} of ${repositories.length} repositories ready`}
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Repositories', value: repositories.length, icon: Database },
              { label: 'Ready to Chat', value: readyRepos.length, icon: MessageSquare },
              {
                label: 'Total Chunks',
                value: repositories.reduce((s, r) => s + r.totalChunks, 0).toLocaleString(),
                icon: Zap,
              },
            ].map(stat => (
              <div key={stat.label} className="bg-card border rounded-xl p-4">
                <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                  <stat.icon size={16} />
                  {stat.label}
                </div>
                <p className="text-2xl font-bold">{stat.value}</p>
              </div>
            ))}
          </div>

          {/* Add repo form */}
          <AddRepoForm onAdd={handleAddRepo} loading={addingRepo} />

          {/* Active ingestions */}
          {activeIngestions.map(ingestion => (
            <div key={ingestion.repoId} className="space-y-2">
              <p className="text-sm font-medium">Indexing {ingestion.repoName}...</p>
              <IngestionProgress
                repositoryId={ingestion.repoId}
                onComplete={chunks => handleIngestionComplete(ingestion.repoId, chunks)}
                onError={() => handleIngestionError(ingestion.repoId)}
              />
            </div>
          ))}

          {/* Bug report */}
          {bugReport && (
            <div className="bg-card border rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold flex items-center gap-2">
                  <Zap size={16} className="text-primary" />
                  Bug Finder Results
                </h3>
                {bugReport.running && (
                  <span className="text-sm text-muted-foreground animate-pulse">Analyzing...</span>
                )}
              </div>
              {bugReport.summary && (
                <div className="flex gap-3">
                  <Badge variant="destructive">{bugReport.summary.high} High</Badge>
                  <Badge variant="warning">{bugReport.summary.medium} Medium</Badge>
                  <Badge variant="secondary">{bugReport.summary.low} Low</Badge>
                </div>
              )}
              {bugReport.findings.slice(0, 10).map((f, i) => (
                <div key={i} className="border rounded-lg p-3 space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        f.severity === 'HIGH'
                          ? 'destructive'
                          : f.severity === 'MEDIUM'
                            ? 'warning'
                            : 'secondary'
                      }
                    >
                      {f.severity}
                    </Badge>
                    <span className="text-muted-foreground text-xs">{f.filePath}:{f.line}</span>
                  </div>
                  <p className="font-medium">{f.issue}</p>
                  <p className="text-muted-foreground text-xs">{f.suggestion}</p>
                </div>
              ))}
            </div>
          )}

          {/* Repositories grid */}
          {loading ? (
            <div className="text-center py-12 text-muted-foreground">Loading repositories...</div>
          ) : repositories.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <p className="text-4xl mb-4">🧠</p>
              <p className="text-lg font-medium">No repositories yet</p>
              <p className="text-sm">Add a GitHub URL above to get started</p>
            </div>
          ) : (
            <div>
              <h2 className="text-lg font-semibold mb-4">Your Repositories</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {repositories.map(repo => (
                  <RepoCard
                    key={repo.id}
                    repo={repo}
                    onDelete={removeRepository}
                    onAnalyze={handleAnalyze}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
