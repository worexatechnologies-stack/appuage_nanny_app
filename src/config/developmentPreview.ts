declare const __DEV__: boolean | undefined;

export const isDevelopmentPreviewAvailable =
  typeof __DEV__ === 'boolean' && __DEV__;

let developmentPreviewEnabled = isDevelopmentPreviewAvailable;

export function getDevelopmentPreviewEnabled(): boolean {
  return isDevelopmentPreviewAvailable && developmentPreviewEnabled;
}

export function setDevelopmentPreviewEnabled(enabled: boolean): boolean {
  developmentPreviewEnabled =
    isDevelopmentPreviewAvailable && Boolean(enabled);
  return developmentPreviewEnabled;
}
