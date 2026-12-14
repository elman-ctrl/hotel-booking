import "./style.css";
export const metadata = { title: "Casa Solé · Island stays" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
