export const codeLengths = { sms: 6, entry: 4 } as const;
export function validDigits(kind: keyof typeof codeLengths, value: string) {
  return value.length === codeLengths[kind] && /^[0-9]+$/.test(value);
}
// Demo prices in paise. The server must supply a verified listing rate in production.
export function parkingQuote(minutes: number, hourlyPaise: number) {
  if (!Number.isInteger(minutes) || minutes < 30 || minutes > 1440 || minutes % 30 !== 0)
    throw new RangeError("Select 30-minute intervals up to 24 hours");
  if (!Number.isSafeInteger(hourlyPaise) || hourlyPaise <= 0 || hourlyPaise > 1_000_000)
    throw new RangeError("Invalid rate");
  const parking = Math.round((minutes * hourlyPaise) / 60);
  return { minutes, parking, serviceFee: 400, total: parking + 400, currency: "INR" };
}
