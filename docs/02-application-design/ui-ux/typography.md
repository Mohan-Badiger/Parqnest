# ParqNest typography

Use **DM Sans** across the Android app and operations console. Retain the supplied logo artwork. Its letterforms remain part of the brand asset. The printable specification uses Segoe UI for consistency with the planning baseline.

## Product scale

| Style | Size / line height | Weight | Example |
|---|---|---|---|
| Display | 36 / 44 | 700 Bold | 1h 25m left |
| Page title | 32 / 40 | 700 Bold | Find parking |
| Section | 22 / 30 | 700 Bold | Bridge Square |
| Primary action | 17 / 24 | 700 Bold | Pay ₹84 |
| Body | 16 / 24 | 400 Regular | Show your pass at the east gate. |
| Row label | 15 / 20 | 500 Medium | Parking fee |
| Metadata | 14 / 20 | 500 Medium | 250 m walk |
| Status | 13 / 18 | 700 Bold | Confirmed |

These are implementation targets. Figma frames use compact variations for sample data. Use scalable text on mobile and rem units on web. Keep helper text legible at 200% by wrapping lines and expanding rows. Use normal letter spacing for text and tighten large titles by up to 2%. Keep sentence case for actions.

## Fallback and test plan

- Web stack `"DM Sans", system-ui, sans-serif`. For Android, bundle Regular, Medium and Bold with their font license. Test startup without a network connection.
- For Kannada localization, test Noto Sans Kannada with real translations and increase line height where needed. Keep mixed-script strings intact. Check the rupee sign and number alignment on each supported device.
- Use tabular numerals where available for amounts and live timers. Right-align money in tables. Verify ₹84, ₹1,250.50, 10:00 AM, B12, 0/O and 1/I at actual screen size.
- Use pine #0D2219 text on lime #B2EB09 and white. Reserve lime for action backgrounds and accents on dark surfaces. Provide non-color indicators for availability, refund status and errors.

[DM Sans on Google Fonts](https://fonts.google.com/specimen/DM+Sans)
