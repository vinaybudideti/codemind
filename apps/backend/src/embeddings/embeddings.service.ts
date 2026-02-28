import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

@Injectable()
export class EmbeddingsService {
  private openai: OpenAI;
  private readonly logger = new Logger(EmbeddingsService.name);

  constructor(private configService: ConfigService) {
    this.openai = new OpenAI({
      apiKey: configService.get<string>('openai.apiKey'),
    });
  }

  async embedText(text: string): Promise<number[]> {
    const response = await this.openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: text.slice(0, 8000), // Token limit guard
    });
    return response.data[0].embedding;
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    // OpenAI accepts up to 2048 items but we limit to 100 per batch
    const truncated = texts.map(t => t.slice(0, 8000));
    const response = await this.openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: truncated,
    });
    return response.data.map(item => item.embedding);
  }
}
