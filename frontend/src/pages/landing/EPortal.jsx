import { motion } from 'framer-motion';
import {
  ArrowRight, BookOpenCheck, BookOpenText, ClipboardList, GraduationCap, ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import LandingLayout from './LandingLayout.jsx';

const PORTAL_OPTIONS = [
  {
    title: 'Ebook Library',
    description: 'Browse books and learning materials assigned to your class.',
    to: '/student-login',
    icon: BookOpenText,
    accent: 'blue',
    action: 'Open ebook library',
  },
  {
    title: 'Check Results',
    description: 'View and access student academic results securely.',
    to: '/pay-result',
    icon: BookOpenCheck,
    accent: 'blue',
    action: 'Check a result',
  },
  {
    title: 'Admin',
    description: 'Sign in to manage students, results and school records.',
    to: '/admin-login',
    icon: ShieldCheck,
    accent: 'violet',
    action: 'Admin sign in',
  },
  {
    title: 'Parent Login',
    description: 'Access your child’s results and parent account.',
    to: '/parent-login',
    icon: GraduationCap,
    accent: 'emerald',
    action: 'Parent sign in',
  },
  {
    title: 'Biodata',
    description: 'Submit or update a student’s biodata and passport.',
    to: '/student-passport',
    icon: ClipboardList,
    accent: 'amber',
    action: 'Open biodata',
  },
];

const ACCENT_STYLES = {
  blue: {
    icon: 'bg-blue-50 text-blue-700 ring-blue-100',
    hover: 'group-hover:bg-blue-700',
  },
  violet: {
    icon: 'bg-violet-50 text-violet-700 ring-violet-100',
    hover: 'group-hover:bg-violet-700',
  },
  emerald: {
    icon: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    hover: 'group-hover:bg-emerald-700',
  },
  amber: {
    icon: 'bg-amber-50 text-amber-700 ring-amber-100',
    hover: 'group-hover:bg-amber-600',
  },
};

export default function EPortal() {
  return (
    <LandingLayout hideFooter>
      <section className="relative isolate overflow-hidden bg-slate-50 px-5 py-16 sm:px-8 sm:py-20">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-100/70 via-slate-50 to-white" />
        <div className="mx-auto max-w-7xl">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mx-auto mb-11 max-w-2xl text-center"
          >
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-4 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-blue-800 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              An-Naheem Academy
            </span>
            <h1 className="mb-3 text-4xl font-bold tracking-tight text-black sm:text-4xl">
              Welcome to the{' '}
              <span className="text-4xl text-blue-800 font-bold">SCHOOL PORTAL</span>
            </h1>
            <p className="mx-auto max-w-xl text-base leading-relaxed text-black sm:text-lg">
              Choose a service below to continue. Your school resources are just a click away.
              We are committed to providing a seamless experience for parents, students, and administrators alike.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PORTAL_OPTIONS.map(({ title, description, to, icon: Icon, accent, action }, index) => {
              const style = ACCENT_STYLES[accent];

              return (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: index * 0.08 }}
                >
                  <Link
                    to={to}
                    className="group flex h-full min-h-[258px] flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.05)] transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_18px_40px_rgba(15,23,42,0.12)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
                  >
                    <span className={`mb-7 grid h-14 w-14 place-items-center rounded-2xl ring-1 transition duration-300 group-hover:text-white ${style.icon} ${style.hover}`}>
                      <Icon size={27} strokeWidth={1.8} aria-hidden="true" />
                    </span>
                    <h2 className="mb-2 text-xl font-bold text-slate-900">{title}</h2>
                    <p className="mb-7 flex-1 text-sm leading-relaxed text-slate-600">{description}</p>
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-blue-800">
                      {action}
                      <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </span>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>
    </LandingLayout>
  );
}
