import type { LoginInput } from '@workspace/contracts';

export { LoginInputSchema } from '@workspace/contracts';
export type { LoginInput } from '@workspace/contracts';

export class AuthService {
  async login(data: LoginInput) {
    return {
      ok: true,
      message: 'Login request accepted',
      user: {
        email: data.email,
        role: 'athlete',
      },
    };
  }
}
