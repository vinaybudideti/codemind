import { useState } from 'react';
import { Plus, Github } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface AddRepoFormProps {
  onAdd: (githubUrl: string) => Promise<void>;
  loading?: boolean;
}

export default function AddRepoForm({ onAdd, loading }: AddRepoFormProps) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!url.match(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+/)) {
      setError('Please enter a valid GitHub repository URL');
      return;
    }

    try {
      await onAdd(url.trim());
      setUrl('');
    } catch (err: any) {
      setError(err.message || 'Failed to add repository');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Github size={20} />
          Add Repository
        </CardTitle>
        <CardDescription>
          Paste a GitHub URL to index and chat with any public codebase
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            placeholder="https://github.com/owner/repo"
            value={url}
            onChange={e => {
              setUrl(e.target.value);
              setError('');
            }}
            className="flex-1"
          />
          <Button type="submit" disabled={loading || !url.trim()}>
            {loading ? (
              <span className="animate-spin">⟳</span>
            ) : (
              <>
                <Plus size={16} />
                Add
              </>
            )}
          </Button>
        </form>
        {error && <p className="text-destructive text-sm mt-2">{error}</p>}
        <p className="text-xs text-muted-foreground mt-2">
          Examples: facebook/react, vercel/next.js, nestjs/nest
        </p>
      </CardContent>
    </Card>
  );
}
