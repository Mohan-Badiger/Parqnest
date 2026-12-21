import { connection } from "next/server";
import "@fontsource-variable/dm-sans";
import type { ReactNode } from "react";
import "./styles.css";
export const metadata = { title: "ParqNest • Marathahalli pilot" };
export default async function Layout({ children }: { children: ReactNode }) {
  await connection();
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
