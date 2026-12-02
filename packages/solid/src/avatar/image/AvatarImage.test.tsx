import { isJSDOM, renderWithProps, createRenderer, describeConformance } from '#test-utils';
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createSignal, flush, omit } from 'solid-js';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { createHydrationContainer } from '../../../test/hydration/createContainer';
import { CachedAvatar, TRANSPARENT_IMAGE_DATA_URI } from '../../../test/hydration/fixtures';
import { Avatar } from '..';

type MockImage = {
  complete: boolean;
  naturalWidth: number;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  referrerPolicy: string;
  crossOrigin: string | null;
  sizes: string;
  src: string;
  srcset: string;
};

/**
 * When `completeOnSet` is true, simulates cached-image behavior: setting a
 * source immediately marks the image as complete before an async load event.
 */
function mockImageLoading({ completeOnSet = false, naturalWidth = 100 } = {}) {
  const OriginalImage = window.Image;
  const images: MockImage[] = [];

  window.Image = function MockImageConstructor() {
    let srcValue = '';
    let srcSetValue = '';
    const obj: MockImage = {
      complete: false,
      naturalWidth: 0,
      onload: null,
      onerror: null,
      referrerPolicy: '',
      crossOrigin: null,
      sizes: '',
      get src() {
        return srcValue;
      },
      set src(value: string) {
        srcValue = value;
        if (completeOnSet) {
          obj.complete = true;
          obj.naturalWidth = naturalWidth;
        }
      },
      get srcset() {
        return srcSetValue;
      },
      set srcset(value: string) {
        srcSetValue = value;
        if (completeOnSet) {
          obj.complete = true;
          obj.naturalWidth = naturalWidth;
        }
      },
    };
    images.push(obj);
    return obj;
  } as unknown as typeof window.Image;

  return {
    images,
    restore() {
      window.Image = OriginalImage;
    },
  };
}

