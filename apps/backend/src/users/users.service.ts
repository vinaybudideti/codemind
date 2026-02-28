import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, name: true, createdAt: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async getUserStats(userId: string) {
    const [repoCount, conversationCount] = await Promise.all([
      this.prisma.repository.count({ where: { userId } }),
      this.prisma.conversation.count({ where: { userId } }),
    ]);

    return { repoCount, conversationCount };
  }
}
