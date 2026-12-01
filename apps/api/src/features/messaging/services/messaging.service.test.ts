import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  MessagingDocument,
  MessagingQueryFilter,
  MessagingQueryOptions,
  MessagingRepository,
  MessagingWrite,
} from '../repositories/messaging.repository.js';
import { MessagingService } from './messaging.service.js';

class TestMessagingRepository implements MessagingRepository {
  async verifyToken() {
    return 'user-1';
  }

  async get(path: string): Promise<MessagingDocument | null> {
    if (path === 'users/user-1') {
      return { id: 'user-1', data: { role: 'athlete' } };
    }
    return null;
  }

  async query(
    collectionPath: string,
    filters: MessagingQueryFilter[] = [],
    _options?: MessagingQueryOptions,
  ): Promise<MessagingDocument[]> {
    if (collectionPath === 'club_members' && filters.some((filter) => filter.field === 'userId')) {
      return [{ id: 'membership-1', data: { userId: 'user-1', clubId: 'club-1', status: 'active' } }];
    }
    if (collectionPath === 'conversations' && filters[0]?.field === 'memberIds') {
      return [
        {
          id: 'conversation-1',
          data: {
            type: 'direct',
            memberIds: ['user-1', 'user-2'],
            clubId: 'club-1',
            lastMessagePreview: 'Training starts at six',
            lastSenderId: 'user-2',
            updatedAt: '2025-01-02T10:00:00.000Z',
          },
        },
        {
          id: 'conversation-2',
          data: { type: 'direct', memberIds: ['user-1', 'user-3'], clubId: 'other-club' },
        },
      ];
    }
    if (collectionPath === 'userInbox/user-1/items') {
      return [{
        id: 'conversation-1',
        data: { title: 'Coach', preview: 'New message', unread: true },
      }];
    }
    return [];
  }

  async add() {
    return 'new-document';
  }

  async create() {}
  async set() {}
  async update() {}
  async batch(_writes: MessagingWrite[]) {}
  async updateDailyRequestCount() {
    return true;
  }
}

test('listConversations uses inbox state and excludes conversations outside the user club', async () => {
  const service = new MessagingService(new TestMessagingRepository());

  const result = await service.listConversations('Bearer valid-token');

  assert.deepEqual(result, {
    status: 200,
    body: {
      items: [{
        id: 'conversation-1',
        title: 'Coach',
        type: 'direct',
        preview: 'New message',
        lastMessageAt: '2025-01-02T10:00:00.000Z',
        unread: true,
        status: 'active',
      }],
      currentUser: { role: 'athlete', clubIds: ['club-1'] },
    },
  });
});
