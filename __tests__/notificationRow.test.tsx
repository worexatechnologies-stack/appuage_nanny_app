import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { NotificationRow } from '../src/components/ui/FormPrimitives';
import { PartnerNotification } from '../src/types/domain';

describe('NotificationRow defensive category handling', () => {
  test('renders safely when category is unknown, lowercase, or undefined', async () => {
    const items: PartnerNotification[] = [
      {
        id: 'n1',
        category: undefined as unknown as PartnerNotification['category'],
        title: 'Application Approved',
        body: 'Your nanny profile has been verified.',
        createdAt: new Date().toISOString(),
        isRead: false,
        targetScreen: 'HOME',
      },
      {
        id: 'n2',
        category: 'nanny_approval' as unknown as PartnerNotification['category'],
        title: 'Status Update',
        body: 'Welcome to Appuge.',
        createdAt: new Date().toISOString(),
        isRead: true,
        targetScreen: 'HOME',
      },
    ];

    for (const item of items) {
      let tree: ReactTestRenderer.ReactTestRenderer | undefined;
      await act(async () => {
        tree = ReactTestRenderer.create(
          <NotificationRow item={item} onPress={jest.fn()} />,
        );
      });
      expect(tree!.toJSON()).toBeTruthy();
      await act(async () => {
        tree?.unmount();
      });
    }
  });
});
