export default function generateUUIDv4(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  const generateRandomHex = () =>
    Math.floor((1 + Math.random()) * 0x10000)
      .toString(16)
      .substring(1);
  return `${generateRandomHex()}${generateRandomHex()}-${generateRandomHex()}-${generateRandomHex()}-${generateRandomHex()}-${generateRandomHex()}${generateRandomHex()}${generateRandomHex()}`;
}
