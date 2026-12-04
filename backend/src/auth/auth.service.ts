import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { UserRole } from '../users/user.entity';
import * as bcrypt from 'bcrypt';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { JwtService } from '@nestjs/jwt';
import { deleteUploadedFile } from '../common/utils/upload.config';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  async signup(dto: SignupDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    if (!normalizedEmail.endsWith('@shu.edu.pk')) {
      throw new BadRequestException('Only @shu.edu.pk email addresses are allowed');
    }

    const existingUser = await this.usersService.findByEmail(normalizedEmail);

    if (existingUser) {
      throw new BadRequestException('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const user = await this.usersService.create({
      name: dto.name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: UserRole.USER,
    });

    const { password, ...result } = user;
    return result;
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmailWithPassword(dto.email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(dto.password, user.password);

    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role, // Payload mein role pehle se tha
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl || null,
        bio: user.bio || null,
        phone: user.phone || null,
      },
    };
  }

  async getProfile(userId: number) {
    return this.usersService.findById(userId);
  }

  async updateProfile(
    userId: number,
    body: { name?: string; bio?: string; phone?: string },
    file?: Express.Multer.File,
  ) {
    const user = await this.usersService.findById(userId);
    if (!user) throw new UnauthorizedException('User not found');

    if (body.name?.trim()) user.name = body.name.trim();
    if (body.bio !== undefined) user.bio = body.bio.trim();
    if (body.phone !== undefined) user.phone = body.phone.trim();
    if (file) {
      await deleteUploadedFile(user.avatarUrl);
      user.avatarUrl = file.filename;
    }

    return this.usersService.create(user);
  }
}