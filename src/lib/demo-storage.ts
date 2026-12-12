export function serializeDemoWrite<T>(
  key: string,
  operation: () => T,
): Promise<T> {
  return navigator.locks
    ? navigator.locks.request(key, operation)
    : Promise.resolve().then(operation);
}

export function subscribeDemoStorage(
  key: string,
  changeEvent: string,
  reload: () => void,
) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) reload();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, reload);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, reload);
  };
}
