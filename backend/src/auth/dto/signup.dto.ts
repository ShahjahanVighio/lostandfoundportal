import { IsEmail, IsNotEmpty, Matches, MinLength } from 'class-validator';

export class SignupDto {
  @IsNotEmpty()
  name: string;

  @IsEmail()
  @Matches(/^[a-zA-Z0-9._%+-]+@shu\.edu\.pk$/i, {
    message: 'Only @shu.edu.pk email addresses are allowed',
  })
  email: string;

  @MinLength(6)
  password: string;
}
