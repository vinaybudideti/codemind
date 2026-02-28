import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import * as crypto from 'crypto';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { EmbeddingsService } from '../embeddings/embeddings.service';
import { CreateConversationDto, SendMessageDto } from './dto/send-message.dto';
import Redis from 'ioredis';

@Injectable()
export class ChatService {
  private anthropic: Anthropic;
  private redis: Redis;
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private prisma: PrismaService,
    private embeddingsService: EmbeddingsService,
    private configService: ConfigService,
  ) {
    this.anthropic = new Anthropic({
      apiKey: configService.get<string>('anthropic.apiKey'),
    });
    this.redis = new Redis(configService.get<string>('redis.url'));
  }

  async listConversations(userId: string, repositoryId: string) {
    return this.prisma.conversation.findMany({
      where: { userId, repositoryId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { messages: true } },
      },
    });
  }

  async createConversation(userId: string, dto: CreateConversationDto) {
    const repo = await this.prisma.repository.findUnique({
      where: { id: dto.repositoryId },
    });
    if (!repo) throw new NotFoundException('Repository not found');
    if (repo.userId !== userId) throw new ForbiddenException();

    return this.prisma.conversation.create({
      data: {
        userId,
        repositoryId: dto.repositoryId,
        title: dto.title || 'New Chat',
      },
    });
  }

  async getConversation(id: string, userId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        repository: { select: { id: true, name: true, status: true } },
      },
    });

    if (!conversation) throw new NotFoundException('Conversation not found');
    if (conversation.userId !== userId) throw new ForbiddenException();

    return conversation;
  }

  async streamMessage(
    conversationId: string,
    userId: string,
    dto: SendMessageDto,
    res: Response,
  ) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { repository: true },
    });

    if (!conversation) throw new NotFoundException('Conversation not found');
    if (conversation.userId !== userId) throw new ForbiddenException();

    const repositoryId = conversation.repositoryId;

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', this.configService.get('frontendUrl'));

    const sendSSE = (data: object) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      // Step 1: Save user message
      await this.prisma.message.create({
        data: {
          conversationId,
          role: 'USER',
          content: dto.content,
        },
      });

      // Step 2: Get/cache query embedding
      const queryEmbedding = await this.getEmbeddingCached(dto.content);

      // Step 3: Find similar chunks
      const relevantChunks = await this.findSimilarChunks(repositoryId, queryEmbedding, 5);

      // Step 4: Build RAG context
      const systemPrompt = `You are an expert code assistant analyzing a software repository.
You have been provided with relevant code snippets from the codebase to answer the user's question.
Always cite which file and line numbers your answer comes from.
If the provided code snippets don't contain enough information, say so clearly.
Format code in markdown code blocks with the appropriate language.`;

      const contextMessage = relevantChunks.length > 0
        ? relevantChunks
            .map(
              chunk =>
                `File: ${chunk.filePath} (lines ${chunk.startLine}-${chunk.endLine})\n\`\`\`\n${chunk.content}\n\`\`\``,
            )
            .join('\n\n---\n\n')
        : 'No specific code context found. Answer based on general knowledge.';

      // Step 5: Get conversation history (last 6 messages)
      const history = await this.getConversationHistory(conversationId, 6);

      // Step 6: Stream from Claude
      let fullResponse = '';

      const stream = await this.anthropic.messages.create({
        model: 'claude-3-5-haiku-20241022',
        max_tokens: 2048,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: `Here is relevant code from the repository:\n\n${contextMessage}`,
          },
          {
            role: 'assistant',
            content: 'I have reviewed the relevant code. How can I help you?',
          },
          ...history,
          { role: 'user', content: dto.content },
        ],
        stream: true,
      });

      for await (const chunk of stream) {
        if (
          chunk.type === 'content_block_delta' &&
          chunk.delta.type === 'text_delta'
        ) {
          const token = chunk.delta.text;
          fullResponse += token;
          sendSSE({ token });
        }
      }

      // Step 7: Save assistant response with sources
      const sources = relevantChunks.map(c => ({
        filePath: c.filePath,
        startLine: c.startLine,
        endLine: c.endLine,
        similarity: c.similarity,
      }));

      await this.prisma.message.create({
        data: {
          conversationId,
          role: 'ASSISTANT',
          content: fullResponse,
          sources,
        },
      });

      // Update conversation title if it's still "New Chat"
      if (conversation.title === 'New Chat') {
        const title = dto.content.slice(0, 60) + (dto.content.length > 60 ? '...' : '');
        await this.prisma.conversation.update({
          where: { id: conversationId },
          data: { title },
        });
      }

      sendSSE({ done: true, sources });
    } catch (error) {
      this.logger.error(`Stream error: ${error.message}`);
      sendSSE({ error: 'An error occurred while processing your request.' });
    } finally {
      res.end();
    }
  }

  private async getEmbeddingCached(query: string): Promise<number[]> {
    const cacheKey = `embedding:${crypto.createHash('md5').update(query).digest('hex')}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch {
      // Redis miss, continue
    }

    const embedding = await this.embeddingsService.embedText(query);

    try {
      await this.redis.setex(cacheKey, 3600, JSON.stringify(embedding));
    } catch {
      // Cache write fail is non-fatal
    }

    return embedding;
  }

  private async findSimilarChunks(
    repositoryId: string,
    queryEmbedding: number[],
    limit: number,
  ) {
    const embeddingStr = `[${queryEmbedding.join(',')}]`;

    const results = await this.prisma.$queryRaw<any[]>`
      SELECT
        id,
        "filePath",
        content,
        "startLine",
        "endLine",
        1 - (embedding <=> ${embeddingStr}::vector) AS similarity
      FROM "CodeChunk"
      WHERE "repositoryId" = ${repositoryId}
        AND embedding IS NOT NULL
      ORDER BY embedding <=> ${embeddingStr}::vector
      LIMIT ${limit}
    `;

    return results;
  }

  private async getConversationHistory(conversationId: string, limit: number) {
    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { role: true, content: true },
    });

    return messages
      .reverse()
      .map(m => ({
        role: m.role === 'USER' ? 'user' : 'assistant',
        content: m.content,
      })) as { role: 'user' | 'assistant'; content: string }[];
  }
}
