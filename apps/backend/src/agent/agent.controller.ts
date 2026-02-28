import { Controller, Post, Param, UseGuards, Request, Res } from '@nestjs/common';
import { Response } from 'express';
import { AgentService } from './agent.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('api/agent')
@UseGuards(JwtAuthGuard)
export class AgentController {
  constructor(private agentService: AgentService) {}

  @Post('analyze/:repoId')
  async analyze(
    @Param('repoId') repoId: string,
    @Request() req,
    @Res() res: Response,
  ) {
    await this.agentService.runBugFinder(repoId, req.user.userId, res);
  }
}
