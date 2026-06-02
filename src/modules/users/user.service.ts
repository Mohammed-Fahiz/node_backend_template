import { ConflictError, NotFoundError } from '@core/errors/index.js';
import { hashPassword } from '@core/security/password.js';
import type { UserRow } from '@db/schema/users.js';

import { userRepository, type UserRepository } from './user.repository.js';
import type { CreateUserInput, ListUsersQuery, UpdateUserInput } from './user.schema.js';

export class UserService {
  constructor(private readonly repo: UserRepository = userRepository) {}

  async create(input: CreateUserInput): Promise<UserRow> {
    const existing = await this.repo.findByEmail(input.email);
    if (existing) throw new ConflictError('Email already in use');

    const passwordHash = await hashPassword(input.password);
    return this.repo.create({
      email: input.email,
      name: input.name,
      role: input.role,
      passwordHash,
    });
  }

  async getById(id: string): Promise<UserRow> {
    const user = await this.repo.findById(id);
    if (!user) throw new NotFoundError('User');
    return user;
  }

  async list(query: ListUsersQuery): Promise<{ items: UserRow[]; total: number }> {
    return this.repo.paginate(query);
  }

  async update(id: string, input: UpdateUserInput): Promise<UserRow> {
    await this.getById(id);

    if (input.email) {
      const other = await this.repo.findByEmail(input.email);
      if (other && other.id !== id) throw new ConflictError('Email already in use');
    }

    const patch: Partial<{
      email: string;
      name: string;
      role: 'admin' | 'user';
      passwordHash: string;
    }> = {};
    if (input.email) patch.email = input.email;
    if (input.name) patch.name = input.name;
    if (input.role) patch.role = input.role;
    if (input.password) patch.passwordHash = await hashPassword(input.password);

    const updated = await this.repo.update(id, patch);
    if (!updated) throw new NotFoundError('User');
    return updated;
  }

  async remove(id: string): Promise<void> {
    const ok = await this.repo.softDelete(id);
    if (!ok) throw new NotFoundError('User');
  }
}

export const userService = new UserService();
