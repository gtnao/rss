export const folderNameLength = { max: 100 };

export function folderName(value: string): string {
  return value.trim().slice(0, folderNameLength.max);
}
