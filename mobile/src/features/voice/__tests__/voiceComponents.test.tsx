import '../../../i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { LIGHT_COLORS } from '../../../theme';
import { normalizeVoiceResponse } from '../voiceContract';
import { VoiceConfirmationSheet } from '../VoiceConfirmationSheet';
import { VoiceMicButton } from '../VoiceMicButton';

const SPECIES = [
  { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1800, isFavorite: true },
];

describe('VoiceMicButton & VoiceConfirmationSheet', () => {
  it('renders mic button idle and recording timer bar when recording_online', async () => {
    const onStart = jest.fn();
    const onStop = jest.fn();
    const onCancel = jest.fn();

    const { rerender } = await render(
      <VoiceMicButton
        status="idle"
        elapsedSeconds={0}
        interimTranscript=""
        colors={LIGHT_COLORS}
        onStart={onStart}
        onStop={onStop}
        onCancel={onCancel}
      />,
    );

    await fireEvent.press(screen.getByTestId('voice-mic-btn'));
    expect(onStart).toHaveBeenCalledTimes(1);

    await rerender(
      <VoiceMicButton
        status="recording_online"
        elapsedSeconds={7}
        interimTranscript=""
        colors={LIGHT_COLORS}
        onStart={onStart}
        onStop={onStop}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByText(/0:07/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-stop-btn'));
    expect(onStop).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId('voice-cancel-btn'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('renders offline listening with interim transcript and processing spinner', async () => {
    const { rerender } = await render(
      <VoiceMicButton
        status="recording_offline"
        elapsedSeconds={3}
        interimTranscript="দশ ফুট সেগুন"
        colors={LIGHT_COLORS}
        onStart={jest.fn()}
        onStop={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.getByText('Listening on device...')).toBeTruthy();
    expect(screen.getByText('দশ ফুট সেগুন')).toBeTruthy();

    await rerender(
      <VoiceMicButton
        status="processing"
        elapsedSeconds={3}
        interimTranscript=""
        colors={LIGHT_COLORS}
        onStart={jest.fn()}
        onStop={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.getByText('Parsing spoken measurements...')).toBeTruthy();
    expect(screen.queryByTestId('voice-stop-btn')).toBeNull();
  });

  it('blocks Confirm while amber review lock is active and confirms voice LotItemInput after editing', async () => {
    const uncertainSession = normalizeVoiceResponse(
      {
        transcript_bn: 'গোল কাঠ দশ ফুট বেড় চল্লিশ ইঞ্চি',
        translation_en: 'Round wood 10 ft girth 40 in',
        items: [
          {
            calc_type: 'round_log',
            wood_species: 'Segun',
            unit_system: 'imperial',
            length_ft: 10,
            length_in: 0,
            girth_in: 40,
            width_in: null,
            thickness_in: null,
            taper_factor: 1.0,
            quantity: 2,
            confidence: 0.65,
          },
        ],
        missing_fields: ['girth_in'],
        error: null,
      },
      SPECIES,
      'imperial',
    );

    const onConfirmItems = jest.fn();
    await render(
      <VoiceConfirmationSheet
        visible
        session={uncertainSession}
        source="online"
        currencyCode="INR"
        language="en"
        speciesList={SPECIES}
        colors={LIGHT_COLORS}
        onConfirmItems={onConfirmItems}
        onRetry={jest.fn()}
        onEnterManually={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    const confirmBtn = screen.getByTestId('voice-confirm-btn');
    expect(confirmBtn.props.accessibilityState?.disabled).toBe(true);

    // Editing uncertain girth clears review lock once values are valid
    await fireEvent.changeText(screen.getByTestId('voice-item-0-girth'), '42');
    expect(screen.getByTestId('voice-confirm-btn').props.accessibilityState?.disabled).toBe(false);

    await fireEvent.press(screen.getByTestId('voice-confirm-btn'));
    expect(onConfirmItems).toHaveBeenCalledWith([
      expect.objectContaining({
        calcType: 'round_log',
        girthIn: 42,
        quantity: 2,
        inputSource: 'voice',
        rawTranscript: 'গোল কাঠ দশ ফুট বেড় চল্লিশ ইঞ্চি',
      }),
    ]);
  });

  it('allows explicit acknowledgment of uncertain valid items via Mark Values Accurate', async () => {
    const uncertainSession = normalizeVoiceResponse(
      {
        transcript_bn: 'গোল কাঠ দশ ফুট বেড় চল্লিশ ইঞ্চি',
        translation_en: 'Round wood 10 ft girth 40 in',
        items: [
          {
            calc_type: 'round_log',
            wood_species: 'Segun',
            unit_system: 'imperial',
            length_ft: 10,
            length_in: 0,
            girth_in: 40,
            width_in: null,
            thickness_in: null,
            taper_factor: 1.0,
            quantity: 1,
            confidence: 0.65,
          },
        ],
        missing_fields: ['girth_in'],
        error: null,
      },
      SPECIES,
      'imperial',
    );

    const onConfirmItems = jest.fn();
    await render(
      <VoiceConfirmationSheet
        visible
        session={uncertainSession}
        source="online"
        currencyCode="BDT"
        language="en"
        speciesList={SPECIES}
        colors={LIGHT_COLORS}
        onConfirmItems={onConfirmItems}
        onRetry={jest.fn()}
        onEnterManually={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    expect(screen.getByTestId('voice-confirm-btn').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('voice-ack-btn-0'));
    expect(screen.getByTestId('voice-confirm-btn').props.accessibilityState?.disabled).toBe(false);

    await fireEvent.press(screen.getByTestId('voice-confirm-btn'));
    expect(onConfirmItems).toHaveBeenCalledWith([
      expect.objectContaining({
        calcType: 'round_log',
        girthIn: 40,
        lengthFt: 10,
        quantity: 1,
      }),
    ]);
  });

  it('supports sawn timber fields and metric mode editing before confirmation', async () => {
    const sawnSession = normalizeVoiceResponse(
      {
        transcript_bn: 'চিরাই কাঠ ১২ ফুট ৬ ইঞ্চি বাই ২ ইঞ্চি',
        translation_en: 'Sawn timber 12 ft 6 in by 2 in',
        items: [
          {
            calc_type: 'sawn_timber',
            wood_species: 'Segun',
            unit_system: 'imperial',
            length_ft: 12,
            length_in: 0,
            girth_in: null,
            width_in: 6,
            thickness_in: 2,
            taper_factor: null,
            quantity: 3,
            confidence: 0.92,
          },
        ],
        missing_fields: [],
        error: null,
      },
      SPECIES,
      'imperial',
    );

    const onConfirmItems = jest.fn();
    await render(
      <VoiceConfirmationSheet
        visible
        session={sawnSession}
        source="online"
        currencyCode="INR"
        language="en"
        speciesList={SPECIES}
        colors={LIGHT_COLORS}
        onConfirmItems={onConfirmItems}
        onRetry={jest.fn()}
        onEnterManually={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    expect(screen.getByTestId('voice-confirm-btn').props.accessibilityState?.disabled).toBe(false);
    await fireEvent.changeText(screen.getByTestId('voice-item-0-width'), '8');
    await fireEvent.changeText(screen.getByTestId('voice-item-0-thickness'), '3');
    await fireEvent.changeText(screen.getByTestId('voice-item-0-quantity'), '4');

    // Toggle to metric mode: dimensions should convert to m/cm while preserving physical volume & rate
    await fireEvent.press(screen.getByTestId('voice-item-0-unit-metric'));
    expect(screen.getByTestId('voice-item-0-length').props.value).toBe('3.6576');
    expect(screen.getByTestId('voice-item-0-width').props.value).toBe('20.32');
    expect(screen.getByTestId('voice-item-0-thickness').props.value).toBe('7.62');
    expect(screen.getByTestId('voice-item-0-quantity').props.value).toBe('4');
    expect(screen.getByTestId('voice-item-0-rate').props.value).toBe('1800');

    await fireEvent.press(screen.getByTestId('voice-confirm-btn'));
    expect(onConfirmItems).toHaveBeenCalledTimes(1);
    const confirmed = onConfirmItems.mock.calls[0]![0][0];
    expect(confirmed).toMatchObject({
      calcType: 'sawn_timber',
      unitSystem: 'metric',
      quantity: 4,
      ratePerCft: 1800,
    });
    expect(confirmed.lengthFt).toBeCloseTo(12, 4);
    expect(confirmed.widthIn).toBeCloseTo(8, 4);
    expect(confirmed.thicknessIn).toBeCloseTo(3, 4);
  });

  it('keeps raw transcript visible and shows Try Again + Enter Manually when unintelligible', async () => {
    const badSession = normalizeVoiceResponse(
      {
        transcript_bn: 'শব্দ স্পষ্ট নয়',
        translation_en: 'unclear speech',
        items: [],
        missing_fields: [],
        error: null,
      },
      SPECIES,
      'imperial',
    );

    const onEnterManually = jest.fn();
    const onRetry = jest.fn();
    await render(
      <VoiceConfirmationSheet
        visible
        session={badSession}
        source="offline"
        currencyCode="INR"
        language="en"
        speciesList={SPECIES}
        colors={LIGHT_COLORS}
        onConfirmItems={jest.fn()}
        onRetry={onRetry}
        onEnterManually={onEnterManually}
        onClose={jest.fn()}
      />,
    );

    expect(screen.getByText('শব্দ স্পষ্ট নয়')).toBeTruthy();
    expect(screen.getByText('Offline Speech')).toBeTruthy();
    expect(screen.queryByTestId('voice-confirm-btn')).toBeNull();
    await fireEvent.press(screen.getByTestId('voice-manual-fallback-btn'));
    expect(onEnterManually).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Try Again'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
