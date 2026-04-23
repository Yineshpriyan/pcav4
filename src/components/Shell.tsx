import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  PlusCircle, 
  LayoutDashboard, 
  Settings, 
  UserPlus, 
  LogOut, 
  Menu, 
  X,
  ClipboardList,
  User as UserIcon,
  ChevronDown,
  Wrench,
  Users,
  Bell
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { cn, playNotificationSound } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';
import { Issue } from '../types';

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  roles: ('admin' | 'super_admin')[];
}

const navItems: NavItem[] = [
  // Admin Items
  { label: 'New Issue', path: '/admin/new', icon: <PlusCircle size={20} />, roles: ['admin'] },
  { label: 'Issue Display', path: '/admin/display', icon: <ClipboardList size={20} />, roles: ['admin'] },
  { label: 'Call Task Form', path: '/admin/call-task/new', icon: <UserPlus size={20} />, roles: ['admin'] },
  { label: 'Call Task Display', path: '/admin/call-task/display', icon: <LayoutDashboard size={20} />, roles: ['admin'] },
  { label: 'Student Form', path: '/admin/student-form', icon: <Settings size={20} />, roles: ['admin'] },
  { label: 'Student Explorer', path: '/admin/student-explorer', icon: <Users size={20} />, roles: ['admin'] },
  
  // Super Admin Items
  { label: 'Issue Fixing', path: '/super-admin/fixing', icon: <Wrench size={20} />, roles: ['super_admin'] },
  { label: 'Admins List', path: '/super-admin/admins', icon: <Users size={20} />, roles: ['super_admin'] },
  { label: 'Add Items', path: '/super-admin/items', icon: <Settings size={20} />, roles: ['super_admin'] },
  { label: 'New Account', path: '/super-admin/signup', icon: <UserPlus size={20} />, roles: ['super_admin'] },
];

export function Sidebar({ isOpen, setIsOpen }: { isOpen: boolean; setIsOpen: (val: boolean) => void }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isDesktop, setIsDesktop] = React.useState(typeof window !== 'undefined' ? window.innerWidth >= 1024 : true);

  React.useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = () => {
    logout();
    setIsOpen(false);
    navigate('/login');
  };

  const filteredNav = navItems.filter(item => user && item.roles.includes(user.admin_type));

  return (
    <>
      {/* Mobile Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ 
          x: isDesktop || isOpen ? 0 : -300 
        }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className={cn(
          "fixed top-0 bottom-0 left-0 z-50 w-64 bg-white border-r border-gray-200 lg:translate-x-0 transition-shadow",
          !isOpen && "max-lg:hidden",
          isOpen && "shadow-2xl"
        )}
      >
        <div className="flex flex-col h-full">
          <div className="p-6 flex items-center justify-between">
            <h1 className="text-2xl font-bold text-teal-700 tracking-tight">PCA</h1>
            <button onClick={() => setIsOpen(false)} className="lg:hidden p-1 text-gray-500 hover:bg-gray-100 rounded">
              <X size={24} />
            </button>
          </div>

          <div className="flex-1 px-4 py-4 space-y-1">
            {filteredNav.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  location.pathname === item.path
                    ? "bg-teal-50 text-teal-700 shadow-sm"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                )}
              >
                {item.icon}
                {item.label}
              </Link>
            ))}
          </div>

          <div className="p-4 border-t border-gray-100 space-y-2">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 border border-gray-100">
              <div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 shadow-inner">
                <UserIcon size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-gray-900 truncate">{user?.username}</p>
                <p className="text-xs text-gray-500 font-medium capitalize">{user?.admin_type?.replace('_', ' ')}</p>
              </div>
            </div>
            
            <button
              onClick={handleLogout}
              className="lg:hidden w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut size={20} />
              Logout
            </button>
          </div>
        </div>
      </motion.aside>
    </>
  );
}

export function Topbar({ setIsSidebarOpen }: { setIsSidebarOpen: () => void }) {
  const { user, logout } = useAuth();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-gray-200 px-4 flex items-center justify-between">
      <button
        onClick={setIsSidebarOpen}
        className="lg:hidden p-2 text-gray-500 hover:bg-gray-100 rounded-md"
      >
        <Menu size={24} />
      </button>

      <div className="hidden lg:block">
        {/* Placeholder if needed */}
      </div>

      <div className="flex items-center gap-4">
        <div className="relative">
          <button
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="flex items-center gap-2 p-1 pl-2 rounded-full border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            <span className="text-sm font-medium text-gray-700 hidden sm:inline">{user?.username}</span>
            <div className="w-8 h-8 rounded-full bg-teal-600 flex items-center justify-center text-white">
              <UserIcon size={16} />
            </div>
            <ChevronDown size={14} className={cn("text-gray-500 transition-transform", isProfileOpen && "rotate-180")} />
          </button>

          <AnimatePresence>
            {isProfileOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setIsProfileOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-xl shadow-lg py-1 z-20"
                >
                  <div className="px-4 py-2 border-b border-gray-100 lg:hidden">
                    <p className="text-sm font-semibold text-gray-900 truncate">{user?.username}</p>
                    <p className="text-xs text-gray-500 capitalize">{user?.admin_type?.replace('_', ' ')}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors text-left"
                  >
                    <LogOut size={16} />
                    Logout
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    if (user?.admin_type !== 'super_admin') return;

    // Request deskop notification permissions
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    const channel = supabase
      .channel('super-admin-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'issue' },
        (payload) => {
          const newIssue = payload.new as Issue;
          
          // Sound trigger
          playNotificationSound();

          // Sonner toast
          toast.info(`New Issue: ${newIssue.issue}`, {
            description: `From: ${newIssue.name} (${newIssue.admin})`,
            duration: 8000,
            icon: <Bell className="text-teal-600" />,
            action: {
              label: 'View',
              onClick: () => window.location.href = '/super-admin/fixing'
            }
          });

          // Browser notification
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification('New Ticket Created', {
              body: `${newIssue.issue} - ${newIssue.name}`,
              icon: '/favicon.ico'
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />
      <div className="lg:ml-64 flex flex-col min-h-screen">
        <Topbar setIsSidebarOpen={() => setIsSidebarOpen(true)} />
        <main className="flex-1 p-4 lg:p-8">
          <div className="max-w-7xl mx-auto h-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
