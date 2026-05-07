import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "TM Engine",
  description: "Translation memory and glossary management",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0 }}>{children}</body>
    </html>
  )
}
