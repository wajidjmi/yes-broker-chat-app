import Ionicons from '@expo/vector-icons/Ionicons';
import { ApiError } from '@yes-broker/api-client';
import {
  AREA_KIND_LABELS,
  AREA_UNIT_LABELS,
  AREA_UNITS,
  FACING_LABELS,
  FACINGS,
  formatIndianNumber,
  formatPrice,
  FURNISHING_LABELS,
  FURNISHINGS,
  hasResidentialUnit,
  isLandOnly,
  isRentalListing,
  LISTING_TYPE_LABELS,
  LISTING_TYPES,
  MAX_LISTING_PHOTOS,
  pricePerSqft,
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPES,
  type AreaKind,
  type ListingPhotoInput,
} from '@yes-broker/schemas';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { ChoiceChips, MultiChoiceChips, type Choice } from '@/components/choice-chips';
import { MapView } from '@/components/map/map-view';
import {
  FieldError,
  PrimaryButton,
  SecondaryButton,
  SwitchRow,
  TextField,
} from '@/components/form';
import { StepProgress } from '@/components/step-progress';
import { resolveMediaUrl, uploadPhoto } from '@/lib/media';
import { CITY_PRESETS, getCurrentPlace } from '@/lib/places';
import {
  draftToInput,
  emptyDraft,
  listingToDraft,
  makeCover,
  depositLabel,
  parseNumber,
  POST_STEP_LABELS,
  priceLabel,
  POST_STEPS,
  stepErrors,
  suggestedTitle,
  type DraftPhoto,
  type PostDraft,
} from '@/lib/post-draft';
import { colors, spacing } from '@/theme';

const choices = <T extends string>(values: readonly T[], labels: Record<T, string>): Choice<T>[] =>
  values.map((v) => ({ value: v, label: labels[v] }));

const BHK_CHOICES: Choice<number>[] = [0, 1, 2, 3, 4, 5].map((n) => ({
  value: n,
  label: n === 0 ? '1RK' : n === 5 ? '5+' : `${n}`,
}));
const BUILT_AREA_KINDS: AreaKind[] = ['super_built_up', 'built_up', 'carpet'];

type SetDraft = (patch: Partial<PostDraft>) => void;
interface StepProps {
  draft: PostDraft;
  set: SetDraft;
  errors: Record<string, string>;
}

function Section({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{label}</Text>
      {children}
      <FieldError message={error} />
    </View>
  );
}

// ---------- Step 1: Type ----------
function TypeStep({ draft, set, errors }: StepProps) {
  return (
    <>
      <Text style={styles.hint}>
        You can choose more than one — e.g. Sale and Rent, or Shop and Office.
      </Text>
      <Section label="Listing type" error={errors.listingTypes}>
        <MultiChoiceChips
          label="Listing type"
          options={choices(LISTING_TYPES, LISTING_TYPE_LABELS)}
          values={draft.listingTypes}
          onChange={(listingTypes) => set({ listingTypes })}
        />
      </Section>
      <Section label="Property type" error={errors.propertyTypes}>
        <MultiChoiceChips
          label="Property type"
          options={choices(PROPERTY_TYPES, PROPERTY_TYPE_LABELS)}
          values={draft.propertyTypes}
          onChange={(propertyTypes) =>
            set({
              propertyTypes,
              areaKind: isLandOnly(propertyTypes)
                ? 'plot'
                : draft.areaKind === 'plot'
                  ? 'super_built_up'
                  : draft.areaKind,
            })
          }
        />
      </Section>
    </>
  );
}

