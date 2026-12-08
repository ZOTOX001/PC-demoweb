'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button, Dialog, DialogContent, Input } from '@/components/ui/primitives';
import { useAuthStore } from '@/lib/store';

const DEMO_ACCOUNTS = [
  {
    label: 'Customer (Arjun)',
    subtitle: 'Orders, builds & delivery tracking',
    email: 'arjun@example.in',
    pass: 'customer1234',
    redirect: '/account',
  },
  {
    label: 'GamingPcWala Admin',
    subtitle: 'Inventory, orders, bookings & settings',
    email: 'admin@gamingpcwala.in',
    pass: 'admin1234',
    redirect: '/admin',
  },
];

export function AuthModal() {
  const router = useRouter();
  const { authModalOpen, authModalTab, openAuthModal, closeAuthModal, setSession } =
    useAuthStore();

  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Sign-in failed');
        return;
      }
      setSession(data.token, data.user, data.store);
      toast.success(`Signed in as ${data.user.name}`);
      if (data.user.role === 'super_admin' || data.user.role === 'seller') {
        router.push('/admin');
      }
    } catch {
      toast.error('Network error during sign-in');
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(acc: (typeof DEMO_ACCOUNTS)[number]) {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: acc.email, password: acc.pass }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Quick sign-in failed');
        return;
      }
      setSession(data.token, data.user, data.store);
      toast.success(`Signed in as ${data.user.name}`);
      router.push(acc.redirect);
    } catch {
      toast.error('Network error');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          phone,
          password,
          role: 'customer',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Registration failed');
        return;
      }
      setSession(data.token, data.user, data.store);
      toast.success(`Welcome to GamingPcWala, ${data.user.name}`);
    } catch {
      toast.error('Network error during registration');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={authModalOpen} onOpenChange={(o) => !o && closeAuthModal()}>
      <DialogContent
        title={
          authModalTab === 'login'
            ? 'Sign in to GamingPcWala'
            : 'Create your GamingPcWala account'
        }
        description="Save custom PC builds, track pan-India deliveries, or access GamingPcWala Store Admin."
      >
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-[#0B0B0D] p-1 border border-[#22252C]">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              authModalTab === 'login'
                ? 'bg-[#1E2026] text-[#F1F3F5]'
                : 'text-[#8E94A0] hover:text-[#F1F3F5]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              authModalTab === 'register'
                ? 'bg-[#1E2026] text-[#F1F3F5]'
                : 'text-[#8E94A0] hover:text-[#F1F3F5]'
            }`}
          >
            Create Account
          </button>
        </div>

        {authModalTab === 'login' ? (
          <div className="space-y-5">
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Email</label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.in"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Password</label>
                <Input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <div className="border-t border-[#22252C] pt-4">
              <p className="mb-2.5 text-xs font-medium text-[#8E94A0]">
                Quick Demo Access
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => quickLogin(acc)}
                    className="rounded-lg border border-[#262930] bg-[#101114] px-3 py-2.5 text-left transition-colors hover:border-[#C81E2B] cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#F1F3F5]">{acc.label}</p>
                    <p className="mt-0.5 text-[11px] text-[#8E94A0]">{acc.subtitle}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Full Name</label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Priya Sharma"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Phone</label>
                <Input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Email</label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="priya@example.in"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Password</label>
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Creating account...' : 'Create Customer Account'}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
