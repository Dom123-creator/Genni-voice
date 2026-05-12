export const metadata = {
  title: "Genni Voice — Ava Outbound",
  description: "Genni sales team outbound calling console",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#080808" }}>{children}</body>
    </html>
  );
}