// ---------- Step 2: Details ----------
function DetailsStep({ draft, set, errors }: StepProps) {
  const land = isLandOnly(draft.propertyTypes);
  const residential = hasResidentialUnit(draft.propertyTypes);
  return (
    <>
      {residential && (
        <Section label="BHK" error={errors.bhk}>
          <ChoiceChips
            label="BHK"
            options={BHK_CHOICES}
            value={draft.bhk}
            onChange={(bhk) => set({ bhk })}
            columns={6}
          />
        </Section>
      )}
      <Section label="Size">
        <TextField
          label={land ? 'Plot area' : 'Area'}
          value={draft.areaValue}
          onChangeText={(areaValue) => set({ areaValue })}
          keyboardType="decimal-pad"
          placeholder={land ? '200' : '1650'}
          error={errors['area.value']}
        />
        <ChoiceChips
          label="Unit"
          options={choices(AREA_UNITS, AREA_UNIT_LABELS)}
          value={draft.areaUnit}
          onChange={(areaUnit) => set({ areaUnit })}
        />
        {!land && (
          <ChoiceChips
            label="Area type"
            options={choices(BUILT_AREA_KINDS, AREA_KIND_LABELS)}
            value={draft.areaKind}
            onChange={(areaKind) => set({ areaKind })}
          />
        )}
      </Section>
      {land ? (
        <>
          <View style={styles.row2}>
            <View style={{ flex: 1 }}>
              <TextField
                label="Length (ft)"
                value={draft.plotLengthFt}
                onChangeText={(plotLengthFt) => set({ plotLengthFt })}
                keyboardType="decimal-pad"
                placeholder="60"
              />
            </View>
            <View style={{ flex: 1 }}>
              <TextField
                label="Width (ft)"
                value={draft.plotWidthFt}
                onChangeText={(plotWidthFt) => set({ plotWidthFt })}
                keyboardType="decimal-pad"
                placeholder="30"
              />
            </View>
          </View>
          <SwitchRow
            label="Corner plot"
            value={draft.isCornerPlot}
            onChange={(isCornerPlot) => set({ isCornerPlot })}
          />
        </>
      ) : (
        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Floor no. (0 = ground)"
              value={draft.floor}
              onChangeText={(floor) => set({ floor })}
              keyboardType="number-pad"
              placeholder="4"
              error={errors.floor}
            />
          </View>
          <View style={{ flex: 1 }}>
            <TextField
              label="Total floors"
              value={draft.totalFloors}
              onChangeText={(totalFloors) => set({ totalFloors })}
              keyboardType="number-pad"
              placeholder="12"
              error={errors.totalFloors}
            />
          </View>
        </View>
      )}
      <Section label="Facing">
        <ChoiceChips
          label="Facing"
          options={choices(FACINGS, FACING_LABELS)}
          value={draft.facing}
          onChange={(facing) => set({ facing })}
        />
      </Section>
      <TextField
        label="Road width (ft)"
        value={draft.roadWidthFt}
        onChangeText={(roadWidthFt) => set({ roadWidthFt })}
        keyboardType="decimal-pad"
        placeholder="40"
        error={errors.roadWidthFt}
      />
      {residential && (
        <Section label="Furnishing">
          <ChoiceChips
            label="Furnishing"
            options={choices(FURNISHINGS, FURNISHING_LABELS)}
            value={draft.furnishing}
            onChange={(furnishing) => set({ furnishing })}
          />
        </Section>
      )}
    </>
  );
}

// ---------- Step 3: Price ----------
/** Ek listing type ki price (+ rent pe deposit) — Sale + Rent chuna ho to dono ke alag */
function OfferPrice({
  type,
  draft,
  set,
  errors,
}: StepProps & { type: (typeof LISTING_TYPES)[number] }) {
  const multiple = draft.listingTypes.length > 1;
  const text = draft.prices[type] ?? '';
  const price = parseNumber(text);
  const area = parseNumber(draft.areaValue);
  const valid = price !== undefined && !Number.isNaN(price) && price > 0;
  const rental = isRentalListing(type);
  return (
    <View style={styles.offer}>
      <TextField
        label={priceLabel(type, multiple)}
        prefix="₹"
        value={text}
        onChangeText={(p) => set({ prices: { ...draft.prices, [type]: p } })}
        keyboardType="number-pad"
        placeholder={rental ? '38000' : '18500000'}
        error={errors[`price.${type}`]}
      />
      {valid && (
        <Text style={styles.hint}>
          {`= ${formatPrice(price, type)}`}
          {!rental && area && area > 0
            ? ` · ₹${formatIndianNumber(pricePerSqft(price, { value: area, unit: draft.areaUnit }))} / sqft`
            : ''}
        </Text>
      )}
      {rental && (
        <TextField
          label={depositLabel(type, multiple)}
          value={draft.deposits[type] ?? ''}
          onChangeText={(d) => set({ deposits: { ...draft.deposits, [type]: d } })}
          keyboardType="number-pad"
          placeholder="90000"
          error={errors[`deposit.${type}`]}
        />
      )}
    </View>
  );
}