describe('<Avatar.Image />', () => {
  const { render: renderUpstream } = createRenderer();
  let restoreImage: () => void;

  function installImageMock(options?: Parameters<typeof mockImageLoading>[0]) {
    restoreImage();
    const imageMock = mockImageLoading(options);
    restoreImage = imageMock.restore;
    return imageMock;
  }

  beforeEach(() => {
    restoreImage = mockImageLoading({ completeOnSet: true }).restore;
  });

  afterEach(() => {
    restoreImage();
  });

  // Match React's jsdom-only fixture: native network events would race the simulated image event.
  it.skipIf(!isJSDOM)('passes native image props to the rendered image', () => {
    render(() => (
      <Avatar.Root>
        <Avatar.Image
          crossorigin="anonymous"
          data-testid="image"
          referrerpolicy="no-referrer"
          sizes="48px"
          src="avatar.png"
          srcset="avatar.png 1x, avatar@2x.png 2x"
        />
      </Avatar.Root>
    ));
    flush();

    const image = screen.getByTestId('image');
    expect(image).toHaveAttribute('crossorigin', 'anonymous');
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(image).toHaveAttribute('sizes', '48px');
    expect(image).toHaveAttribute('srcset', 'avatar.png 1x, avatar@2x.png 2x');
  });

  it('shows the image when only srcset is provided', () => {
    render(() => (
      <Avatar.Root>
        <Avatar.Image data-testid="image" sizes="48px" srcset="avatar.png 1x" />
        <Avatar.Fallback>JD</Avatar.Fallback>
      </Avatar.Root>
    ));
    flush();

    expect(screen.getByTestId('image')).toHaveAttribute('srcset', 'avatar.png 1x');
    expect(screen.queryByText('JD')).toBe(null);
  });

  // Match React's jsdom-only fixture: native network events would race the simulated image event.
  it.skipIf(!isJSDOM)('passes responsive image props to the loading probe', () => {
    const imageMock = installImageMock();

    render(() => (
      <Avatar.Root>
        <Avatar.Image sizes="48px" src="fallback.png" srcset="avatar.png 1x, avatar@2x.png 2x" />
      </Avatar.Root>
    ));
    flush();

    expect(imageMock.images[0].sizes).toBe('48px');
    expect(imageMock.images[0].srcset).toBe('avatar.png 1x, avatar@2x.png 2x');
    expect(imageMock.images[0].src).toBe('fallback.png');
  });

  // Matches the upstream jsdom-only mocked image-loading suite.
  describe.skipIf(!isJSDOM)('prop: onLoadingStatusChange', () => {
    it('fires when the image loads', async () => {
      const imageMock = installImageMock();
      const onLoadingStatusChange = vi.fn();

      render(() => (
        <Avatar.Root>
          <Avatar.Image src="avatar.png" onLoadingStatusChange={onLoadingStatusChange} />
        </Avatar.Root>
      ));
      flush();

      await waitFor(() => {
        expect(onLoadingStatusChange).toHaveBeenCalledWith('loading');
      });

      imageMock.images.at(-1)?.onload?.();
      flush();

      await waitFor(() => {
        expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual([
          'loading',
          'loaded',
        ]);
      });
    });

    it('fires when the image errors', async () => {
      const imageMock = installImageMock();
      const onLoadingStatusChange = vi.fn();

      render(() => (
        <Avatar.Root>
          <Avatar.Image src="avatar.png" onLoadingStatusChange={onLoadingStatusChange} />
        </Avatar.Root>
      ));
      flush();

      await waitFor(() => {
        expect(onLoadingStatusChange).toHaveBeenCalledWith('loading');
      });

      imageMock.images.at(-1)?.onerror?.();
      flush();

      await waitFor(() => {
        expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual([
          'loading',
          'error',
        ]);
      });
    });

    it('fires for cached image errors without emitting idle', async () => {
      installImageMock({ completeOnSet: true, naturalWidth: 0 });
      const onLoadingStatusChange = vi.fn();

      render(() => (
        <Avatar.Root>
          <Avatar.Image src="avatar.png" onLoadingStatusChange={onLoadingStatusChange} />
        </Avatar.Root>
      ));
      flush();

      await waitFor(() => {
        expect(onLoadingStatusChange).toHaveBeenCalledWith('error');
      });

      expect(onLoadingStatusChange).not.toHaveBeenCalledWith('idle');
    });
  });

  describe('prop: keepMounted', () => {
    // Match React's jsdom-only fixture: native network events would race the simulated image event.
    it.skipIf(!isJSDOM)('mounts the image while loading without preloading it', async () => {
      const imageMock = installImageMock();

      render(() => (
        <Avatar.Root>
          <Avatar.Image data-testid="image" keepMounted src="avatar.png" />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      expect(screen.getByTestId('image')).toHaveAttribute('src', 'avatar.png');
      expect(screen.getByText('JD')).not.toBe(null);
      expect(imageMock.images.length).toBe(0);
    });

    // Match React's jsdom-only fixture: native network events would race the simulated image event.
    it.skipIf(!isJSDOM)('derives the status from the rendered element load event', async () => {
      const onLoadingStatusChange = vi.fn();

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            src="avatar.png"
            onLoadingStatusChange={onLoadingStatusChange}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      fireEvent.load(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(screen.queryByText('JD')).toBe(null);
      });
      expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual([
        'loading',
        'loaded',
      ]);
    });

    // Match React's jsdom-only fixture: native network events would race the simulated image event.
    it.skipIf(!isJSDOM)('keeps the image mounted when it fails to load', async () => {
      const onLoadingStatusChange = vi.fn();

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            src="avatar.png"
            onLoadingStatusChange={onLoadingStatusChange}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      fireEvent.error(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(onLoadingStatusChange).toHaveBeenCalledWith('error');
      });
      expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual([
        'loading',
        'error',
      ]);
      expect(screen.getByTestId('image')).not.toBe(null);
      expect(screen.getByText('JD')).not.toBe(null);
    });

    // Match React's jsdom-only fixture: native network events would race the simulated image event.
    it.skipIf(!isJSDOM)('calls the user onError handler', async () => {
      const onError = vi.fn();

      render(() => (
        <Avatar.Root>
          <Avatar.Image data-testid="image" keepMounted src="avatar.png" onError={onError} />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      fireEvent.error(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(onError).toHaveBeenCalledTimes(1);
      });
      expect(screen.getByText('JD')).not.toBe(null);
    });

    // Match React's jsdom-only fixture: native network events would race the simulated image event.
    it.skipIf(!isJSDOM)('calls the user onLoad handler', async () => {
      const onLoad = vi.fn();

      render(() => (
        <Avatar.Root>
          <Avatar.Image data-testid="image" keepMounted src="avatar.png" onLoad={onLoad} />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      fireEvent.load(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(onLoad).toHaveBeenCalledTimes(1);
      });
      await waitFor(() => {
        expect(screen.queryByText('JD')).toBe(null);
      });
    });

    // Match React's jsdom-only fixture: native network events would race the simulated image event.
    it.skipIf(!isJSDOM)('lets a user handler prevent the status update', async () => {
      const onLoadingStatusChange = vi.fn();

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            onLoad={(event) => event.preventBaseUIHandler()}
            onLoadingStatusChange={onLoadingStatusChange}
            src="avatar.png"
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      fireEvent.load(screen.getByTestId('image'));
      flush();

      expect(screen.getByTestId('image')).toHaveAttribute('data-loading');
      expect(screen.getByText('JD')).not.toBe(null);
      expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual(['loading']);
    });

    // Match React's jsdom-only fixture: native network events would race the simulated image event.
    it.skipIf(!isJSDOM)('resets the status when the src prop changes', async () => {
      const onLoadingStatusChange = vi.fn();
      const [src, setSrc] = createSignal('avatar-1.png');

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            src={src()}
            onLoadingStatusChange={onLoadingStatusChange}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      fireEvent.load(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(screen.queryByText('JD')).toBe(null);
      });
      onLoadingStatusChange.mockClear();

      setSrc('avatar-2.png');
      flush();

      await waitFor(() => {
        expect(onLoadingStatusChange).toHaveBeenCalledWith('loading');
      });
      expect(screen.getByText('JD')).not.toBe(null);

      // The reset status must be able to resolve again from the new load.
      fireEvent.load(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(screen.queryByText('JD')).toBe(null);
      });
      expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual([
        'loading',
        'loaded',
      ]);
    });

    // Match React's jsdom-only fixture: native network events would race the simulated image event.
    it.skipIf(!isJSDOM)('hides the image from assistive technology until it loads', async () => {
      render(() => (
        <Avatar.Root>
          <Avatar.Image alt="Jane Doe" data-testid="image" keepMounted src="avatar.png" />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      // Only the fallback names the avatar while both are in the DOM.
      expect(screen.getByTestId('image')).toHaveAttribute('aria-hidden', 'true');
      expect(screen.queryByRole('img')).toBe(null);

      fireEvent.load(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(screen.getByTestId('image')).not.toHaveAttribute('aria-hidden');
      });
      expect(screen.getByRole('img', { name: 'Jane Doe' })).not.toBe(null);
    });

    it('keeps the image hidden from assistive technology after an error', async () => {
      render(() => (
        <Avatar.Root>
          <Avatar.Image alt="Jane Doe" data-testid="image" keepMounted src="avatar.png" />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      fireEvent.error(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(screen.getByTestId('image')).toHaveAttribute('data-error');
      });
      expect(screen.getByTestId('image')).toHaveAttribute('aria-hidden', 'true');
      expect(screen.getByText('JD')).not.toBe(null);
    });

    it('hides the image from assistive technology again when the source changes', async () => {
      const [src, setSrc] = createSignal('avatar-1.png');

      render(() => (
        <Avatar.Root>
          <Avatar.Image alt="Jane Doe" data-testid="image" keepMounted src={src()} />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      fireEvent.load(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(screen.getByTestId('image')).not.toHaveAttribute('aria-hidden');
      });

      setSrc('avatar-2.png');
      flush();

      await waitFor(() => {
        expect(screen.getByTestId('image')).toHaveAttribute('aria-hidden', 'true');
      });
    });

    // Match React's jsdom-only fixture: native network events would race the simulated image event.
    it.skipIf(!isJSDOM)('preserves an explicitly provided aria-hidden value', async () => {
      render(() => (
        <Avatar.Root>
          <Avatar.Image
            alt="Jane Doe"
            aria-hidden="false"
            data-testid="image"
            keepMounted
            src="avatar.png"
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      expect(screen.getByTestId('image')).toHaveAttribute('aria-hidden', 'false');

      fireEvent.load(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(screen.queryByText('JD')).toBe(null);
      });
      expect(screen.getByTestId('image')).toHaveAttribute('aria-hidden', 'false');
    });

    // Match React's jsdom-only fixture: native network events would race the simulated image event.
    it.skipIf(!isJSDOM)('marks the not-loaded states with data attributes', async () => {
      render(() => (
        <Avatar.Root>
          <Avatar.Image data-testid="image" keepMounted src="avatar.png" />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      expect(screen.getByTestId('image')).toHaveAttribute('data-loading');

      fireEvent.load(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(screen.getByTestId('image')).not.toHaveAttribute('data-loading');
      });
      expect(screen.getByTestId('image')).not.toHaveAttribute('data-error');

      fireEvent.error(screen.getByTestId('image'));
      flush();

      await waitFor(() => {
        expect(screen.getByTestId('image')).toHaveAttribute('data-error');
      });
    });

    // Match React's jsdom-only fixture: native network events would race the simulated image event.
    it.skipIf(!isJSDOM)('does not override source props in a render callback', () => {
      render(() => (
        <Avatar.Root>
          <Avatar.Image
            keepMounted
            render={(props) => (
              <img
                alt=""
                data-testid="image"
                sizes="48px"
                src="avatar.png"
                srcset="avatar.png 1x"
                {...props}
              />
            )}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      const image = screen.getByTestId('image');
      expect(image).toHaveAttribute('sizes', '48px');
      expect(image).toHaveAttribute('src', 'avatar.png');
      expect(image).toHaveAttribute('srcset', 'avatar.png 1x');
    });

    it('applies the source props after the ones configuring the request', () => {
      let keys: string[] = [];

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            keepMounted
            src="avatar.png"
            loading="lazy"
            sizes="48px"
            srcset="avatar.png 1x, avatar@2x.png 2x"
            render={(props) => {
              keys = Object.keys(props);
              return <img alt="" {...props} />;
            }}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));
      flush();

      // Some browsers start fetching as soon as `src` lands. Anything configuring that
      // request has to be applied before it.
      expect(keys.indexOf('src')).toBeGreaterThan(keys.indexOf('loading'));
      expect(keys.indexOf('src')).toBeGreaterThan(keys.indexOf('sizes'));
      expect(keys.indexOf('src')).toBeGreaterThan(keys.indexOf('srcset'));
    });

    it.skipIf(!isJSDOM)('resets the status when a rendered image changes source', async () => {
      const onLoadingStatusChange = vi.fn();

      function Test(props: { src: string }) {
        return (
          <Avatar.Root>
            <Avatar.Image
              keepMounted
              onLoadingStatusChange={onLoadingStatusChange}
              render="img"
              alt=""
              data-testid="image"
              src={props.src}
            />
            <Avatar.Fallback>JD</Avatar.Fallback>
          </Avatar.Root>
        );
      }

      const { setProps } = await renderWithProps(renderUpstream, Test, { src: 'avatar-1.png' });
      expect(screen.getByText('JD')).toBeVisible();

      fireEvent.load(screen.getByTestId('image'));

      await waitFor(() => {
        expect(screen.queryByText('JD')).toBe(null);
      });
      onLoadingStatusChange.mockClear();

      await setProps({ src: 'avatar-2.png' });

      await waitFor(() => {
        expect(onLoadingStatusChange).toHaveBeenCalledWith('loading');
      });
      expect(screen.getByText('JD')).not.toBe(null);

      // The reset status must be able to resolve again from the new load.
      fireEvent.load(screen.getByTestId('image'));

      await waitFor(() => {
        expect(screen.queryByText('JD')).toBe(null);
      });
      expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual([
        'loading',
        'loaded',
      ]);
    });

    it.skipIf(isJSDOM)(
      'renders the image in the server HTML and resolves cached images on hydration',
      async () => {
        // Restore real Image so this test exercises actual browser caching
        restoreImage();
        restoreImage = () => {};

        // Pre-load so the browser cache has the decoded image
        await new Promise<void>((resolve, reject) => {
          const img = new window.Image();
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Failed to preload test image'));
          img.src = TRANSPARENT_IMAGE_DATA_URI;
        });

        const container = createHydrationContainer('KeptCachedAvatar');

        // Unlike the default mode, the image is part of the server HTML, so the
        // browser loads it before hydration. Until hydration resolves the status,
        // the fallback owns the accessible name and the image is aria-hidden.
        const serverImage = screen.getByTestId('image');
        expect(serverImage).toHaveAttribute('src', TRANSPARENT_IMAGE_DATA_URI);
        expect(screen.getByTestId('image')).toHaveAttribute('aria-hidden', 'true');
        expect(screen.queryByRole('img')).toBe(null);
        expect(screen.getByText('JD')).toBeVisible();
        await waitFor(() => {
          expect((screen.getByTestId('image') as HTMLImageElement).complete).toBe(true);
        });

        await renderUpstream(() => <CachedAvatar keepMounted />, { container, hydrate: true });

        // The hydration layout effect sees `image.complete` and resolves the
        // status before paint, so the fallback is removed without a flash.
        expect(screen.getByRole('img', { name: 'Jane Doe' })).toHaveAttribute(
          'src',
          TRANSPARENT_IMAGE_DATA_URI,
        );
        expect(screen.getByTestId('image')).toBe(serverImage);
        expect(serverImage).not.toHaveAttribute('aria-hidden');
        expect(screen.queryByText('JD')).toBe(null);
      },
    );

    it.skipIf(isJSDOM)('loads the image without a detached preload', async () => {
      // Fail the test if the detached preload is used
      restoreImage();
      const OriginalImage = window.Image;
      const constructed: unknown[] = [];
      class TrackedImage extends OriginalImage {
        constructor(...args: []) {
          super(...args);
          constructed.push(this);
        }
      }
      window.Image = TrackedImage as typeof window.Image;
      restoreImage = () => {
        window.Image = OriginalImage;
      };

      await renderUpstream(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            src={TRANSPARENT_IMAGE_DATA_URI}
            alt="Jane Doe"
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));

      await waitFor(() => {
        expect(screen.queryByText('JD')).toBe(null);
      });
      expect(screen.getByTestId('image')).toHaveAttribute('src', TRANSPARENT_IMAGE_DATA_URI);
      expect(constructed.length).toBe(0);
    });

    it.skipIf(isJSDOM)('reports an error when there is no source', async () => {
      restoreImage();
      restoreImage = () => {};
      const onLoadingStatusChange = vi.fn();

      await renderUpstream(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            onLoadingStatusChange={onLoadingStatusChange}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ));

      // A source-less image is `complete` with `naturalWidth === 0`, which the
      // layout effect resolves to `error` without waiting for an event.
      expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual(['error']);
      expect(screen.getByText('JD')).not.toBe(null);
    });

    it.skipIf(isJSDOM)('preserves loaded status when the render element changes', async () => {
      restoreImage();
      restoreImage = () => {};
      const onLoadingStatusChange = vi.fn();

      function Test(props: { className: string }) {
        return (
          <Avatar.Root>
            <Avatar.Image
              keepMounted
              onLoadingStatusChange={onLoadingStatusChange}
              render="img"
              alt=""
              class={props.className}
              data-testid="image"
              src={TRANSPARENT_IMAGE_DATA_URI}
            />
            <Avatar.Fallback>JD</Avatar.Fallback>
          </Avatar.Root>
        );
      }

      const { setProps } = await renderWithProps(renderUpstream, Test, { className: 'initial' });

      await waitFor(() => {
        expect(screen.queryByText('JD')).toBe(null);
      });
      onLoadingStatusChange.mockClear();

      await setProps({ className: 'updated' });

      expect(screen.getByTestId('image')).toHaveClass('updated');
      expect(onLoadingStatusChange).not.toHaveBeenCalled();
    });

    it.skipIf(isJSDOM)(
      'keeps the status reported by an element that does not forward a ref',
      async () => {
        restoreImage();
        restoreImage = () => {};
        const onLoadingStatusChange = vi.fn();

        function Test(props: { className: string }) {
          return (
            <Avatar.Root>
              <Avatar.Image
                keepMounted
                onLoadingStatusChange={onLoadingStatusChange}
                class={props.className}
                data-testid="image"
                src={TRANSPARENT_IMAGE_DATA_URI}
                render={(imageProps) => <img alt="" {...omit(imageProps, 'ref')} />}
              />
              <Avatar.Fallback>JD</Avatar.Fallback>
            </Avatar.Root>
          );
        }

        const { setProps } = await renderWithProps(renderUpstream, Test, { className: 'initial' });

        await waitFor(() => {
          expect(screen.queryByText('JD')).toBe(null);
        });

        // Without an element to read, the effect must not overwrite the status the `load` event
        // already reported, or the fallback reappears over a loaded image.
        await setProps({ className: 'updated' });

        expect(screen.queryByText('JD')).toBe(null);
        // No element to read means no `loading` is reported, but nothing overwrites `loaded`.
        expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual(['loaded']);
      },
    );

    it.skipIf(isJSDOM)('resets the status when the source changes to an unloaded one', async () => {
      restoreImage();
      restoreImage = () => {};
      const onLoadingStatusChange = vi.fn();

      function Test(props: { src: string }) {
        return (
          <Avatar.Root>
            <Avatar.Image
              data-testid="image"
              keepMounted
              src={props.src}
              onLoadingStatusChange={onLoadingStatusChange}
            />
            <Avatar.Fallback>JD</Avatar.Fallback>
          </Avatar.Root>
        );
      }

      const { setProps } = await renderWithProps(renderUpstream, Test, {
        src: TRANSPARENT_IMAGE_DATA_URI,
      });

      await waitFor(() => {
        expect(screen.queryByText('JD')).toBe(null);
      });

      // The browser reports `complete === false` synchronously after the source changes, which
      // is what the reset relies on.
      await setProps({ src: '/missing-avatar.png' });

      expect(screen.getByTestId('image')).toHaveAttribute('data-loading');

      await waitFor(() => {
        expect(screen.getByTestId('image')).toHaveAttribute('data-error');
      });
      // The cached first source resolves in the initial layout effect, so it never reports
      // `loading`; the swap to an unloaded source does.
      expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual([
        'loaded',
        'loading',
        'error',
      ]);
    });
  });

  // Match React's jsdom-only fixture: native network events would race the simulated image event.
  it.skipIf(!isJSDOM)('shows the image immediately for a cached src', () => {
    render(() => (
      <Avatar.Root>
        <Avatar.Image src="https://example.com/cached-avatar.png" alt="Jane Doe" />
        <Avatar.Fallback>JD</Avatar.Fallback>
      </Avatar.Root>
    ));
    flush();

    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://example.com/cached-avatar.png');
    expect(screen.queryByText('JD')).toBe(null);
  });

  describeConformance(
    (props) => <Avatar.Image src="test.png" {...props} />,
    () => ({
      render: (node) => {
        return render(() => <Avatar.Root>{node()}</Avatar.Root>);
      },
      refInstanceof: window.HTMLImageElement,
    }),
  );

  it.skipIf(!isJSDOM)('shows the image when only srcSet is provided', async () => {
    await renderUpstream(() => (
      <Avatar.Root>
        <Avatar.Image data-testid="image" sizes="48px" srcset="avatar.png 1x" />
        <Avatar.Fallback>JD</Avatar.Fallback>
      </Avatar.Root>
    ));

    expect(screen.getByTestId('image')).toHaveAttribute('srcset', 'avatar.png 1x');
    expect(screen.queryByText('JD')).toBe(null);
  });
  describe.skipIf(isJSDOM)('animations', () => {
    it('triggers enter animation via data-starting-style when mounting', async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

      let transitionFinished = false;
      const getAnimations = vi.fn((): Animation[] => []);

      function notifyTransitionFinished() {
        transitionFinished = true;
      }

      function handleImageRef(element: HTMLImageElement | null) {
        if (element) {
          element.getAnimations = getAnimations;
        }
      }

      const style = `
        .animation-test-image {
          transition: opacity 1ms;
        }

        .animation-test-image[data-starting-style],
        .animation-test-image[data-ending-style] {
          opacity: 0;
        }
      `;

      function Test() {
        const [showImage, setShowImage] = createSignal(false, { ownedWrite: true });

        function handleShowImage() {
          setShowImage(true);
        }

        return (
          <div>
            <style>{style}</style>
            <button onClick={handleShowImage}>Show image</button>
            <Avatar.Root>
              <Avatar.Image
                className="animation-test-image"
                data-testid="image"
                onTransitionEnd={notifyTransitionFinished}
                ref={handleImageRef}
                src={showImage() ? 'avatar.png' : undefined}
              />
            </Avatar.Root>
          </div>
        );
      }

      const { user } = await renderUpstream(() => <Test />);
      expect(screen.queryByTestId('image')).toBe(null);

      await user.click(screen.getByText('Show image'));

      await waitFor(() => {
        expect(transitionFinished).toBe(true);
      });

      expect(screen.getByTestId('image')).not.toBe(null);
      expect(getAnimations).not.toHaveBeenCalled();
    });

    it('applies data-ending-style before unmount', async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

      const style = `
        @keyframes test-anim {
          to {
            opacity: 0;
          }
        }

        .animation-test-image[data-ending-style] {
          animation: test-anim 1ms;
        }
      `;

      function Test() {
        const [showImage, setShowImage] = createSignal(true, { ownedWrite: true });

        function handleHideImage() {
          setShowImage(false);
        }

        return (
          <div>
            <style>{style}</style>
            <button onClick={handleHideImage}>Hide image</button>
            <Avatar.Root>
              <Avatar.Image
                className="animation-test-image"
                data-testid="image"
                src={showImage() ? 'avatar.png' : undefined}
              />
            </Avatar.Root>
          </div>
        );
      }

      await renderUpstream(() => <Test />);
      expect(screen.getByTestId('image')).not.toBe(null);

      // `user.click` can yield a frame, which is long enough for the 1ms animation to finish.
      fireEvent.click(screen.getByText('Hide image'));

      expect(screen.getByTestId('image')).toHaveAttribute('data-ending-style');

      await waitFor(() => {
        expect(screen.queryByTestId('image')).toBe(null);
      });
    });

    it('does not apply the not-loaded state attributes without keepMounted', async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

      const style = `
        @keyframes test-anim {
          to {
            opacity: 0;
          }
        }

        .animation-test-image[data-ending-style] {
          animation: test-anim 200ms;
        }
      `;

      function Test() {
        const [showImage, setShowImage] = createSignal(true, { ownedWrite: true });

        function handleHideImage() {
          setShowImage(false);
        }

        return (
          <div>
            <style>{style}</style>
            <button onClick={handleHideImage}>Hide image</button>
            <Avatar.Root>
              <Avatar.Image
                className="animation-test-image"
                data-testid="image"
                src={showImage() ? 'avatar.png' : undefined}
              />
            </Avatar.Root>
          </div>
        );
      }

      const { user } = await renderUpstream(() => <Test />);

      await user.click(screen.getByText('Hide image'));

      await waitFor(() => {
        expect(screen.getByTestId('image')).toHaveAttribute('data-ending-style');
      });

      // The status attributes belong to `keepMounted`. In the default mode the element only
      // exists once the image loaded, so it must not pick them up while it animates out.
      expect(screen.getByTestId('image')).not.toHaveAttribute('data-error');
      expect(screen.getByTestId('image')).not.toHaveAttribute('data-loading');
    });

    it('does not apply data-ending-style with keepMounted', async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;
      restoreImage();
      restoreImage = () => {};

      const style = `
        @keyframes test-anim {
          to {
            opacity: 0;
          }
        }

        .animation-test-image[data-ending-style] {
          animation: test-anim 1ms;
        }
      `;

      function Test(props: { src: string }) {
        return (
          <div>
            <style>{style}</style>
            <Avatar.Root>
              <Avatar.Image
                className="animation-test-image"
                data-testid="image"
                keepMounted
                src={props.src}
              />
            </Avatar.Root>
          </div>
        );
      }

      const { setProps } = await renderWithProps(renderUpstream, Test, {
        src: TRANSPARENT_IMAGE_DATA_URI,
      });

      await waitFor(() => {
        expect(screen.getByTestId<HTMLImageElement>('image').naturalWidth).toBeGreaterThan(0);
      });

      // The element never unmounts, so an exit animation would run and then reverse itself.
      // `data-loading` carries the state instead.
      await setProps({ src: '/missing-avatar.png' });

      expect(screen.getByTestId('image')).not.toHaveAttribute('data-ending-style');
      expect(screen.getByTestId('image')).toHaveAttribute('data-loading');
    });

    it('does not replay the enter animation for a cached image on hydration', async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;
      restoreImage();
      restoreImage = () => {};

      await new Promise<void>((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to preload test image'));
        img.src = TRANSPARENT_IMAGE_DATA_URI;
      });

      const container = createHydrationContainer('KeptCachedAvatar');

      await waitFor(() => {
        expect((screen.getByTestId('image') as HTMLImageElement).complete).toBe(true);
      });

      await renderUpstream(() => <CachedAvatar keepMounted />, { container, hydrate: true });

      // The browser painted the image before hydration, so animating it in would flash.
      expect(screen.getByTestId('image')).not.toHaveAttribute('data-starting-style');
    });
  });

  describe.skipIf(isJSDOM)('cached images', () => {
    it('does not flash fallback for a cached image during SSR hydration', async () => {
      // Restore real Image so this test exercises actual browser caching
      restoreImage();

      // Pre-load so the browser cache has the decoded image
      await new Promise<void>((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to preload test image'));
        img.src = TRANSPARENT_IMAGE_DATA_URI;
      });

      // Server render: layout effects don't run, so fallback is in the HTML
      const container = createHydrationContainer('CachedAvatar');

      expect(screen.getByText('JD')).toBeVisible();
      expect(screen.queryByRole('img')).toBe(null);

      // After hydration, the layout effect fires synchronously before paint.
      // For cached images, image.complete is true so status resolves to 'loaded'
      // immediately — no fallback flash.
      //
      // Assert synchronously (no waitFor) to verify the image is available on
      // the first post-hydration render, not after a delayed onload callback.
      await renderUpstream(() => <CachedAvatar />, { container, hydrate: true });

      expect(screen.getByRole('img')).toHaveAttribute('src', TRANSPARENT_IMAGE_DATA_URI);
      expect(screen.queryByText('JD')).toBe(null);
    });
  });
});
