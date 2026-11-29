import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import type { CreateSpeciesInput, WoodSpecies } from '../../../db';
import i18n from '../../../i18n';
import { LIGHT_COLORS } from '../../../theme';
import { EditSpeciesModal } from '../EditSpeciesModal';
import { SpeciesListItem } from '../SpeciesListItem';

const SAMPLE_SPECIES: WoodSpecies = {
  id: 1,
  nameEn: 'Segun',
  nameBn: 'সেগুন',
  defaultRatePerCft: 1200,
  isFavorite: true,
};

describe('features/species UI components', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('SpeciesListItem renders localized names, default rate, and triggers favorite/edit/delete', async () => {
    const onToggleFavorite = jest.fn();
    const onEdit = jest.fn();
    const onDelete = jest.fn();

    await render(
      <I18nextProvider i18n={i18n}>
        <SpeciesListItem
          species={SAMPLE_SPECIES}
          language="en"
          currencyCode="INR"
          colors={LIGHT_COLORS}
          onToggleFavorite={onToggleFavorite}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('Segun')).toBeTruthy();
    expect(screen.getByText('সেগুন')).toBeTruthy();
    expect(screen.getByText('₹1200.00 / CFT')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Toggle favorite'));
    await fireEvent.press(screen.getByLabelText('Edit'));
    await fireEvent.press(screen.getByLabelText('Delete'));

    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('EditSpeciesModal validates inputs, accepts Bengali rate digits, and stays open on failure', async () => {
    const onClose = jest.fn();
    const onSave = jest
      .fn<Promise<void>, [CreateSpeciesInput]>()
      .mockRejectedValueOnce(new Error('DB write error'))
      .mockResolvedValueOnce(undefined);

    await render(
      <I18nextProvider i18n={i18n}>
        <EditSpeciesModal
          visible
          title="Add Wood Species"
          currencyCode="INR"
          colors={LIGHT_COLORS}
          onClose={onClose}
          onSave={onSave}
        />
      </I18nextProvider>,
    );

    const saveBtn = screen.getByTestId('species-save-btn');
    expect(saveBtn.props.accessibilityState?.disabled).toBe(true);

    await fireEvent.changeText(screen.getByTestId('species-name-en'), 'Jackfruit');
    await fireEvent.changeText(screen.getByTestId('species-name-bn'), 'কাঁঠাল');
    await fireEvent.changeText(screen.getByTestId('species-rate'), '৯৫০');
    await fireEvent.press(screen.getByTestId('species-favorite-toggle'));

    expect(screen.getByTestId('species-save-btn').props.accessibilityState?.disabled).toBe(false);

    // First save rejects -> modal must remain open
    await fireEvent.press(screen.getByTestId('species-save-btn'));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        nameEn: 'Jackfruit',
        nameBn: 'কাঁঠাল',
        defaultRatePerCft: 950,
        isFavorite: true,
      });
    });
    expect(onClose).not.toHaveBeenCalled();

    // Retry succeeds -> modal closes
    await fireEvent.press(screen.getByTestId('species-save-btn'));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('SpeciesListItem renders Bengali primary name and no-rate label when defaultRatePerCft is 0', async () => {
    await i18n.changeLanguage('bn');

    await render(
      <I18nextProvider i18n={i18n}>
        <SpeciesListItem
          species={{ ...SAMPLE_SPECIES, defaultRatePerCft: 0, isFavorite: false }}
          language="bn"
          currencyCode="BDT"
          colors={LIGHT_COLORS}
          onToggleFavorite={jest.fn()}
          onEdit={jest.fn()}
          onDelete={jest.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('সেগুন')).toBeTruthy();
    expect(screen.getByText('Segun')).toBeTruthy();
    expect(screen.getByText('কোনো ডিফল্ট দর নেই')).toBeTruthy();
  });

  it('EditSpeciesModal pre-fills initialSpecies in edit mode and submits updated fields', async () => {
    const onClose = jest.fn();
    const onSave = jest.fn<Promise<void>, [CreateSpeciesInput]>().mockResolvedValue(undefined);

    await render(
      <I18nextProvider i18n={i18n}>
        <EditSpeciesModal
          visible
          title="Edit Wood Species"
          initialSpecies={SAMPLE_SPECIES}
          currencyCode="INR"
          colors={LIGHT_COLORS}
          onClose={onClose}
          onSave={onSave}
        />
      </I18nextProvider>,
    );

    expect(screen.getByTestId('species-name-en').props.value).toBe('Segun');
    expect(screen.getByTestId('species-name-bn').props.value).toBe('সেগুন');
    expect(screen.getByTestId('species-rate').props.value).toBe('1200');
    expect(screen.getByLabelText('Close')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('species-rate'), '1350');
    await fireEvent.press(screen.getByTestId('species-save-btn'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        nameEn: 'Segun',
        nameBn: 'সেগুন',
        defaultRatePerCft: 1350,
        isFavorite: true,
      });
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
