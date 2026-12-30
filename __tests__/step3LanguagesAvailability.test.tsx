import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  Step3LanguagesAvailabilityView,
  buildAutoAvailabilitySummary,
} from '../src/components/onboarding/Step3LanguagesAvailabilityView';
import { TimeRangePickerModal } from '../src/components/ui/TimeSlotPickerModal';

function collectText(tree: ReactTestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(require('react-native').Text)
    .map(node => node.props.children)
    .flat()
    .filter(Boolean)
    .join(' ');
}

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

describe('Step 3 Languages & Availability UI/UX + 24/7 timings', () => {
  test('renders clean Available Weekdays when collapsed and opens inline menu on Add More Days', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Step3LanguagesAvailabilityView
          languages={['Kannada', 'English']}
          availabilityDays={['monday', 'tuesday', 'wednesday', 'thursday', 'friday']}
          availabilityTimings={['09:00-17:00']}
          availabilitySummary=""
          onToggleLanguage={jest.fn()}
          onToggleDay={jest.fn()}
          onOpenTimePicker={jest.fn()}
          onSelectTiming={jest.fn()}
          onClearDays={jest.fn()}
        />,
      );
    });

    const collapsedText = collectText(tree!);
    expect(collapsedText).toContain('Available Weekdays');
    expect(collapsedText).toContain('Add More Days');
    expect(collapsedText).not.toContain('Clear All');

    await act(async () => {
      findByTestId(tree!, 'reg-weekdays-multiselect').props.onPress();
    });

    const expandedText = collectText(tree!);
    expect(expandedText).toContain('Clear All');
    expect(expandedText).toContain('Done Selecting Days');

    await act(async () => {
      tree?.unmount();
    });
  });

  test('supports 24/7 full-time timing selection and updates summary', async () => {
    const onSelectTiming = jest.fn();
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Step3LanguagesAvailabilityView
          languages={['Hindi']}
          availabilityDays={[
            'monday',
            'tuesday',
            'wednesday',
            'thursday',
            'friday',
            'saturday',
            'sunday',
          ]}
          availabilityTimings={['09:00-17:00']}
          availabilitySummary=""
          onToggleLanguage={jest.fn()}
          onToggleDay={jest.fn()}
          onOpenTimePicker={jest.fn()}
          onSelectTiming={onSelectTiming}
        />,
      );
    });

    await act(async () => {
      findByTestId(tree!, 'reg-timings-24x7-btn').props.onPress();
    });

    expect(onSelectTiming).toHaveBeenCalledWith('24/7');
    expect(
      buildAutoAvailabilitySummary(
        ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
        ['24/7'],
      ),
    ).toBe('All week, 24/7 full-time (live-in)');

    await act(async () => {
      tree?.unmount();
    });
  });

  test('TimeRangePickerModal supports selecting and confirming 24/7 preset', async () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <TimeRangePickerModal
          visible
          onClose={onClose}
          onConfirm={onConfirm}
        />,
      );
    });

    await act(async () => {
      findByTestId(tree!, 'time-preset-24x7').props.onPress();
    });

    expect(collectText(tree!)).toContain('Confirm (24/7 Full-time)');

    const confirmBtns = tree!.root.findAll(
      node => node.props.label === 'Confirm (24/7 Full-time)',
    );
    expect(confirmBtns.length).toBeGreaterThanOrEqual(1);
    await act(async () => {
      confirmBtns[0].props.onPress();
    });

    expect(onConfirm).toHaveBeenCalledWith('24/7', '00:00', '23:59');
    expect(onClose).toHaveBeenCalled();

    await act(async () => {
      tree?.unmount();
    });
  });
});
