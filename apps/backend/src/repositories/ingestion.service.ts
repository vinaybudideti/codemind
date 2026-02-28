import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import simpleGit from 'simple-git';
import { glob } from 'glob';
import { PrismaService } from '../prisma/prisma.service';
import { EmbeddingsService } from '../embeddings/embeddings.service';
import { Subject } from 'rxjs';

export interface IngestionProgress {
  type: 'progress' | 'complete' | 'error';
  percent?: number;
  message?: string;
  totalChunks?: number;
  error?: string;
}

interface Chunk {
  filePath: string;
  content: string;
  startLine: number;
  endLine: number;
}

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);
  private progressSubjects = new Map<string, Subject<IngestionProgress>>();

  constructor(
    private prisma: PrismaService,
    private embeddingsService: EmbeddingsService,
    private configService: ConfigService,
  ) {}

  getProgressSubject(repositoryId: string): Subject<IngestionProgress> {
    if (!this.progressSubjects.has(repositoryId)) {
      this.progressSubjects.set(repositoryId, new Subject<IngestionProgress>());
    }
    return this.progressSubjects.get(repositoryId);
  }

  async ingestRepository(repositoryId: string, githubUrl: string): Promise<void> {
    const subject = this.getProgressSubject(repositoryId);
    const tmpDir = path.join('/tmp', 'codemind', repositoryId);

    try {
      await this.prisma.repository.update({
        where: { id: repositoryId },
        data: { status: 'INDEXING' },
      });

      subject.next({ type: 'progress', percent: 5, message: 'Cloning repository...' });

      // STEP 1: Clone
      if (fs.existsSync(tmpDir)) {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
      fs.mkdirSync(tmpDir, { recursive: true });

      const git = simpleGit();
      await git.clone(githubUrl, tmpDir, ['--depth', '1']);

      subject.next({ type: 'progress', percent: 20, message: 'Scanning files...' });

      // STEP 2: Find code files
      const codeExtensions = 'ts,js,tsx,jsx,py,go,java,cs,cpp,c,h,rb,php,swift,rs,md,json,yaml,yml,toml,sh,env.example';
      const patterns = codeExtensions.split(',').map(ext => `**/*.${ext}`);

      const allFiles: string[] = [];
      for (const pattern of patterns) {
        const files = await glob(pattern, {
          cwd: tmpDir,
          absolute: true,
          ignore: [
            '**/node_modules/**',
            '**/.git/**',
            '**/dist/**',
            '**/build/**',
            '**/__pycache__/**',
            '**/vendor/**',
            '**/.next/**',
            '**/coverage/**',
          ],
        });
        allFiles.push(...files);
      }

      // Deduplicate
      const uniqueFiles = [...new Set(allFiles)];

      // Size guard: max 10k files
      if (uniqueFiles.length > 10000) {
        throw new Error('Repository too large (>10,000 files). Please use a smaller repository.');
      }

      subject.next({
        type: 'progress',
        percent: 30,
        message: `Found ${uniqueFiles.length} files. Chunking...`,
      });

      // STEP 3: Chunk all files
      const allChunks: Chunk[] = [];
      for (const filePath of uniqueFiles) {
        try {
          const content = fs.readFileSync(filePath, 'utf-8');
          // Skip binary-like files or very large files
          if (content.length > 500000) continue;
          const relativePath = filePath.replace(tmpDir + '/', '');
          const chunks = this.chunkFile(content, relativePath);
          allChunks.push(...chunks);
        } catch {
          // Skip unreadable files
        }
      }

      subject.next({
        type: 'progress',
        percent: 45,
        message: `Created ${allChunks.length} chunks. Generating embeddings...`,
      });

      // STEP 4: Generate embeddings in batches of 100
      const BATCH_SIZE = 100;
      let processed = 0;

      for (let i = 0; i < allChunks.length; i += BATCH_SIZE) {
        const batch = allChunks.slice(i, i + BATCH_SIZE);
        const texts = batch.map(c => `File: ${c.filePath}\n\n${c.content}`);

        let embeddings: number[][];
        try {
          embeddings = await this.embeddingsService.embedBatch(texts);
        } catch (err) {
          this.logger.error(`Embedding batch failed: ${err.message}`);
          // Insert chunks without embeddings rather than failing completely
          embeddings = batch.map(() => null);
        }

        // STEP 5: Store in DB
        for (let j = 0; j < batch.length; j++) {
          const chunk = batch[j];
          const created = await this.prisma.codeChunk.create({
            data: {
              repositoryId,
              filePath: chunk.filePath,
              content: chunk.content,
              startLine: chunk.startLine,
              endLine: chunk.endLine,
            },
          });

          if (embeddings[j]) {
            const embeddingStr = `[${embeddings[j].join(',')}]`;
            await this.prisma.$executeRaw`
              UPDATE "CodeChunk"
              SET embedding = ${embeddingStr}::vector
              WHERE id = ${created.id}
            `;
          }
        }

        processed += batch.length;
        const percent = Math.min(90, 45 + Math.floor((processed / allChunks.length) * 45));
        subject.next({
          type: 'progress',
          percent,
          message: `Embedded ${processed}/${allChunks.length} chunks...`,
        });
      }

      // STEP 6: Update repo status
      await this.prisma.repository.update({
        where: { id: repositoryId },
        data: { status: 'READY', totalChunks: allChunks.length },
      });

      subject.next({ type: 'complete', percent: 100, totalChunks: allChunks.length });
      subject.complete();

    } catch (error) {
      this.logger.error(`Ingestion failed for ${repositoryId}: ${error.message}`);
      await this.prisma.repository.update({
        where: { id: repositoryId },
        data: { status: 'FAILED' },
      });
      subject.next({ type: 'error', error: error.message });
      subject.complete();
    } finally {
      // Cleanup temp directory
      try {
        if (fs.existsSync(tmpDir)) {
          fs.rmSync(tmpDir, { recursive: true, force: true });
        }
      } catch {
        // Ignore cleanup errors
      }
      this.progressSubjects.delete(repositoryId);
    }
  }

  private chunkFile(content: string, filePath: string): Chunk[] {
    const lines = content.split('\n');
    const chunks: Chunk[] = [];
    const CHUNK_SIZE = 50;
    const OVERLAP = 10;

    for (let i = 0; i < lines.length; i += CHUNK_SIZE - OVERLAP) {
      const chunkLines = lines.slice(i, i + CHUNK_SIZE);
      const chunkContent = chunkLines.join('\n');

      if (chunkContent.trim().length < 50) continue;

      chunks.push({
        filePath,
        content: chunkContent,
        startLine: i + 1,
        endLine: i + chunkLines.length,
      });
    }

    return chunks;
  }
}