function PriceStep(props: StepProps) {
  const { draft, set, errors } = props;
  const land = isLandOnly(draft.propertyTypes);
  return (
    <>
      {draft.listingTypes.map((t) => (
        <OfferPrice key={t} type={t} {...props} />
      ))}
      <SwitchRow
        label="Negotiable"
        value={draft.isNegotiable}
        onChange={(isNegotiable) => set({ isNegotiable })}
      />
      {!land && (
        <TextField
          label="Maintenance / month (₹, optional)"
          value={draft.maintenanceMonthly}
          onChangeText={(maintenanceMonthly) => set({ maintenanceMonthly })}
          keyboardType="number-pad"
          placeholder="4500"
          error={errors.maintenanceMonthly}
        />
      )}
    </>
  );
}

// ---------- Step 4: Location ----------
function LocationStep({ draft, set, errors }: StepProps) {
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // Bahar se location badle (GPS / city) to map naye center pe dobara banta hai; pin khiskane pe nahi
  const [mapKey, setMapKey] = useState(0);
  const cityChoices: Choice<string>[] = CITY_PRESETS.slice(0, 8).map((c) => ({
    value: c.name,
    label: c.name,
  }));
  const pinned = draft.lat !== null && draft.lng !== null;

  const locateMe = async () => {
    setLocating(true);
    setNote(null);
    try {
      const here = await getCurrentPlace();
      set({
        lat: here.lat,
        lng: here.lng,
        ...(here.locality && !draft.locality && { locality: here.locality }),
        ...(here.city && !draft.city && { city: here.city }),
        ...(here.pincode && !draft.pincode && { pincode: here.pincode }),
      });
      setMapKey((k) => k + 1);
      setNote('Using your current location — drag the pin if it is not exact');
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Couldn't get your location — pick a city");
    } finally {
      setLocating(false);
    }
  };

  const pickCity = (name: string) => {
    const city = CITY_PRESETS.find((c) => c.name === name)!;
    set({ lat: city.lat, lng: city.lng, city: city.name });
    setMapKey((k) => k + 1);
    setNote(`Showing the ${city.name} city center — drag the pin to the property`);
  };

  return (
    <>
      <Section label="Where is the property?" error={errors['location.lat'] ?? errors.location}>
        <SecondaryButton
          title={pinned ? 'Update location' : 'Use my location'}
          onPress={() => void locateMe()}
          loading={locating}
          icon={<Ionicons name="navigate" size={18} color={colors.primary} />}
        />
        {note && <Text style={styles.hint}>{note}</Text>}
        {pinned && (
          <>
            <MapView
              key={mapKey}
              config={{ center: { lat: draft.lat!, lng: draft.lng! }, zoom: 15, draggable: true }}
              onEvent={(e) => {
                if (e.type === 'move') set({ lat: e.lat, lng: e.lng });
              }}
              style={styles.map}
              accessibilityLabel="Map — drag the pin to the exact property location"
            />
            <Text style={styles.hint}>Drag the pin, or tap the map, to mark the exact spot</Text>
          </>
        )}
        <Text style={styles.or}>Or pick a city</Text>
        <ChoiceChips
          label="City"
          options={cityChoices}
          value={CITY_PRESETS.some((c) => c.lat === draft.lat) ? draft.city : null}
          onChange={pickCity}
        />
      </Section>
      <TextField
        label="Address (tower / house no., society)"
        value={draft.address}
        onChangeText={(address) => set({ address })}
        placeholder="Tower B, Orchid Petals"
        error={errors['location.address']}
      />
      <TextField
        label="Locality / sector"
        value={draft.locality}
        onChangeText={(locality) => set({ locality })}
        placeholder="Sector 49"
        error={errors['location.locality']}
      />
      <View style={styles.row2}>
        <View style={{ flex: 1 }}>
          <TextField
            label="City"
            value={draft.city}
            onChangeText={(city) => set({ city })}
            placeholder="Gurugram"
            error={errors['location.city']}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label="Pincode"
            value={draft.pincode}
            onChangeText={(pincode) => set({ pincode })}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="122018"
            error={errors['location.pincode']}
          />
        </View>
      </View>
      <TextField
        label="Landmark (optional)"
        value={draft.landmark}
        onChangeText={(landmark) => set({ landmark })}
        placeholder="Near Sohna Road metro"
      />
    </>
  );
}

