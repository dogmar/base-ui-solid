import { createComponent } from 'solid-js';
import { renderToString, generateHydrationScript } from '@solidjs/web';
import {
  HydrationSlider,
  HydratedFieldset,
  HydratedMeter,
  HydratedProgress,
  HydratedSlider,
  NavigationMenuServerContent,
  AccordionAssociations,
  AnimatedOpenCollapsible,
  InlineAnimatedOpenCollapsible,
  AnimatedOpenAccordion,
  CachedAvatar,
  CheckboxSharedField,
  CheckboxFieldId,
  CheckboxFieldItem,
  CheckboxFieldGroup,
  FocusedFieldControl,
  FieldMissingLabel,
  FieldSwapControl,
  FieldRemoveLabel,
  CompositeListItems,
  SelectAriaInput,
  ComboboxAriaInput,
  ComboboxAriaTrigger,
  ComboboxLabel,
  OtpSlots,
  AutocompleteForm1,
  AutocompleteForm2,
  AutocompleteForm3,
  EmptyFilterMenu,
  FilteredMenuItems,
  SliderLabel,
  HydrationProbe,
  LocaleProbe,
  TooltipOwner,
  TooltipDeferredTrigger,
  DetachedDialogTrigger,
  FormOwnership,
  ExternalCollection,
  NonNativeButton,
  NativeButton,
} from './fixtures';

export function renderFixtures() {
  const checkboxFixtures: Record<string, string> = {};
  for (const nativeButton of [false, true]) {
    checkboxFixtures[`CheckboxFieldId-${nativeButton}`] = renderToString(() =>
      createComponent(CheckboxFieldId, { nativeButton, checkboxId: 'explicit' }),
    );
    checkboxFixtures[`CheckboxShared-${nativeButton}`] = renderToString(() =>
      createComponent(CheckboxSharedField, { nativeButton }),
    );
    checkboxFixtures[`CheckboxGroup-${nativeButton}`] = renderToString(() =>
      createComponent(CheckboxFieldGroup, { nativeButton }),
    );
    for (const parent of [false, true]) {
      checkboxFixtures[`CheckboxItem-${nativeButton}-${parent}`] = renderToString(() =>
        createComponent(CheckboxFieldItem, { nativeButton, parent }),
      );
    }
  }
  return {
    ...checkboxFixtures,
    'CenteredSlider-single': renderToString(() =>
      createComponent(HydrationSlider, { range: false, alignment: 'center' }),
    ),
    'CenteredSlider-range': renderToString(() =>
      createComponent(HydrationSlider, { range: true, alignment: 'center' }),
    ),
    'EdgeSlider-single': renderToString(() =>
      createComponent(HydrationSlider, { range: false, alignment: 'edge' }),
    ),
    'EdgeSlider-range': renderToString(() =>
      createComponent(HydrationSlider, { range: true, alignment: 'edge' }),
    ),
    'HydratedSlider-true': renderToString(() =>
      createComponent(HydratedSlider, { suspense: true }),
    ),
    'HydratedSlider-false': renderToString(() =>
      createComponent(HydratedSlider, { suspense: false }),
    ),
    'HydratedProgress-true': renderToString(() =>
      createComponent(HydratedProgress, { suspense: true }),
    ),
    'HydratedProgress-false': renderToString(() =>
      createComponent(HydratedProgress, { suspense: false }),
    ),
    'HydratedMeter-true': renderToString(() => createComponent(HydratedMeter, { suspense: true })),
    'HydratedMeter-false': renderToString(() =>
      createComponent(HydratedMeter, { suspense: false }),
    ),
    'HydratedFieldset-false': renderToString(() =>
      createComponent(HydratedFieldset, { legend: false }),
    ),
    'HydratedFieldset-true': renderToString(() =>
      createComponent(HydratedFieldset, { legend: true }),
    ),
    AnimatedOpenAccordion: renderToString(() => createComponent(AnimatedOpenAccordion, {})),
    AnimatedOpenCollapsible: renderToString(() => createComponent(AnimatedOpenCollapsible, {})),
    InlineAnimatedOpenCollapsible: renderToString(() =>
      createComponent(InlineAnimatedOpenCollapsible, {}),
    ),
    AccordionAssociations: renderToString(() => createComponent(AccordionAssociations, {})),
    KeptNavigationMenuContent: renderToString(() =>
      createComponent(NavigationMenuServerContent, { keepMounted: true }),
    ),
    NavigationMenuContent: renderToString(() =>
      createComponent(NavigationMenuServerContent, { keepMounted: false }),
    ),
    CachedAvatar: renderToString(() => createComponent(CachedAvatar, {})),
    KeptCachedAvatar: renderToString(() => createComponent(CachedAvatar, { keepMounted: true })),
    FocusedFieldControl: renderToString(() => createComponent(FocusedFieldControl, {})),
    FieldRemoveLabel: renderToString(() => createComponent(FieldRemoveLabel, {})),
    FieldSwapControl: renderToString(() => createComponent(FieldSwapControl, {})),
    FieldMissingLabel: renderToString(() => createComponent(FieldMissingLabel, {})),
    CompositeListItems: renderToString(() => createComponent(CompositeListItems, {})),
    ComboboxLabel: renderToString(() => createComponent(ComboboxLabel, {})),
    ComboboxAriaTrigger: renderToString(() => createComponent(ComboboxAriaTrigger, {})),
    ComboboxAriaInput: renderToString(() => createComponent(ComboboxAriaInput, {})),
    SelectAriaInput: renderToString(() => createComponent(SelectAriaInput, {})),
    OtpAlphanumeric: renderToString(() =>
      createComponent(OtpSlots, { name: 'otp', required: true, validationType: 'alphanumeric' }),
    ),
    OtpWithId: renderToString(() => createComponent(OtpSlots, { id: 'verification-code' })),
    OtpNumeric: renderToString(() => createComponent(OtpSlots, { name: 'otp', required: true })),
    AutocompleteForm1: renderToString(() => createComponent(AutocompleteForm1, {})),
    AutocompleteForm2: renderToString(() => createComponent(AutocompleteForm2, {})),
    AutocompleteForm3: renderToString(() => createComponent(AutocompleteForm3, {})),
    EmptyFilterMenu: renderToString(() => createComponent(EmptyFilterMenu, {})),
    FilteredMenuItems: renderToString(() => createComponent(FilteredMenuItems, {})),
    SliderLabel: renderToString(() => createComponent(SliderLabel, {})),
    HydrationProbe: renderToString(() => createComponent(HydrationProbe, {})),
    DefaultLocale: renderToString(() => createComponent(LocaleProbe, {})),
    FrenchLocale: renderToString(() => createComponent(LocaleProbe, { locale: 'fr-FR' })),
    TooltipOwner: renderToString(() => createComponent(TooltipOwner, {})),
    TooltipDeferredTrigger: renderToString(() => createComponent(TooltipDeferredTrigger, {})),
    DetachedDialogTrigger: renderToString(() => createComponent(DetachedDialogTrigger, {})),
    NonNativeButton: renderToString(() => createComponent(NonNativeButton, {})),
    NativeButton: renderToString(() => createComponent(NativeButton, {})),
    bootstrap: generateHydrationScript(),
    FormOwnership: renderToString(() => createComponent(FormOwnership, {})),
    ExternalCollection: renderToString(() => createComponent(ExternalCollection, {})),
  };
}
