import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  Res,
  Query,
} from '@nestjs/common';
import { Response } from 'express';
import { ChatService } from './chat.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateConversationDto, SendMessageDto } from './dto/send-message.dto';

@Controller('api/chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private chatService: ChatService) {}

  @Get('conversations')
  listConversations(
    @Request() req,
    @Query('repositoryId') repositoryId: string,
  ) {
    return this.chatService.listConversations(req.user.userId, repositoryId);
  }

  @Post('conversations')
  createConversation(@Request() req, @Body() dto: CreateConversationDto) {
    return this.chatService.createConversation(req.user.userId, dto);
  }

  @Get('conversations/:id')
  getConversation(@Param('id') id: string, @Request() req) {
    return this.chatService.getConversation(id, req.user.userId);
  }

  @Post('conversations/:id/messages')
  async sendMessage(
    @Param('id') id: string,
    @Request() req,
    @Body() dto: SendMessageDto,
    @Res() res: Response,
  ) {
    await this.chatService.streamMessage(id, req.user.userId, dto, res);
  }
}