// ---------- Step 5: Photos + title ----------
function PhotosStep({ draft, set, errors }: StepProps) {
  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_LISTING_PHOTOS - draft.photos.length,
      quality: 0.7,
    });
    if (result.canceled) return;
    const added: DraftPhoto[] = result.assets.map((a, i) => ({
      key: `${Date.now()}-${i}-${a.uri.slice(-12)}`,
      image: {
        uri: a.uri,
        width: a.width,
        height: a.height,
        mimeType: a.mimeType,
        fileName: a.fileName,
        file: a.file,
      },
    }));
    set({ photos: [...draft.photos, ...added].slice(0, MAX_LISTING_PHOTOS) });
  };

  return (
    <>
      <Section
        label={`Photos (${draft.photos.length}/${MAX_LISTING_PHOTOS})`}
        error={errors.photos}
      >
        <Text style={styles.hint}>The first photo is the cover. Good photos get more leads.</Text>
        <View style={styles.photoGrid}>
          {draft.photos.map((p, i) => (
            <View key={p.key} style={styles.photoTile}>
              <Image
                source={{ uri: resolveMediaUrl(p.image.uri) }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
              {i === 0 ? (
                <Text style={styles.cover}>Cover</Text>
              ) : (
                <Pressable
                  onPress={() => set({ photos: makeCover(draft.photos, p.key) })}
                  style={styles.makeCover}
                  accessibilityRole="button"
                  accessibilityLabel={`Make photo ${i + 1} the cover`}
                  hitSlop={4}
                >
                  <Text style={styles.makeCoverText}>Make cover</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => set({ photos: draft.photos.filter((x) => x.key !== p.key) })}
                style={styles.remove}
                accessibilityRole="button"
                accessibilityLabel={`Remove photo ${i + 1}`}
                hitSlop={6}
              >
                <Ionicons name="close" size={14} color={colors.headerText} />
              </Pressable>
            </View>
          ))}
          {draft.photos.length < MAX_LISTING_PHOTOS && (
            <Pressable
              onPress={() => void pick()}
              style={[styles.photoTile, styles.addTile]}
              accessibilityRole="button"
              accessibilityLabel="Add photo"
            >
              <Ionicons name="camera-outline" size={24} color={colors.primary} />
              <Text style={styles.addText}>Add</Text>
            </Pressable>
          )}
        </View>
      </Section>
      <TextField
        label="Title"
        value={draft.title}
        onChangeText={(title) => set({ title })}
        placeholder={suggestedTitle(draft) || '3 BHK Flat in Sector 49'}
        error={errors.title}
      />
      <TextField
        label="Description (optional)"
        value={draft.description}
        onChangeText={(description) => set({ description })}
        placeholder="Park facing, 2 covered parking, pool in society…"
        multiline
      />
    </>
  );
}

const STEP_COMPONENTS = {
  type: TypeStep,
  details: DetailsStep,
  price: PriceStep,
  location: LocationStep,
  photos: PhotosStep,
};
const STEP_TITLES = {
  type: 'What are you posting?',
  details: 'Property details',
  price: 'Price',
  location: 'Location',
  photos: 'Photos & title',
};

/** Post A — 5 step ka wizard. `?edit=<id>` = apni listing edit (wahi steps, pehle se bhare) */
export default function PostPropertyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { api } = useAuth();
  const { edit: editId } = useLocalSearchParams<{ edit?: string }>();
  const [draft, setDraft] = useState<PostDraft>(emptyDraft);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>(
    editId ? 'loading' : 'ready',
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!editId) return;
    let alive = true;
    api
      .getListing(editId)
      .then((l) => {
        if (!alive) return;
        setDraft(listingToDraft(l));
        setLoadState('ready');
      })
      .catch(() => alive && setLoadState('error'));
    return () => {
      alive = false;
    };
  }, [api, editId]);

  const step = POST_STEPS[stepIndex]!;
  const last = stepIndex === POST_STEPS.length - 1;
  const errors = showErrors ? stepErrors(draft, step) : {};
  const set: SetDraft = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const StepBody = STEP_COMPONENTS[step];

  const submit = async () => {
    setSubmitError(null);
    try {
      // Photos ek-ek karke upload (jo pehle ho chuki, dobara nahi — retry safe)
      const photos: DraftPhoto[] = [...draft.photos];
      for (let i = 0; i < photos.length; i++) {
        if (photos[i]!.uploaded) continue;
        setSubmitting(`Uploading photos ${i + 1}/${photos.length}`);
        photos[i] = { ...photos[i]!, uploaded: await uploadPhoto(api, photos[i]!.image) };
        setDraft((d) => ({ ...d, photos: [...photos] }));
      }
      const input = draftToInput(
        { ...draft, photos },
        photos.map((p) => p.uploaded as ListingPhotoInput),
      );
      if (editId) {
        setSubmitting('Saving changes…');
        await api.updateListing(editId, input);
        router.back();
      } else {
        setSubmitting('Posting listing…');
        await api.createListing(input);
        router.replace('/');
      }
    } catch (e) {
      setSubmitError(
        e instanceof ApiError
          ? e.message
          : `Couldn't ${editId ? 'save' : 'post'}. Check your connection and try again.`,
      );
    } finally {
      setSubmitting(null);
    }
  };

  const next = () => {
    const stepErrs = stepErrors(draft, step);
    if (Object.keys(stepErrs).length) return setShowErrors(true);
    setShowErrors(false);
    if (last) return void submit();
    setStepIndex((i) => i + 1);
  };

  const back = () => {
    setShowErrors(false);
    if (stepIndex === 0) router.back();
    else setStepIndex((i) => i - 1);
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={10}
        >
          <Ionicons name="close" size={26} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle} accessibilityRole="header">
          {editId ? 'Edit property' : 'Post property'}
        </Text>
        <Text style={styles.headerStep}>{`${stepIndex + 1}/${POST_STEPS.length}`}</Text>
      </View>
      <StepProgress labels={POST_STEPS.map((s) => POST_STEP_LABELS[s])} current={stepIndex} />

      {loadState !== 'ready' ? (
        <View style={styles.loading}>
          {loadState === 'loading' ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Text style={styles.submitError}>Couldn&apos;t load this listing. Try again.</Text>
          )}
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 2 }}>
            <Text style={styles.stepTitle}>{STEP_TITLES[step]}</Text>
            {draft.listingTypes.length > 0 && draft.propertyTypes.length > 0 && step !== 'type' && (
              <Text
                style={styles.hint}
              >{`${draft.propertyTypes.map((t) => PROPERTY_TYPE_LABELS[t]).join(', ')} · ${draft.listingTypes.map((t) => LISTING_TYPE_LABELS[t]).join(', ')}`}</Text>
            )}
          </View>
          <StepBody draft={draft} set={set} errors={errors} />
          {submitError && <Text style={styles.submitError}>{submitError}</Text>}
        </ScrollView>
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable
          onPress={back}
          accessibilityRole="button"
          style={styles.backBtn}
          disabled={!!submitting}
        >
          <Text style={styles.backText}>{stepIndex === 0 ? 'Cancel' : 'Back'}</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <PrimaryButton
            title={last ? (editId ? 'Save changes' : 'Post listing') : 'Next'}
            onPress={next}
            loading={!!submitting}
            disabled={loadState !== 'ready'}
          />
        </View>
      </View>
      {submitting && <Text style={styles.progress}>{submitting}</Text>}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg,
    paddingBottom: 12,
  },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
  headerStep: { fontSize: 13, color: colors.textMuted },
  body: { padding: spacing.lg, gap: 20, paddingBottom: 40 },
  stepTitle: { fontSize: 21, fontWeight: '700', color: colors.text },
  section: { gap: 10 },
  sectionLabel: { fontSize: 14, fontWeight: '600', color: colors.text },
  row2: { flexDirection: 'row', gap: spacing.md },
  hint: { fontSize: 13, color: colors.primary },
  or: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  map: { height: 240, borderRadius: 12 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoTile: {
    width: 100,
    height: 100,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.photoPlaceholder,
  },
  addTile: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  addText: { color: colors.primary, fontSize: 12, fontWeight: '600' },
  cover: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    backgroundColor: colors.primary,
    color: colors.headerText,
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  /** Sale + Rent dono ho to har offer ka apna dabba */
  offer: { gap: spacing.sm },
  makeCover: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    backgroundColor: 'rgba(17,27,33,0.65)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  makeCoverText: { color: colors.headerText, fontSize: 10, fontWeight: '700' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  remove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(17,27,33,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  backBtn: { paddingHorizontal: 10, paddingVertical: 12 },
  backText: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  progress: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 96,
    textAlign: 'center',
    fontSize: 13,
    color: colors.textMuted,
  },
  submitError: {
    backgroundColor: colors.banner,
    borderRadius: 10,
    overflow: 'hidden',
    padding: 12,
    fontSize: 14,
    color: colors.text,
  },
});
