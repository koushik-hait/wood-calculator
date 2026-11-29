import { fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import type { LotItemInput, WoodSpecies } from '../../../db';
import i18n from '../../../i18n';
import { LIGHT_COLORS } from '../../../theme';
import { MeasurementForm } from '../MeasurementForm';

const MOCK_SPECIES: WoodSpecies[] = [
  { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1200, isFavorite: true },
  { id: 2, nameEn: 'Mahogany', nameBn: 'মেহগনি', defaultRatePerCft: 0, isFavorite: false },
];

describe('features/calculator/MeasurementForm', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('computes Round Log 40 in x 10 ft live as 6.94 CFT and 0.197 CBM and submits LotItemInput', async () => {
    const onSubmit = jest.fn<void, [LotItemInput]>();

    await render(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onSubmit={onSubmit}
        />
      </I18nextProvider>,
    );

    expect(screen.getByLabelText('Pieces').props.testID).toBe('field-quantity');

    const submitBtn = screen.getByTestId('measurement-submit-btn');
    expect(submitBtn.props.accessibilityState?.disabled).toBe(true);

    await fireEvent.changeText(screen.getByTestId('field-length-major'), '10');
    await fireEvent.changeText(screen.getByTestId('field-girth-minor'), '40');

    expect(screen.getByTestId('live-cft-value')).toHaveTextContent('6.94');
    expect(screen.getByTestId('live-cbm-value')).toHaveTextContent('0.197');
    expect(screen.getByTestId('measurement-submit-btn').props.accessibilityState?.disabled).toBe(
      false,
    );

    await fireEvent.press(screen.getByTestId('measurement-submit-btn'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      calcType: 'round_log',
      unitSystem: 'imperial',
      lengthFt: 10,
      girthIn: 40,
      quantity: 1,
      inputSource: 'manual',
    });
  });

  it('disables submit and displays inline validation error for zero or invalid dimensions', async () => {
    await render(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onSubmit={jest.fn()}
        />
      </I18nextProvider>,
    );

    await fireEvent.changeText(screen.getByTestId('field-length-major'), '0');
    await fireEvent.changeText(screen.getByTestId('field-girth-minor'), '40');

    expect(screen.getByTestId('measurement-submit-btn').props.accessibilityState?.disabled).toBe(
      true,
    );
    expect(screen.getByText('Must be greater than 0')).toBeTruthy();
  });

  it('shows cross-field length range error when only lengthMinor is edited and disables submit', async () => {
    await render(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onSubmit={jest.fn()}
        />
      </I18nextProvider>,
    );

    await fireEvent.changeText(screen.getByTestId('field-length-minor'), '4');
    await fireEvent.changeText(screen.getByTestId('field-girth-minor'), '40');

    expect(screen.getByTestId('measurement-submit-btn').props.accessibilityState?.disabled).toBe(
      true,
    );
    expect(screen.getByText('Length must be between 0.5 and 100 ft')).toBeTruthy();
  });

  it('switches to Sawn Timber (10 ft x 6 in x 2 in x 4 pcs -> 3.33 CFT) and Standing Tree taper presets', async () => {
    await render(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onSubmit={jest.fn()}
        />
      </I18nextProvider>,
    );

    await fireEvent.press(screen.getByTestId('mode-sawn_timber'));
    await fireEvent.changeText(screen.getByTestId('field-length-major'), '10');
    await fireEvent.changeText(screen.getByTestId('field-width'), '6');
    await fireEvent.changeText(screen.getByTestId('field-thickness'), '2');
    await fireEvent.changeText(screen.getByTestId('field-quantity'), '4');

    expect(screen.getByTestId('live-cft-value')).toHaveTextContent('3.33');

    await fireEvent.press(screen.getByTestId('mode-standing_tree'));
    expect(screen.getByLabelText('Trees').props.testID).toBe('field-quantity');
    await fireEvent.changeText(screen.getByTestId('field-length-major'), '10');
    await fireEvent.changeText(screen.getByTestId('field-girth-minor'), '40');
    await fireEvent.changeText(screen.getByTestId('field-quantity'), '1');
    await fireEvent.press(screen.getByTestId('taper-preset-0.85'));

    // 6.9444 * 0.85 = 5.9027 -> 5.90 CFT
    expect(screen.getByTestId('live-cft-value')).toHaveTextContent('5.90');
  });

  it('renders Bengali labels immediately when language switches to bn', async () => {
    await i18n.changeLanguage('bn');
    await render(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="BDT"
          language="bn"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onSubmit={jest.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('গোল কাঠ')).toBeTruthy();
    expect(screen.getByText('সেগুন')).toBeTruthy();
    expect(screen.getByText('লটে যোগ করুন')).toBeTruthy();
  });

  it('renders the Manage species link only when onManageSpecies is provided and invokes it', async () => {
    const onManageSpecies = jest.fn();

    const { rerender } = await render(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onSubmit={jest.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.queryByTestId('species-manage-link')).toBeNull();

    await rerender(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onManageSpecies={onManageSpecies}
          onSubmit={jest.fn()}
        />
      </I18nextProvider>,
    );

    await fireEvent.press(screen.getByTestId('species-manage-link'));
    expect(onManageSpecies).toHaveBeenCalledTimes(1);
  });

  it('clears stale selected woodSpeciesId to null when speciesList removes it', async () => {
    const onSubmit = jest.fn<void, [LotItemInput]>();

    const { rerender } = await render(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onSubmit={onSubmit}
        />
      </I18nextProvider>,
    );

    await fireEvent.changeText(screen.getByTestId('field-length-major'), '10');
    await fireEvent.changeText(screen.getByTestId('field-girth-minor'), '40');
    await fireEvent.press(screen.getByText('Segun'));

    // Remove Segun (id: 1) from speciesList (simulating deletion)
    await rerender(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES.slice(1)}
          colors={LIGHT_COLORS}
          onSubmit={onSubmit}
        />
      </I18nextProvider>,
    );

    await fireEvent.press(screen.getByTestId('measurement-submit-btn'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0].woodSpeciesId).toBeNull();
  });
});
