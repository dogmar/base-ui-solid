import { renderToString, generateHydrationScript } from '@solidjs/web';
import {
  DetachedDialogTrigger,
  FormOwnership,
  ExternalCollection,
  NonNativeButton,
  NativeButton,
} from './fixtures';

export function renderFixtures() {
  return {
    DetachedDialogTrigger: renderToString(() => DetachedDialogTrigger()),
    NonNativeButton: renderToString(() => NonNativeButton()),
    NativeButton: renderToString(() => NativeButton()),
    bootstrap: generateHydrationScript(),
    FormOwnership: renderToString(() => FormOwnership()),
    ExternalCollection: renderToString(() => ExternalCollection()),
  };
}
