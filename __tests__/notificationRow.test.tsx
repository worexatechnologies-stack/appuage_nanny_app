import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { NotificationRow } from '../src/components/ui/FormPrimitives';
import { NotificationItem } from '../src/components/ui/PremiumDesignComponents';
import { PartnerNotification } from '../src/types/domain';

describe('NotificationRow defensive category handling', () => {
  test('provides swipe and alternative delete controls', async () => {
    const item: PartnerNotification = {
      id: 'n-swipe',
      category: 'ENQUIRY',
      title: 'New booking request',
      body: 'A family has requested care.',
      createdAt: new Date().toISOString(),
      isRead: false,
      targetScreen: 'ENQUIRIES',
    };
    const onDelete = jest.fn();
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <NotificationItem item={item} onPress={jest.fn()} onDelete={onDelete} />,
      );
    });

    const deleteControls = tree!.root.findAll(
      node => node.props.accessibilityLabel === 'Delete New booking request',
    );
    expect(deleteControls.length).toBeGreaterThanOrEqual(1);
    await act(async () => {
      deleteControls[0].props.onPress();
    });
    expect(onDelete).toHaveBeenCalledTimes(1);

    await act(async () => {
      tree?.unmount();
    });
  });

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
