import React, { ReactNode, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, 
  MessageSquare, 
  Settings as SettingsIcon, 
  Bot, 
  LogOut,
  User,
  ChevronDown,
  ChevronRight,
  Users,
  Shield,
  Clock,
  Menu,
  X
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useAppSelector } from '../store/hooks';
import VisitorTimer from './VisitorTimer';

interface LayoutProps {
  children: ReactNode;
  activeSection: string;
  onSectionChange: (section: string) => void;
}

export default function Layout({ children, activeSection, onSectionChange }: LayoutProps) {
  const { user, logout } = useAuth();
  const { filteredData: { totalUsageMinutes } } = useAppSelector((state) => state.callData);
  const [systemUsageMinutes, setSystemUsageMinutes] = React.useState<number | null>(null);
  const [expandedSections, setExpandedSections] = React.useState<string[]>(['sessions']);
  const [imageError, setImageError] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);

  // Fetch system-wide usage for developers/sales
  React.useEffect(() => {
    const fetchSystemUsage = async () => {
      if (user && (user.role === 'developer' || user.role === 'sales')) {
        try {
          const token = localStorage.getItem('firebaseToken');
          if (token) {
            const { getGroupedSessions } = await import('../services/api');
            const data = await getGroupedSessions(token, 1); // Only need metadata, not all sessions
            if (data.total_usage_minutes !== undefined) {
              setSystemUsageMinutes(data.total_usage_minutes);
            }
          }
        } catch (err) {
          // Silently fail for system usage - don't show error in header
          // The Sessions page will show errors if needed
          console.warn('Could not fetch system usage:', err);
        }
      }
    };

    fetchSystemUsage();
    // Refresh every 5 minutes
    const interval = setInterval(fetchSystemUsage, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [user]);

  const menuSections = [
    {
      id: 'sessions',
      label: 'Sessions',
      icon: MessageSquare,
      items: [
        { id: 'sessions-dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'sessions-grouped', label: 'Session Groups', icon: MessageSquare },
        { id: 'sessions-recent', label: 'Recent Conversations', icon: MessageSquare },
      ]
    },
    {
      id: 'role-management',
      label: 'Role Management',
      icon: Shield,
      items: [
        { id: 'user-roles', label: 'User Roles', icon: Users },
        { id: 'viewer-logs', label: 'Viewer Logs', icon: Clock },
      ]
    },
  ];

  const standaloneItems = [
    { id: 'agents', label: 'Agents', icon: Bot, roles: ['developer', 'sales', 'user'] },
  ];

  // Filter standalone items based on user role
  const visibleStandaloneItems = standaloneItems.filter(item => 
    user?.role && item.roles.includes(user.role)
  );
  
  // Hide role management entirely if user lacks permission
  const visibleMenuSections = menuSections.filter(section => {
    if (section.id === 'sessions') {
      // Backend blocks viewer/visitor roles from `/api/sessions`.
      return user?.role !== 'viewer' && user?.role !== 'visitor';
    }
    if (section.id === 'role-management') {
      return user && (user.role === 'developer' || user.role === 'sales');
    }
    return true;
  });

  // Auto-expand role management section if user-roles or viewer-logs is active
  React.useEffect(() => {
    if ((activeSection === 'user-roles' || activeSection === 'viewer-logs') && !expandedSections.includes('role-management')) {
      setExpandedSections(prev => [...prev, 'role-management']);
    }
  }, [activeSection, expandedSections]);

  // Reset image error when user changes
  React.useEffect(() => {
    setImageError(false);
  }, [user?.photoURL]);

  // Close mobile menu when section changes
  React.useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [activeSection]);

  // Close mobile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (sidebarRef.current && !sidebarRef.current.contains(event.target as Node)) {
        // Only close if clicking outside and menu is open on mobile
        if (isMobileMenuOpen && window.innerWidth < 1024) {
          setIsMobileMenuOpen(false);
        }
      }
    };

    if (isMobileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      // Prevent body scroll when mobile menu is open
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  const toggleSection = (sectionId: string) => {
    setExpandedSections(prev => 
      prev.includes(sectionId) 
        ? prev.filter(id => id !== sectionId)
        : [...prev, sectionId]
    );
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Mobile Menu Backdrop */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div 
        ref={sidebarRef}
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white shadow-sm border-r border-gray-200 transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } flex flex-col h-full`}
      >
        <div className="p-6 border-b border-gray-200">
          <div className="items-center space-x-3">
            
              <img src="/AcmevoiceLogo.png" alt="" className="h-15 w-full object-cover" />
              <p className="text-md text-gray-500 text-left font-bold">Admin Panel</p>
          </div>
        </div>

        <nav className="p-4">
          <div className="space-y-1">
            {/* Home Section - COMMENTED OUT - Users now redirect to Agents directly */}
            {/* {menuSections.filter(section => section.id === 'home').map((section) => {
              const SectionIcon = section.icon;
              const isExpanded = expandedSections.includes(section.id);
              
              return (
                <div key={section.id}>
                  <button
                    onClick={() => toggleSection(section.id)}
                    className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-md transition-colors"
                  >
                    <div className="flex items-center space-x-2">
                      <SectionIcon className="w-4 h-4" />
                      <span>{section.label}</span>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>
                  
                  {isExpanded && (
                    <div className="ml-6 mt-1 space-y-1">
                      {section.items.map((item) => {
                        const ItemIcon = item.icon;
                        return (
                          <button
                            key={item.id}
                            onClick={() => onSectionChange(item.id)}
                            className={`w-full flex items-center space-x-2 px-3 py-2 text-sm rounded-md text-left transition-colors ${
                              activeSection === item.id
                                ? 'bg-gray-100 text-gray-900 font-medium'
                                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                            }`}
                          >
                            <ItemIcon className="w-4 h-4" />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })} */}
            
            {/* Standalone Items (Agents) - put at top */}
            {visibleStandaloneItems.map((item) => {
              const ItemIcon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => onSectionChange(item.id)}
                  className={`w-full flex items-center space-x-2 px-3 py-2 text-sm rounded-md text-left transition-colors ${
                    activeSection === item.id
                      ? 'bg-gray-100 text-gray-900 font-medium'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <ItemIcon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {/* Sections (Sessions, Role Management) */}
            {visibleMenuSections.map((section) => {
              const SectionIcon = section.icon;
              const isExpanded = expandedSections.includes(section.id);
              
              return (
                <div key={section.id}>
                  <button
                    onClick={() => toggleSection(section.id)}
                    className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-md transition-colors"
                  >
                    <div className="flex items-center space-x-2">
                      <SectionIcon className="w-4 h-4" />
                      <span>{section.label}</span>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>
                  
                  {isExpanded && (
                    <div className="ml-6 mt-1 space-y-1">
                      {section.items.map((item) => {
                        const ItemIcon = item.icon;
                        return (
                          <button
                            key={item.id}
                            onClick={() => onSectionChange(item.id)}
                            className={`w-full flex items-center space-x-2 px-3 py-2 text-sm rounded-md text-left transition-colors ${
                              activeSection === item.id
                                ? 'bg-gray-100 text-gray-900 font-medium'
                                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                            }`}
                          >
                            <ItemIcon className="w-4 h-4" />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {/* Sidebar Footer - Use flex layout instead of absolute */}
        <div className="mt-auto p-4 border-t border-gray-200">
          {/* Settings above profile */}
          <div className="mb-3">
            <button
              onClick={() => onSectionChange('settings')}
              className={`w-full flex items-center space-x-2 px-3 py-2 text-sm rounded-md text-left transition-colors ${
                activeSection === 'settings'
                  ? 'bg-gray-100 text-gray-900 font-medium'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <SettingsIcon className="w-4 h-4" />
              <span>Settings</span>
            </button>
          </div>
          <div className="flex items-center space-x-3 mb-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden bg-gray-300">
              {user?.photoURL && !imageError ? (
                <img 
                  src={user.photoURL} 
                  alt={user.name || 'User'} 
                  className="w-full h-full object-cover"
                  onError={() => setImageError(true)}
                />
              ) : (
                <User className="w-4 h-4 text-gray-600" />
              )}
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm text-gray-900">{user?.name}</p>
              <p className="text-xs text-gray-500 capitalize">{user?.role || (user?.plan ? `${user.plan} Plan` : '')}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center space-x-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-md transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden lg:ml-0">
        <header className="bg-white border-b border-gray-200 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
            <div className="flex items-center gap-3">
              {/* Mobile Menu Button */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
                aria-label="Toggle menu"
              >
                {isMobileMenuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900 capitalize">
                  {activeSection === 'user-roles' ? 'User Roles' : activeSection.replace(/-/g, ' ')}
                </h2>
                <p className="text-sm sm:text-base text-gray-600 mt-1">
                  {activeSection === 'user-roles' 
                    ? 'Manage users, roles, and permissions'
                    : 'Manage your AI voice agent operations'}
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:space-x-4 sm:gap-0">
              {user?.role === 'visitor' || user?.role === 'viewer' ? (
                <>
                  <div className="px-3 sm:px-4 py-2 bg-orange-50 border border-orange-200 rounded-lg">
                    <p className="text-xs sm:text-sm font-medium text-orange-700">View-Only Access</p>
                  </div>
                  <VisitorTimer inline={true} />
                </>
              ) : (
                <>
                  {user?.role === 'developer' || user?.role === 'sales' ? (
                    <div className="text-left sm:text-right">
                      <p className="text-xs sm:text-sm text-gray-500">System Usage</p>
                      <p className="font-semibold text-base sm:text-lg text-gray-900">
                        {systemUsageMinutes !== null ? systemUsageMinutes.toLocaleString() : '...'} mins used
                      </p>
                    </div>
                  ) : (
                    <div className="text-left sm:text-right">
                      <p className="text-xs sm:text-sm text-gray-500">Minutes Remaining</p>
                      <p className="font-semibold text-base sm:text-lg text-green-600">
                        {Math.max(0, (user?.monthlyLimit || 2000) - totalUsageMinutes).toLocaleString()}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
