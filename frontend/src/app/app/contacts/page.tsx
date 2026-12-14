'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Search,
  CheckCircle2,
  ChevronRight,
  QrCode,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/lib/utils';

interface Contact {
  id: string;
  name: string;
  upi: string;
  phone?: string;
  isRecent?: boolean;
  category: 'merchant' | 'contact' | 'self';
}

const CONTACTS: Contact[] = [
  { id: '1', name: 'Nandini Tea Stall', upi: 'nandini@okicici', phone: '+91 98765 43210', category: 'merchant', isRecent: true },
  { id: '2', name: 'Priya Sharma', upi: 'priya@oksentinel', phone: '+91 98765 11223', category: 'contact', isRecent: true },
  { id: '3', name: 'Rohan Verma', upi: 'rohan@oksentinel', phone: '+91 98765 99887', category: 'contact', isRecent: true },
  { id: '4', name: 'Croma Electronics', upi: 'croma@okaxis', phone: '+91 98765 55443', category: 'merchant', isRecent: true },
  { id: '5', name: 'Apex Digital Store', upi: 'apex@okicici', category: 'merchant' },
  { id: '6', name: 'Metro Mobility', upi: 'bmrcl@okicici', category: 'merchant' },
  { id: '7', name: 'Swiggy Instamart', upi: 'swiggy@okhdfcbank', category: 'merchant' },
  { id: '8', name: 'Airtel Fiber', upi: 'airtel@okaxis', category: 'merchant' },
  { id: '9', name: 'IndiGo Airlines', upi: 'indigo@okicici', category: 'merchant' },
];

export default function ContactsPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'recent' | 'merchants' | 'contacts'>('all');

  const recentContacts = CONTACTS.filter((c) => c.isRecent);

  const filteredContacts = CONTACTS.filter((contact) => {
    const matchesSearch =
      searchQuery === '' ||
      contact.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contact.upi.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (contact.phone?.includes(searchQuery) ?? false);

    const matchesFilter =
      filter === 'all' ||
      (filter === 'recent' && contact.isRecent) ||
      (filter === 'merchants' && contact.category === 'merchant') ||
      (filter === 'contacts' && contact.category === 'contact');

    return matchesSearch && matchesFilter;
  });

  const selectContact = (contact: Contact) => {
    const cat = contact.category === 'merchant' ? 'Merchant Payment' : 'P2P Transfer';
    router.push(
      `/app/pay?merchant=${encodeURIComponent(contact.name)}&upi=${encodeURIComponent(
        contact.upi
      )}&category=${encodeURIComponent(cat)}`
    );
  };

  return (
    <div className="flex-1 overflow-y-auto pb-24 bg-alabaster">
          {/* Header */}
          <header className="px-5 py-4 border-b border-slate-200 bg-white sticky top-0 z-20 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => router.back()}
                className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 transition-colors"
                aria-label="Back"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-base font-bold text-obsidian">Pay Contact</h1>
            </div>
            <button
              type="button"
              onClick={() => router.push('/app/scan')}
              className="p-2 rounded-full hover:bg-slate-100 text-emerald"
              aria-label="Scan QR"
            >
              <QrCode className="h-5 w-5" />
            </button>
          </header>

          <div className="px-5 py-4 space-y-5">
            {/* Search */}
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, UPI ID, or mobile number..."
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm text-obsidian placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-obsidian/15"
              />
            </div>

            {/* Recent Avatars */}
            <section className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-1">
                Recent
              </h2>
              <div className="grid grid-cols-4 gap-2">
                {recentContacts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectContact(c)}
                    className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-white transition-colors"
                  >
                    <Avatar name={c.name} size="md" />
                    <span className="text-[11px] font-medium text-slate-700 truncate w-full text-center">
                      {c.name.split(' ')[0]}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Filter Pills */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {(['all', 'recent', 'merchants', 'contacts'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors',
                    filter === f
                      ? 'bg-obsidian text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  )}
                >
                  {f}
                </button>
              ))}
            </div>

            {/* Contact List */}
            <div className="bg-white border border-slate-200 rounded-3xl shadow-card divide-y divide-slate-100 overflow-hidden">
              {filteredContacts.map((contact) => (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => selectContact(contact)}
                  className="w-full px-4 py-3.5 flex items-center gap-3.5 text-left hover:bg-slate-50 transition-colors"
                >
                  <Avatar name={contact.name} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-obsidian truncate">
                        {contact.name}
                      </p>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald flex-shrink-0" />
                    </div>
                    <p className="text-xs font-mono text-slate-500 truncate">{contact.upi}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </div>
  );
}
