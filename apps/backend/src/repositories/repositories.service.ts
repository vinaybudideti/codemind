import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRepositoryDto } from './dto/create-repository.dto';
import { IngestionService, IngestionProgress } from './ingestion.service';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class RepositoriesService {
  constructor(
    private prisma: PrismaService,
    private ingestionService: IngestionService,
  ) {}

  async findAll(userId: string) {
    return this.prisma.repository.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        githubUrl: true,
        description: true,
        status: true,
        totalChunks: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { conversations: true } },
      },
    });
  }

  async findOne(id: string, userId: string) {
    const repo = await this.prisma.repository.findUnique({
      where: { id },
      include: {
        _count: { select: { codeChunks: true, conversations: true } },
      },
    });

    if (!repo) throw new NotFoundException('Repository not found');
    if (repo.userId !== userId) throw new ForbiddenException();

    return repo;
  }

  async create(userId: string, dto: CreateRepositoryDto) {
    // Extract repo name from URL
    const urlParts = dto.githubUrl.replace('https://github.com/', '').split('/');
    if (urlParts.length < 2) {
      throw new BadRequestException('Invalid GitHub URL format');
    }
    const name = `${urlParts[0]}/${urlParts[1].replace('.git', '')}`;

    const repo = await this.prisma.repository.create({
      data: {
        userId,
        githubUrl: dto.githubUrl,
        name,
        status: 'PENDING',
      },
    });

    // Start ingestion asynchronously (don't await)
    this.ingestionService.ingestRepository(repo.id, dto.githubUrl).catch(() => {});

    return repo;
  }

  async remove(id: string, userId: string) {
    const repo = await this.prisma.repository.findUnique({ where: { id } });
    if (!repo) throw new NotFoundException('Repository not found');
    if (repo.userId !== userId) throw new ForbiddenException();

    await this.prisma.repository.delete({ where: { id } });
    return { message: 'Repository deleted successfully' };
  }

  getStatusStream(repositoryId: string): Observable<MessageEvent> {
    const subject = this.ingestionService.getProgressSubject(repositoryId);
    return subject.asObservable().pipe(
      map((progress: IngestionProgress) => {
        return { data: progress } as MessageEvent;
      }),
    );
  }
}
