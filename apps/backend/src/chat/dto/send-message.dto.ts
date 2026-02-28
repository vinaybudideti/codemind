import { IsString, MinLength, IsOptional } from 'class-validator';

export class SendMessageDto {
  @IsString()
  @MinLength(1, { message: 'Message cannot be empty' })
  content: string;
}

export class CreateConversationDto {
  @IsString()
  repositoryId: string;

  @IsString()
  @IsOptional()
  title?: string;
}
