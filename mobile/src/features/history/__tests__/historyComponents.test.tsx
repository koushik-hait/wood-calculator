import { fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import type { LotRecord, UpdateLotMetadataPatch } from '../../../db';
import i18n from '../../../i18n';
import { LIGHT_COLORS } from '../../../theme';
import { EditLotMetadataModal } from '../EditLotMetadataModal';
import { LotHistoryCard } from '../LotHistoryCard';

jest.setTimeout(15000);

const SAMPLE_LOT: LotRecord = {
  id: 7,
  title: 'Yard Purchase #7',
  customerName: 'Rahman Timber',
  notes: 'Seasoned logs',
  currencyCode: 'INR',
  totalCft: 24.5,
  totalCbm: 0.694,
  totalAmount: 29400,
  createdAt: '2026-11-28T10:15:00.000Z',
  updatedAt: '2026-11-28T10:15:00.000Z',
};

describe('features/history UI components', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('LotHistoryCard displays title, date, customer, CFT, CBM, and amount, and fires onPress', async () => {
    const onPress = jest.fn();

    await render(
      <I18nextProvider i18n={i18n}>
        <LotHistoryCard lot={SAMPLE_LOT} colors={LIGHT_COLORS} onPress={onPress} />
      </I18nextProvider>,
    );

    expect(screen.getByText('Yard Purchase #7')).toBeTruthy();
    expect(screen.getByText('2026-11-28')).toBeTruthy();
    expect(screen.getByText('Rahman Timber')).toBeTruthy();
    expect(screen.getByText('24.50 CFT')).toBeTruthy();
    expect(screen.getByText('0.694 CBM')).toBeTruthy();
    expect(screen.getByText('₹29400.00')).toBeTruthy();

    await fireEvent.press(screen.getByText('Yard Purchase #7'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('LotHistoryCard omits customer and amount when empty or zero', async () => {
    const bareLot: LotRecord = {
      ...SAMPLE_LOT,
      customerName: '',
      totalAmount: 0,
      currencyCode: 'BDT',
    };

    await render(
      <I18nextProvider i18n={i18n}>
        <LotHistoryCard lot={bareLot} colors={LIGHT_COLORS} onPress={jest.fn()} />
      </I18nextProvider>,
    );

    expect(screen.queryByText('Rahman Timber')).toBeNull();
    expect(screen.queryByText(/৳/)).toBeNull();
  });

  it('EditLotMetadataModal validates title, updates fields/currency, saves trimmed patch, and closes', async () => {
    const onClose = jest.fn();
    const onSave = jest.fn<Promise<void>, [UpdateLotMetadataPatch]>().mockResolvedValue(undefined);

    await render(
      <I18nextProvider i18n={i18n}>
        <EditLotMetadataModal
          visible
          lot={SAMPLE_LOT}
          colors={LIGHT_COLORS}
          onClose={onClose}
          onSave={onSave}
        />
      </I18nextProvider>,
    );

    const titleInput = screen.getByTestId('edit-lot-title-input');
    const customerInput = screen.getByTestId('edit-lot-customer-input');
    const notesInput = screen.getByTestId('edit-lot-notes-input');
    const saveBtn = screen.getByTestId('edit-lot-save-btn');

    expect(titleInput.props.value).toBe('Yard Purchase #7');
    expect(saveBtn.props.accessibilityState?.disabled).toBe(false);

    // Clearing title shows validation error and disables save
    await fireEvent.changeText(titleInput, '   ');
    expect(screen.getByText('Required')).toBeTruthy();
    expect(screen.getByTestId('edit-lot-save-btn').props.accessibilityState?.disabled).toBe(true);

    // Fill updated values and switch currency to BDT
    await fireEvent.changeText(titleInput, '  Updated Yard Lot  ');
    await fireEvent.changeText(customerInput, '  Dhaka Mill  ');
    await fireEvent.changeText(notesInput, '  Cash delivery  ');
    await fireEvent.press(screen.getByTestId('edit-lot-currency-bdt'));

    await fireEvent.press(screen.getByTestId('edit-lot-save-btn'));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({
      title: 'Updated Yard Lot',
      customerName: 'Dhaka Mill',
      notes: 'Cash delivery',
      currencyCode: 'BDT',
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('EditLotMetadataModal calls onClose when Close button is pressed', async () => {
    const onClose = jest.fn();

    await render(
      <I18nextProvider i18n={i18n}>
        <EditLotMetadataModal
          visible
          lot={SAMPLE_LOT}
          colors={LIGHT_COLORS}
          onClose={onClose}
          onSave={jest.fn().mockResolvedValue(undefined)}
        />
      </I18nextProvider>,
    );

    await fireEvent.press(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('EditLotMetadataModal stays open, preserves edits, and re-enables save when onSave rejects', async () => {
    const onClose = jest.fn();
    const onSave = jest
      .fn<Promise<void>, [UpdateLotMetadataPatch]>()
      .mockRejectedValueOnce(new Error('SQLite write failed'))
      .mockResolvedValueOnce(undefined);

    await render(
      <I18nextProvider i18n={i18n}>
        <EditLotMetadataModal
          visible
          lot={SAMPLE_LOT}
          colors={LIGHT_COLORS}
          onClose={onClose}
          onSave={onSave}
        />
      </I18nextProvider>,
    );

    await fireEvent.changeText(screen.getByTestId('edit-lot-title-input'), 'Edited Before Failure');
    await fireEvent.press(screen.getByTestId('edit-lot-save-btn'));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('edit-lot-title-input').props.value).toBe('Edited Before Failure');
    expect(screen.getByTestId('edit-lot-save-btn').props.accessibilityState?.disabled).toBe(false);

    // Retrying succeeds and closes the modal
    await fireEvent.press(screen.getByTestId('edit-lot-save-btn'));
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
