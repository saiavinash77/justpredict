'use client';

// app/admin/dashboard/page.tsx
import { useState, useEffect } from 'react';
import { auth } from '@/lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import AdminDashboard from '@/components/admin/AdminDashboard';
import { useRouter } from 'next/navigation';

export default function AdminDashboardPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) {
        router.push('/admin');
      } else {
        setUser(u);
      }
      setLoading(false);
    });
    return unsub;
  }, [router]);

  if (loading) return <div className="admin-loading">Loading...</div>;
  if (!user) return null;

  return (
    <div>
      <div className="admin-topbar">
        <span>Logged in as {user.email}</span>
        <button onClick={() => signOut(auth)} className="signout-btn">Sign Out</button>
      </div>
      <AdminDashboard />
    </div>
  );
}
