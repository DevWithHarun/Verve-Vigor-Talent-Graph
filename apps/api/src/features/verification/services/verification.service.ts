import type { CreateVerificationRequestInput } from '@workspace/contracts';

export { CreateVerificationRequestSchema } from '@workspace/contracts';
export type { CreateVerificationRequestInput } from '@workspace/contracts';

const verificationRequests: CreateVerificationRequestInput[] = [
  {
    id: 'ver_001',
    athleteId: 'ath_001',
    type: 'adult',
    status: 'pending',
    requestedAt: new Date().toISOString(),
  },
];

export class VerificationService {
  list() {
    return { items: verificationRequests, total: verificationRequests.length };
  }

  create(data: CreateVerificationRequestInput) {
    verificationRequests.push(data);
    return data;
  }
}
