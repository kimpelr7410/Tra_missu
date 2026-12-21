export function userScopedStorageKey(baseKey: string, uid: string | null): string {
  return uid ? `${baseKey}.user.${encodeURIComponent(uid)}` : baseKey;
}
