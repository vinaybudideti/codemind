import { IsString, IsUrl, Matches } from 'class-validator';

export class CreateRepositoryDto {
  @IsString()
  @IsUrl({}, { message: 'Must be a valid URL' })
  @Matches(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+/, {
    message: 'Must be a valid GitHub repository URL',
  })
  githubUrl: string;
}
