import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';

interface Finding {
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  line: number;
  issue: string;
  suggestion: string;
  filePath?: string;
}

@Injectable()
export class AgentService {
  private anthropic: Anthropic;
  private readonly logger = new Logger(AgentService.name);

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {
    this.anthropic = new Anthropic({
      apiKey: configService.get<string>('anthropic.apiKey'),
    });
  }

  async runBugFinder(repositoryId: string, userId: string, res: Response) {
    // Verify ownership
    const repo = await this.prisma.repository.findUnique({
      where: { id: repositoryId },
    });

    if (!repo || repo.userId !== userId) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (event: string, data: object) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      sendEvent('status', { message: 'Starting analysis...' });

      // Get all unique file paths
      const files = await this.prisma.codeChunk.findMany({
        where: { repositoryId },
        select: { filePath: true },
        distinct: ['filePath'],
        take: 20, // Analyze up to 20 files to keep cost reasonable
      });

      sendEvent('status', { message: `Analyzing ${files.length} files...` });

      const findings: Finding[] = [];

      for (const file of files) {
        const chunks = await this.prisma.codeChunk.findMany({
          where: { repositoryId, filePath: file.filePath },
          orderBy: { startLine: 'asc' },
          select: { content: true },
        });

        const fileContent = chunks.map(c => c.content).join('\n');
        sendEvent('progress', { file: file.filePath });

        try {
          const response = await this.anthropic.messages.create({
            model: 'claude-3-5-haiku-20241022',
            max_tokens: 1024,
            messages: [
              {
                role: 'user',
                content: `Analyze this code for bugs, security vulnerabilities, memory leaks, or code smells.
Be specific. Only report real issues, not style preferences.
Return a JSON array of findings with shape: [{ "severity": "HIGH"|"MEDIUM"|"LOW", "line": number, "issue": string, "suggestion": string }]
If no issues found, return empty array [].

File: ${file.filePath}
\`\`\`
${fileContent.slice(0, 3000)}
\`\`\``,
              },
            ],
          });

          const text =
            response.content[0].type === 'text' ? response.content[0].text : '[]';
          const jsonMatch = text.match(/\[[\s\S]*\]/);

          if (jsonMatch) {
            const fileFindings: Finding[] = JSON.parse(jsonMatch[0]);
            fileFindings.forEach(f => findings.push({ ...f, filePath: file.filePath }));

            if (fileFindings.length > 0) {
              sendEvent('finding', {
                filePath: file.filePath,
                findings: fileFindings,
              });
            }
          }
        } catch (err) {
          this.logger.error(`Failed to analyze ${file.filePath}: ${err.message}`);
          // Continue with other files
        }
      }

      sendEvent('summary', {
        totalFindings: findings.length,
        high: findings.filter(f => f.severity === 'HIGH').length,
        medium: findings.filter(f => f.severity === 'MEDIUM').length,
        low: findings.filter(f => f.severity === 'LOW').length,
        findings,
      });

      sendEvent('done', {});
    } catch (error) {
      this.logger.error(`Bug finder error: ${error.message}`);
      sendEvent('error', { message: error.message });
    } finally {
      res.end();
    }
  }
}
