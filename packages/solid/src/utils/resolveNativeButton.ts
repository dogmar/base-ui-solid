/**
 * Whether a button-like part renders a native `<button>`. An explicit `nativeButton` wins; with
 * `render="tag"` the tag decides (`render="a"` is not a button); otherwise the part's default
 * applies. A render function's output can't be known up front, so it keeps the default.
 */
export function resolveNativeButton(
  props: { nativeButton?: boolean | undefined; render?: unknown },
  defaultValue: boolean,
): boolean {
  if (props.nativeButton !== undefined) {
    return props.nativeButton;
  }
  if (typeof props.render === 'string') {
    return props.render === 'button';
  }
  return defaultValue;
}
