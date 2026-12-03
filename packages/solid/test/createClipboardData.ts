/** Build clipboard data for both native browser events and jsdom's event fallback. */
export function createClipboardData(text: string) {
  if (typeof DataTransfer !== 'undefined') {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    // Testing Library copies own properties onto a new DataTransfer. Preserve its contents.
    Object.defineProperty(data, 'getData', { value: data.getData.bind(data) });
    return data;
  }
  return { getData: (type: string) => (type === 'text/plain' ? text : '') };
}
