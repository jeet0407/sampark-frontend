'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links = [
  { href: '/dashboard/admin', label: 'Overview' },
  { href: '/dashboard/admin/clubs', label: 'Clubs' },
  { href: '/dashboard/admin/faculty', label: 'Faculty' },
  { href: '/dashboard/admin/students', label: 'Student Heads' },
  { href: '/dashboard/admin/audits', label: 'Audit Logs' },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-white border-r p-6 text-black h-screen overflow-y-auto sticky top-0">
      <h2 className="text-xl font-bold mb-6">Super Admin</h2>

      <nav className="space-y-2">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`block px-4 py-2 rounded-lg ${
              pathname === link.href
                ? 'bg-blue-100 text-blue-700 font-semibold'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
