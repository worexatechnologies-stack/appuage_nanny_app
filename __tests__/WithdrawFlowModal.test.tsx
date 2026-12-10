import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { WithdrawFlowModal } from '../src/components/payments/WithdrawFlowModal';
import { usePartner } from '../src/context/PartnerContext';

jest.mock('../src/context/PartnerContext', () => ({
  usePartner: jest.fn(),
}));

function collectText(tree: ReactTestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(require('react-native').Text)
    .map(node => node.props.children)
    .flat()
    .join(' ');
}

test('demo withdrawals require a valid OTP before creating a request', async () => {
  const requestWithdrawal = jest.fn().mockResolvedValue({
    activeWithdrawal: {
      id: 'wd-demo-test',
      status: 'PROCESSING',
      finalAmountPaise: 1000,
      destinationLabel: 'UPI ID',
      destinationMasked: 'la***@okaxis',
    },
  });

  jest.mocked(usePartner).mockReturnValue({
    session: { mode: 'DEMO', partnerId: 'demo-partner' },
    payments: {
      wallet: { availableBalancePaise: 100000 },
      payoutMethods: [
        {
          id: 'demo-upi',
          kind: 'UPI',
          label: 'UPI ID',
          maskedDetail: 'la***@okaxis',
          isDefault: true,
          isVerified: true,
        },
      ],
      activeWithdrawal: null,
    },
    addBankPayoutMethod: jest.fn(),
    addUpiPayoutMethod: jest.fn(),
    requestWithdrawal,
    confirmWithdrawalOutcome: jest.fn(),
  } as unknown as ReturnType<typeof usePartner>);

  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  try {
    await act(async () => {
      tree = ReactTestRenderer.create(
        <WithdrawFlowModal visible onClose={jest.fn()} />,
      );
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'select-payout-demo-upi' }).props.onPress();
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'withdraw-amount-input' })
        .props.onChangeText('10');
    });
    await act(async () => {
      tree!.root.findByProps({ testID: 'withdraw-continue-btn' }).props.onPress();
    });
    await act(async () => {
      tree!.root.findByProps({ testID: 'confirm-withdraw-btn' }).props.onPress();
    });

    expect(collectText(tree!)).toContain('123456');
    const otpInput = tree!.root.findByProps({
      testID: 'demo-withdrawal-otp-input',
    });
    await act(async () => {
      otpInput.props.onChangeText('000000');
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'demo-withdrawal-otp-confirm-btn' })
        .props.onPress();
    });
    expect(requestWithdrawal).not.toHaveBeenCalled();
    expect(collectText(tree!)).toContain(
      'Incorrect demo code. Enter 123456 to continue.',
    );

    await act(async () => {
      otpInput.props.onChangeText('123456');
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'demo-withdrawal-otp-confirm-btn' })
        .props.onPress();
    });
    expect(requestWithdrawal).toHaveBeenCalledTimes(1);
    expect(collectText(tree!)).toContain('Money Transfer Status');
  } finally {
    if (tree) {
      await act(async () => {
        tree!.unmount();
      });
    }
  }
});
