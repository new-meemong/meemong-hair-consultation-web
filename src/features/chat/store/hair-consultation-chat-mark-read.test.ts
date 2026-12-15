import { afterEach, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  exists: true,
  unreadCount: 3 as unknown,
  updates: [] as Array<Record<string, unknown>>,
  deltas: [] as Array<[number, number]>,
}));

vi.mock('@/shared/lib/firebase', () => ({ db: {} }));
vi.mock('../api/use-update-user-unread-count', () => ({
  updateChattingUnreadCount: async (userId: number, delta: number) => {
    state.deltas.push([userId, delta]);
  },
}));
vi.mock('firebase/firestore', async (original) => ({
  ...(await original<typeof import('firebase/firestore')>()),
  doc: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  serverTimestamp: () => 'SERVER_TIMESTAMP',
  runTransaction: async (_db: unknown, action: (tx: unknown) => Promise<unknown>) =>
    action({
      get: async () => ({
        exists: () => state.exists,
        data: () => ({ unreadCount: state.unreadCount }),
      }),
      update: (_ref: unknown, data: Record<string, unknown>) => {
        state.updates.push(data);
      },
    }),
}));

import { useHairConsultationChatChannelStore } from './hair-consultation-chat-channel-store';

afterEach(() => {
  state.exists = true;
  state.unreadCount = 3;
  state.updates = [];
  state.deltas = [];
});

it('같은 transaction에서 안읽음을 0으로 만들고 서버 시각 읽음과 Node 차감을 기록한다', async () => {
  await useHairConsultationChatChannelStore.getState().markChannelMessagesRead('room', '7');

  expect(state.updates).toEqual([
    { unreadCount: 0, lastReadAt: 'SERVER_TIMESTAMP', updatedAt: 'SERVER_TIMESTAMP' },
  ]);
  expect(state.deltas).toEqual([[7, -3]]);
});

it('안읽음이 없으면 읽음 시각만 갱신하고 Node 차감은 하지 않는다', async () => {
  state.unreadCount = 0;

  await useHairConsultationChatChannelStore.getState().markChannelMessagesRead('room', '7');

  expect(state.updates).toHaveLength(1);
  expect(state.deltas).toEqual([]);
});

it('메타 문서가 없으면 쓰지 않는다', async () => {
  state.exists = false;

  await useHairConsultationChatChannelStore.getState().markChannelMessagesRead('room', '7');

  expect(state.updates).toEqual([]);
  expect(state.deltas).toEqual([]);
});
