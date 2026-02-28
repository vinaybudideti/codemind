import { useState, useEffect } from 'react';
import { reposApi } from '../lib/api';
import { Repository } from '../types';

export function useRepositories() {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRepos = async () => {
    setLoading(true);
    try {
      const { data } = await reposApi.list();
      setRepositories(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load repositories');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRepos();
  }, []);

  // Poll every 5 seconds while any repo is still indexing
  useEffect(() => {
    const hasActive = repositories.some(r => r.status === 'PENDING' || r.status === 'INDEXING');
    if (!hasActive) return;
    const interval = setInterval(async () => {
      try {
        const { data } = await reposApi.list();
        setRepositories(data);
      } catch { /* ignore */ }
    }, 5000);
    return () => clearInterval(interval);
  }, [repositories]);

  const addRepository = async (githubUrl: string): Promise<Repository | null> => {
    try {
      const { data } = await reposApi.create(githubUrl);
      setRepositories(prev => [data, ...prev]);
      return data;
    } catch (err: any) {
      throw new Error(err.response?.data?.message || 'Failed to add repository');
    }
  };

  const removeRepository = async (id: string) => {
    try {
      await reposApi.delete(id);
      setRepositories(prev => prev.filter(r => r.id !== id));
    } catch (err: any) {
      throw new Error(err.response?.data?.message || 'Failed to delete repository');
    }
  };

  const updateRepoStatus = (id: string, status: Repository['status'], totalChunks?: number) => {
    setRepositories(prev =>
      prev.map(r => (r.id === id ? { ...r, status, ...(totalChunks ? { totalChunks } : {}) } : r)),
    );
  };

  return { repositories, loading, error, addRepository, removeRepository, updateRepoStatus, refetch: fetchRepos };
}
