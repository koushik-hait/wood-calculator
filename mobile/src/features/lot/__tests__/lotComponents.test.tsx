import { fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import type { LotItemInput, WoodSpecies } from '../../../db';
import i18n from '../../../i18n';
import { LIGHT_COLORS } from '../../../theme';
import { EditItemModal } from '../EditItemModal';
import { LotItemRow } from '../LotItemRow';
import { LotSummaryCard } from '../LotSummaryCard';

jest.setTimeout(15000);

const MOCK_SPECIES: WoodSpecies[] = [
  { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1200, isFavorite: true },
];

const ROUND_LOG_ITEM: LotItemInput = {
  calcType: 'round_log',
  woodSpeciesId: 1,
  unitSystem: 'imperial',
  lengthFt: 10,
  girthIn: 40,
  widthIn: null,
  thicknessIn: null,
  taperFactor: 1.0,
  quantity: 2,
  ratePerCft: 1200,
  inputSource: 'manual',
  rawTranscript: null,
};

const SAWN_TIMBER_ITEM: LotItemInput = {
  calcType: 'sawn_timber',
  woodSpeciesId: null,
  unitSystem: 'imperial',
  lengthFt: 12,
  girthIn: null,
  widthIn: 6,
  thicknessIn: 2,
  taperFactor: 1.0,
  quantity: 4,
  ratePerCft: 800,
  inputSource: 'manual',
  rawTranscript: null,
};

describe('features/lot UI components', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('LotSummaryCard formats CFT, CBM, pieces, and currency totals', async () => {
    await render(
      <I18nextProvider i18n={i18n}>
        <LotSummaryCard
          totals={{ totalCft: 13.8888, totalCbm: 0.3933, totalPieces: 6, totalAmount: 16666.56 }}
          currencyCode="INR"
          colors={LIGHT_COLORS}
        />
      </I18nextProvider>,
    );

    expect(screen.getByTestId('lot-summary-cft')).toHaveTextContent('13.89');
    expect(screen.getByTestId('lot-summary-cbm')).toHaveTextContent('0.393');
    expect(screen.getByTestId('lot-summary-pieces')).toHaveTextContent('6');
    expect(screen.getByTestId('lot-summary-amount')).toHaveTextContent('₹16666.56');
  });

  it('LotItemRow renders mode/species badges, dimensions, rate, amount, and triggers edit/delete', async () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();

    await render(
      <I18nextProvider i18n={i18n}>
        <LotItemRow
          index={0}
          item={ROUND_LOG_ITEM}
          volumeCft={13.8888}
          amount={16666.56}
          speciesName="Segun"
          currencyCode="BDT"
          colors={LIGHT_COLORS}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('#1')).toBeTruthy();
    expect(screen.getByText('Round Log')).toBeTruthy();
    expect(screen.getByText('Segun')).toBeTruthy();
    expect(screen.getByText(/10 ft × 40 in · 2 pcs/)).toBeTruthy();
    expect(screen.getByText('13.89 CFT')).toBeTruthy();
    expect(screen.getByText('@৳1200.00/ CFT')).toBeTruthy();
    expect(screen.getByText('৳16666.56')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Edit'));
    await fireEvent.press(screen.getByLabelText('Delete'));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('EditItemModal resets MeasurementForm state when closed and reopened with a different item', async () => {
    const onClose = jest.fn();
    const onSubmit = jest.fn();

    const { rerender } = await render(
      <I18nextProvider i18n={i18n}>
        <EditItemModal
          visible
          title="Edit Item"
          initialItem={ROUND_LOG_ITEM}
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      </I18nextProvider>,
    );

    expect(screen.getByTestId('field-length-major').props.value).toBe('10');
    expect(screen.getByTestId('field-girth-minor').props.value).toBe('40');

    // Close modal (unmounts MeasurementForm)
    await rerender(
      <I18nextProvider i18n={i18n}>
        <EditItemModal
          visible={false}
          title="Edit Item"
          initialItem={ROUND_LOG_ITEM}
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      </I18nextProvider>,
    );

    expect(screen.queryByTestId('field-length-major')).toBeNull();

    // Reopen with a different item (mounts fresh MeasurementForm state)
    await rerender(
      <I18nextProvider i18n={i18n}>
        <EditItemModal
          visible
          title="Edit Item"
          initialItem={SAWN_TIMBER_ITEM}
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      </I18nextProvider>,
    );

    expect(screen.getByTestId('field-length-major').props.value).toBe('12');
    expect(screen.getByTestId('field-width').props.value).toBe('6');
    expect(screen.getByTestId('field-thickness').props.value).toBe('2');

    await fireEvent.press(screen.getByTestId('measurement-submit-btn'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      calcType: 'sawn_timber',
      lengthFt: 12,
      widthIn: 6,
      thicknessIn: 2,
      quantity: 4,
    });

    await fireEvent.press(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
