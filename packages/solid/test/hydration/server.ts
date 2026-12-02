import { createComponent } from 'solid-js';
import { renderToString, generateHydrationScript } from '@solidjs/web';
import {
  AutocompleteForm1,
  AutocompleteForm2,
  AutocompleteForm3,
  EmptyFilterMenu,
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
  return {
    AutocompleteForm1: renderToString(() => createComponent(AutocompleteForm1, {})),
    AutocompleteForm2: renderToString(() => createComponent(AutocompleteForm2, {})),
    AutocompleteForm3: renderToString(() => createComponent(AutocompleteForm3, {})),
    EmptyFilterMenu: renderToString(() => createComponent(EmptyFilterMenu, {})),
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
