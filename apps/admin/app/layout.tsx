import "@fontsource-variable/dm-sans";
import type { ReactNode } from "react";
import "./styles.css";
export const metadata = { title: "ParqNest • Marathahalli pilot" };
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
