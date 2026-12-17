import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { OfflineReasonModal } from '../src/components/availability/OfflineReasonModal';
import { PartnerProvider, usePartner } from '../src/context/PartnerContext';
import { OFFLINE_REASON_OPTIONS, OfflineReasonOption } from '../src/types/domain';

function findByTestId(
  tree: ReactTestRenderer.ReactTestRenderer,
  testID: string,
) {
  const matches = tree.root.findAllByProps({ testID });
  if (matches.length === 0) {
    throw new Error(`No instances found with testID="${testID}"`);
  }
  return matches[0];
}

function collectText(tree: ReactTestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(require('react-native').Text)
    .map(node => node.props.children)
    .flat()
    .filter(Boolean)
    .join(' ');
}

describe('OfflineReasonModal', () => {
  test('renders all 7 required offline reasons and supports confirming each non-Other reason', async () => {
    for (const reason of OFFLINE_REASON_OPTIONS.filter(r => r !== 'Other')) {
      const onConfirm = jest.fn();
      const onCancel = jest.fn();
      let tree: ReactTestRenderer.ReactTestRenderer | undefined;

      await act(async () => {
        tree = ReactTestRenderer.create(
          <OfflineReasonModal visible onCancel={onCancel} onConfirm={onConfirm} />,
        );
      });

      const allText = collectText(tree!);
      for (const option of OFFLINE_REASON_OPTIONS) {
        expect(allText).toContain(option);
      }

      await act(async () => {
        findByTestId(tree!, `offline-reason-${reason}`).props.onPress();
      });

      await act(async () => {
        findByTestId(tree!, 'offline-reason-note-input').props.onChangeText(
          'Back in 2 hours',
        );
      });

      await act(async () => {
        findByTestId(tree!, 'offline-reason-continue-btn').props.onPress();
      });

      const confirmText = collectText(tree!);
      expect(confirmText).toContain(reason);
      expect(confirmText).toContain('Back in 2 hours');

      await act(async () => {
        findByTestId(tree!, 'offline-reason-confirm-btn').props.onPress();
      });

      expect(onConfirm).toHaveBeenCalledWith(reason, 'Back in 2 hours');
      expect(onCancel).not.toHaveBeenCalled();

      await act(async () => {
        tree?.unmount();
      });
    }
  });

  test('requires an additional explanation when Other is selected and allows cancel without confirming', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;

    await act(async () => {
      tree = ReactTestRenderer.create(
        <OfflineReasonModal visible onCancel={onCancel} onConfirm={onConfirm} />,
      );
    });

    await act(async () => {
      findByTestId(tree!, 'offline-reason-Other').props.onPress();
    });

    await act(async () => {
      findByTestId(tree!, 'offline-reason-continue-btn').props.onPress();
    });

    expect(collectText(tree!)).toContain(
      'Please provide a brief explanation when selecting Other.',
    );
    expect(onConfirm).not.toHaveBeenCalled();

    await act(async () => {
      findByTestId(tree!, 'offline-reason-note-input').props.onChangeText(
        'Attending a family appointment',
      );
    });

    await act(async () => {
      findByTestId(tree!, 'offline-reason-continue-btn').props.onPress();
    });

    expect(collectText(tree!)).toContain('Attending a family appointment');

    // Back returns to select step, then Cancel invokes onCancel without confirming
    await act(async () => {
      findByTestId(tree!, 'offline-reason-cancel-btn').props.onPress();
    });
    await act(async () => {
      findByTestId(tree!, 'offline-reason-cancel-btn').props.onPress();
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    await act(async () => {
      tree?.unmount();
    });
  });
});

describe('PartnerContext offline reason & per-nanny history', () => {
  test('tracks offline session, return online, and isolates history per preview nanny', async () => {
    let ctx!: ReturnType<typeof usePartner>;
    const Harness: React.FC = () => {
      ctx = usePartner();
      return null;
    };

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <PartnerProvider>
          <Harness />
        </PartnerProvider>,
      );
    });

    // Wait for PartnerProvider async initialization, then ensure preview nanny is active
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 50));
    });
    await act(async () => {
      ctx.selectPreviewNanny('preview-lakshmi');
    });

    expect(ctx.developmentPreviewEnabled).toBe(true);
    expect(ctx.selectedPreviewNannyId).toBe('preview-lakshmi');
    expect(ctx.profile?.isOnline).toBe(true);
    expect(ctx.activeOfflineSession).toBeNull();
    expect(ctx.offlineHistory).toEqual([]);

    // Confirm going offline for Lakshmi
    await act(async () => {
      await ctx.confirmGoOffline('Taking a break' as OfflineReasonOption, 'Lunch break');
    });

    expect(ctx.profile?.isOnline).toBe(false);
    expect(ctx.activeOfflineSession).not.toBeNull();
    expect(ctx.activeOfflineSession?.nannyId).toBe('preview-lakshmi');
    expect(ctx.activeOfflineSession?.reason).toBe('Taking a break');
    expect(ctx.activeOfflineSession?.note).toBe('Lunch break');
    expect(ctx.offlineHistory).toHaveLength(1);
    expect(ctx.offlineHistory[0].onlineAtIso).toBeNull();

    // Workspace refresh / preference save must NOT revert offline status back to Online
    await act(async () => {
      await ctx.refreshWorkspace();
      await ctx.updatePreferences({
        serviceAreas: ['Indiranagar'],
      });
    });

    expect(ctx.profile?.isOnline).toBe(false);
    expect(ctx.activeOfflineSession?.reason).toBe('Taking a break');

    // Return online for Lakshmi
    await act(async () => {
      await ctx.toggleOnlineStatus(true);
    });

    expect(ctx.profile?.isOnline).toBe(true);
    expect(ctx.activeOfflineSession).toBeNull();
    expect(ctx.offlineHistory).toHaveLength(1);
    expect(ctx.offlineHistory[0].onlineAtIso).toBeTruthy();

    // Switch to Kavya: must have her own clean online state & empty offline history
    await act(async () => {
      ctx.selectPreviewNanny('preview-kavya');
    });

    expect(ctx.selectedPreviewNannyId).toBe('preview-kavya');
    expect(ctx.profile?.isOnline).toBe(true);
    expect(ctx.activeOfflineSession).toBeNull();
    expect(ctx.offlineHistory).toEqual([]);

    // Put Kavya offline
    await act(async () => {
      await ctx.confirmGoOffline('Not feeling well');
    });

    expect(ctx.profile?.isOnline).toBe(false);
    expect(ctx.activeOfflineSession?.nannyId).toBe('preview-kavya');
    expect(ctx.offlineHistory).toHaveLength(1);

    // Switch back to Lakshmi: Lakshmi's online status and history remain intact
    await act(async () => {
      ctx.selectPreviewNanny('preview-lakshmi');
    });

    expect(ctx.profile?.isOnline).toBe(true);
    expect(ctx.activeOfflineSession).toBeNull();
    expect(ctx.offlineHistory).toHaveLength(1);
    expect(ctx.offlineHistory[0].reason).toBe('Taking a break');

    await act(async () => {
      tree?.unmount();
    });
  });
});
