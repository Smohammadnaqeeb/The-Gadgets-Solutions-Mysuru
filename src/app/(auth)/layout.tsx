export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-page flex min-h-[70vh] items-start justify-center py-16 sm:py-24">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
