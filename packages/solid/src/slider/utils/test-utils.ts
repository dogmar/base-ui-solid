type Touches = Array<Pick<Touch, 'identifier' | 'clientX' | 'clientY'>>;

export function createTouches(touches: Touches) {
  return {
    changedTouches: touches.map((touch) =>
      // jsdom has no `Touch` constructor; the handlers only read these fields.
      typeof Touch === 'function'
        ? // eslint-disable-next-line compat/compat -- used in test environment only
          new Touch({
            target: document.body,
            ...touch,
          })
        : ({ target: document.body, ...touch } as unknown as Touch),
    ),
  };
}

export function getHorizontalSliderRect(width = 100) {
  return new DOMRect(0, 0, width, 10);
}
