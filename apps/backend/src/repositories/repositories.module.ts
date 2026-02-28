import { Module } from '@nestjs/common';
import { RepositoriesService } from './repositories.service';
import { RepositoriesController } from './repositories.controller';
import { IngestionService } from './ingestion.service';
import { EmbeddingsModule } from '../embeddings/embeddings.module';

@Module({
  imports: [EmbeddingsModule],
  controllers: [RepositoriesController],
  providers: [RepositoriesService, IngestionService],
  exports: [RepositoriesService],
})
export class RepositoriesModule {}
