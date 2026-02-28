import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  Sse,
  MessageEvent,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { RepositoriesService } from './repositories.service';
import { CreateRepositoryDto } from './dto/create-repository.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('api/repositories')
@UseGuards(JwtAuthGuard)
export class RepositoriesController {
  constructor(private repositoriesService: RepositoriesService) {}

  @Get()
  findAll(@Request() req) {
    return this.repositoriesService.findAll(req.user.userId);
  }

  @Post()
  create(@Request() req, @Body() dto: CreateRepositoryDto) {
    return this.repositoriesService.create(req.user.userId, dto);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    return this.repositoriesService.findOne(id, req.user.userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req) {
    return this.repositoriesService.remove(id, req.user.userId);
  }

  @Sse(':id/status')
  getStatus(@Param('id') id: string): Observable<MessageEvent> {
    return this.repositoriesService.getStatusStream(id);
  }
}
