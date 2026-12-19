import { type ReactNode } from "react";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#0D1B2A] flex items-start sm:items-center justify-center p-4 pt-12 sm:pt-4">
      <main className="w-full max-w-md">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#E8ECF1] text-center mb-2">
          FIRE Retirement Tracker
        </h1>
        <p className="text-[#D4A843] text-center mb-8">Financial Independence, Retire Early</p>
        {children}
      </main>
    </div>
  );
}
