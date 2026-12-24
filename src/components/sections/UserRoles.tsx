import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getUsers, updateUser, deleteUser, createUser, UserResponse, UserUpdate, UserCreate } from '../../services/api';
import { Users, Plus, Edit, Trash2, Search, Filter, X, Save, XCircle, ChevronDown } from 'lucide-react';
import { Agent } from '../../types';

const API_BASE_URL = 'https://api.example.com/api';

export default function UserRoles() {
  const { user: currentUser } = useAuth();
  // Removed logs tab — VisitorLogs moved to separate RolesManagement page
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  type RoleFilterType = 'all' | 'developer' | 'sales' | 'user' | 'visitor' | 'viewer';
  const [roleFilter, setRoleFilter] = useState<RoleFilterType>('all');
  const [editingUser, setEditingUser] = useState<UserResponse | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingUser, setDeletingUser] = useState<UserResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUser, setNewUser] = useState<{ email: string; role: 'developer' | 'sales' | 'user' }>({
    email: '',
    role: 'user',
  });
  const [creating, setCreating] = useState(false);
  const [openAgentDropdown, setOpenAgentDropdown] = useState<string | null>(null);
  // Store refs for each dropdown by user key
  const agentDropdownRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Check if current user can manage users
  const canManageUsers = currentUser?.role === 'developer' || currentUser?.role === 'sales';
  const canDeleteUsers = currentUser?.role === 'developer';

  useEffect(() => {
    if (canManageUsers) {
      fetchUsers();
      fetchAgents();
    }
  }, [canManageUsers]);

  // Close agent dropdown when clicking outside
  useEffect(() => {
    if (!openAgentDropdown) return;

    const handleClickOutside = (event: MouseEvent) => {
      const dropdownEl = agentDropdownRefs.current.get(openAgentDropdown);
      if (dropdownEl && !dropdownEl.contains(event.target as Node)) {
        setOpenAgentDropdown(null);
      }
    };

    // Use setTimeout to avoid immediate closure when opening
    const timeoutId = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 10);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openAgentDropdown]);

  // Helper function to set dropdown ref
  const setDropdownRef = (userKey: string) => (el: HTMLDivElement | null) => {
    if (el) {
      agentDropdownRefs.current.set(userKey, el);
    } else {
      agentDropdownRefs.current.delete(userKey);
    }
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('firebaseToken');
      if (!token) {
        setError('Not authenticated');
        return;
      }
      const usersData = await getUsers(token);
      setUsers(usersData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const fetchAgents = async () => {
    try {
      const token = localStorage.getItem('firebaseToken');
      if (!token) {
        console.error('Not authenticated');
        return;
      }
      const response = await fetch(`${API_BASE_URL}/agents`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      if (response.ok) {
        const agentsData = await response.json();
        setAgents(agentsData);
      }
    } catch (err) {
      console.error('Failed to load agents:', err);
    }
  };

  const handleEdit = (user: UserResponse) => {
    setEditingUser({ ...user });
    setOpenAgentDropdown(null); // Close any open dropdowns when editing a new user
  };

  const handleSave = async () => {
    if (!editingUser) return;

    try {
      setSaving(true);
      const token = localStorage.getItem('firebaseToken');
      if (!token) {
        setError('Not authenticated');
        return;
      }

      const updateData: UserUpdate = {
        name: editingUser.name,
        role: editingUser.role,
        assignedAgents: editingUser.assignedAgents,
      };

      // Use email if userId is not available (for users that haven't authenticated yet)
      const identifier = editingUser.userId || editingUser.email;
      await updateUser(identifier, updateData, token);
      await fetchUsers();
      setEditingUser(null);
      setOpenAgentDropdown(null); // Close dropdown after saving
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingUser) return;

    try {
      setDeleting(true);
      const token = localStorage.getItem('firebaseToken');
      if (!token) {
        setError('Not authenticated');
        return;
      }

      // Use email if userId is not available (for users that haven't authenticated yet)
      const identifier = deletingUser.userId || deletingUser.email;
      await deleteUser(identifier, token);
      
      // If deleting a visitor/viewer, remove their logs
      if (deletingUser.role === 'visitor' || deletingUser.role === 'viewer') {
        const existingLogs = localStorage.getItem('visitorExtensionLogs');
        if (existingLogs) {
          const logs = JSON.parse(existingLogs);
          // Remove all logs for this visitor/viewer
          const filteredLogs = logs.filter((log: { visitorEmail?: string }) => log.visitorEmail !== deletingUser.email);
          localStorage.setItem('visitorExtensionLogs', JSON.stringify(filteredLogs));
        }

        // Also remove any pending requests
        const existingRequests = localStorage.getItem('visitorExtensionRequests');
        if (existingRequests) {
          const requests = JSON.parse(existingRequests);
          const filteredRequests = requests.filter((req: { visitorEmail?: string }) => req.visitorEmail !== deletingUser.email);
          localStorage.setItem('visitorExtensionRequests', JSON.stringify(filteredRequests));
        }
      }
      
      await fetchUsers();
      setShowDeleteModal(false);
      setDeletingUser(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateUser = async () => {
    if (!newUser.email) {
      setError('Please enter an email address');
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newUser.email)) {
      setError('Please enter a valid email address');
      return;
    }

    try {
      setCreating(true);
      setError(null);
      const token = localStorage.getItem('firebaseToken');
      if (!token) {
        setError('Not authenticated');
        return;
      }

      // Extract name from email (part before @) or use email as name
      const emailName = newUser.email.split('@')[0];
      const nameFromEmail = emailName.replace(/[._-]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

      const userData: UserCreate = {
        email: newUser.email,
        name: nameFromEmail, // Use email prefix as name
        role: newUser.role,
        assignedAgents: [], // Ensure no agents are assigned for new users
      };

      await createUser(userData, token);
      
      await fetchUsers();
      setShowAddUserModal(false);
      setNewUser({
        email: '',
        role: 'user',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setCreating(false);
    }
  };

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  if (!canManageUsers) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">You don't have permission to view user roles.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-600">Loading users...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Tab Content (Users) */}
      <>
          {/* Header Actions (no duplicate title) */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
            <div className="hidden sm:block" aria-hidden />
            <button
              onClick={() => {
                setError(null);
                setShowAddUserModal(true);
              }}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors font-medium text-sm sm:text-base"
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
              Add New User
            </button>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-stretch sm:items-center">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 sm:w-5 sm:h-5" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 sm:pl-10 pr-4 py-2 text-sm sm:text-base border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="text-gray-400 w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
          <select
            value={roleFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setRoleFilter(e.target.value as RoleFilterType)}
            className="flex-1 sm:flex-none px-3 sm:px-4 py-2 text-sm sm:text-base border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
          >
            <option value="all">All Roles</option>
            <option value="developer">Developer</option>
            <option value="sales">Sales Team</option>
            <option value="user">User</option>
          </select>
        </div>
      </div>

          {/* Error Message */}
          {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 sm:p-4 flex items-center justify-between gap-3">
          <p className="text-red-600 text-sm sm:text-base flex-1">{error}</p>
          <button onClick={() => setError(null)} className="flex-shrink-0">
            <XCircle className="w-4 h-4 sm:w-5 sm:h-5 text-red-600" />
          </button>
        </div>
      )}

          {/* Users List - Desktop Table / Mobile Cards */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {/* Desktop Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  User
                </th>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Role
                </th>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Assigned Agents
                </th>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 sm:px-6 py-8 text-center text-gray-500">
                    No users found
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const userKey = user.userId || user.email;
                  const editingKey = editingUser?.userId || editingUser?.email;
                  const isEditing = editingKey === userKey;
                  const userData = isEditing ? editingUser! : user;

                  return (
                    <tr key={user.userId || user.email} className="hover:bg-gray-50">
                      <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{userData.name}</div>
                          <div className="text-sm text-gray-500">{userData.email}</div>
                        </div>
                      </td>
                      <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                        {isEditing ? (
                          <select
                            value={userData.role || 'user'}
                            onChange={(e) => {
                              setEditingUser({ 
                                ...userData, 
                                role: e.target.value as 'developer' | 'sales' | 'user' | 'visitor' | 'viewer'
                              });
                            }}
                            className="px-2 py-1 text-xs font-medium rounded border border-gray-300 focus:ring-2 focus:ring-gray-500 focus:border-transparent capitalize"
                          >
                            <option value="user">User</option>
                            {currentUser?.role === 'developer' && (
                              <>
                                <option value="sales">Sales Team</option>
                                <option value="developer">Developer</option>
                              </>
                            )}
                            {(userData.role === 'visitor' || userData.role === 'viewer') && (
                              <>
                                <option value="visitor">Visitor</option>
                                <option value="viewer">Viewer</option>
                              </>
                            )}
                          </select>
                        ) : (
                          <span className={`px-2 py-1 text-xs font-medium rounded-full capitalize ${
                            (userData.role === 'visitor' || userData.role === 'viewer')
                              ? 'bg-orange-100 text-orange-800' 
                              : 'bg-blue-100 text-blue-800'
                          }`}>
                            {userData.role === 'sales' ? 'Sales Team' : userData.role}
                            {(userData.role === 'visitor' || userData.role === 'viewer') && ' (30 min)'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 sm:px-6 py-4">
                        {isEditing ? (
                          userData.role === 'developer' || userData.role === 'sales' ? (
                            <div className="text-sm text-gray-600 font-medium">
                              All agents are assigned
                            </div>
                          ) : (userData.role === 'visitor' || userData.role === 'viewer') ? (
                            <div className="text-sm text-gray-500 italic">
                              View-only access
                            </div>
                          ) : (
                            <div className="relative" ref={setDropdownRef(`desktop-${userData.userId || userData.email}`)}>
                              <button
                                type="button"
                                onClick={() => {
                                  const userKey = `desktop-${userData.userId || userData.email}`;
                                  setOpenAgentDropdown(openAgentDropdown === userKey ? null : userKey);
                                }}
                                className="w-full px-3 py-2 text-left border border-gray-300 rounded-md text-sm bg-white hover:bg-gray-50 focus:ring-2 focus:ring-gray-500 focus:border-transparent flex items-center justify-between"
                              >
                                <span className="text-gray-700">
                                  {userData.assignedAgents && userData.assignedAgents.length > 0
                                    ? `${userData.assignedAgents.length} agent${userData.assignedAgents.length > 1 ? 's' : ''} selected`
                                    : 'Select agents'}
                                </span>
                                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${openAgentDropdown === `desktop-${userData.userId || userData.email}` ? 'rotate-180' : ''}`} />
                              </button>
                              {openAgentDropdown === `desktop-${userData.userId || userData.email}` && (
                                <div 
                                  className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-xl"
                                  onMouseDown={(e) => e.stopPropagation()}
                                >
                                  <div className="py-1" style={{ maxHeight: '320px', overflowY: 'auto' }}>
                                    {agents.map((agent) => {
                                      const isChecked = userData.assignedAgents && userData.assignedAgents.includes(agent.agentId);
                                      return (
                                        <label
                                          key={agent.agentId}
                                          className="flex items-center px-3 py-2 hover:bg-gray-50 cursor-pointer select-none"
                                          onMouseDown={(e) => e.stopPropagation()}
                                        >
                                          <input
                                            type="checkbox"
                                            value={agent.agentId}
                                            checked={isChecked || false}
                                            onChange={(e) => {
                                              const currentAgents = userData.assignedAgents || [];
                                              if (e.target.checked) {
                                                if (!currentAgents.includes(agent.agentId)) {
                                                  setEditingUser({ ...userData, assignedAgents: [...currentAgents, agent.agentId] });
                                                }
                                              } else {
                                                setEditingUser({ ...userData, assignedAgents: currentAgents.filter(id => id !== agent.agentId) });
                                              }
                                            }}
                                            className="mr-2 h-4 w-4 text-gray-600 focus:ring-gray-500 rounded border-gray-300 cursor-pointer"
                                          />
                                          <span className="text-sm text-gray-700">{agent.name}</span>
                                        </label>
                                      );
                                    })}
                                    {agents.length === 0 && (
                                      <div className="px-3 py-2 text-sm text-gray-500">
                                        No agents available
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {userData.role === 'developer' || userData.role === 'sales' ? (
                              <span className="text-sm text-gray-600 font-medium">All Agents Assigned</span>
                            ) : (userData.role === 'visitor' || userData.role === 'viewer') ? (
                              <span className="text-sm text-gray-500 italic">View-only access</span>
                            ) : userData.assignedAgents && userData.assignedAgents.length > 0 ? (
                              userData.assignedAgents.map((agentId) => {
                                const agent = agents.find((a) => a.agentId === agentId);
                                return (
                                  <span
                                    key={agentId}
                                    className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-700"
                                  >
                                    {agent?.name || agentId}
                                  </span>
                                );
                              })
                            ) : (
                              <span className="text-sm text-gray-400">No agents assigned</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm font-medium">
                        {isEditing ? (
                          <div className="flex gap-2">
                            <button
                              onClick={handleSave}
                              disabled={saving}
                              className="text-green-600 hover:text-green-900 disabled:opacity-50"
                            >
                              <Save className="w-5 h-5" />
                            </button>
                            <button
                              onClick={() => {
                                setEditingUser(null);
                                setOpenAgentDropdown(null);
                              }}
                              className="text-gray-600 hover:text-gray-900"
                            >
                              <X className="w-5 h-5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleEdit(user)}
                              className="text-blue-600 hover:text-blue-900"
                            >
                              <Edit className="w-5 h-5" />
                            </button>
                            {canDeleteUsers && (
                              <button
                                onClick={() => {
                                  setDeletingUser(user);
                                  setShowDeleteModal(true);
                                }}
                                className="text-red-600 hover:text-red-900"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="lg:hidden divide-y divide-gray-200">
          {filteredUsers.length === 0 ? (
            <div className="px-4 py-8 text-center text-gray-500">
              No users found
            </div>
          ) : (
            filteredUsers.map((user) => {
              const userKey = user.userId || user.email;
              const editingKey = editingUser?.userId || editingUser?.email;
              const isEditing = editingKey === userKey;
              const userData = isEditing ? editingUser! : user;

              return (
                <div key={user.userId || user.email} className="p-4 hover:bg-gray-50">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 mb-1">{userData.name}</div>
                      <div className="text-xs sm:text-sm text-gray-500 break-words">{userData.email}</div>
                    </div>
                    <div className="flex gap-2 ml-3 flex-shrink-0">
                      {isEditing ? (
                        <>
                          <button
                            onClick={handleSave}
                            disabled={saving}
                            className="text-green-600 hover:text-green-900 disabled:opacity-50"
                          >
                            <Save className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingUser(null);
                              setOpenAgentDropdown(null);
                            }}
                            className="text-gray-600 hover:text-gray-900"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => handleEdit(user)}
                            className="text-blue-600 hover:text-blue-900"
                          >
                            <Edit className="w-5 h-5" />
                          </button>
                          {canDeleteUsers && (
                            <button
                              onClick={() => {
                                setDeletingUser(user);
                                setShowDeleteModal(true);
                              }}
                              className="text-red-600 hover:text-red-900"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div>
                      <span className="text-xs text-gray-500">Role:</span>
                      <div className="mt-1">
                        {isEditing ? (
                          <select
                            value={userData.role || 'user'}
                            onChange={(e) => {
                              setEditingUser({ 
                                ...userData, 
                                role: e.target.value as 'developer' | 'sales' | 'user' | 'visitor' | 'viewer'
                              });
                            }}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent capitalize"
                          >
                            <option value="user">User</option>
                            {currentUser?.role === 'developer' && (
                              <>
                                <option value="sales">Sales Team</option>
                                <option value="developer">Developer</option>
                              </>
                            )}
                            {(userData.role === 'visitor' || userData.role === 'viewer') && (
                              <>
                                <option value="visitor">Visitor</option>
                                <option value="viewer">Viewer</option>
                              </>
                            )}
                          </select>
                        ) : (
                          <span className={`inline-block px-2 py-1 text-xs font-medium rounded-full capitalize ${
                            (userData.role === 'visitor' || userData.role === 'viewer')
                              ? 'bg-orange-100 text-orange-800' 
                              : 'bg-blue-100 text-blue-800'
                          }`}>
                            {userData.role === 'sales' ? 'Sales Team' : userData.role}
                            {(userData.role === 'visitor' || userData.role === 'viewer') && ' (30 min)'}
                          </span>
                        )}
                      </div>
                    </div>
                    
                    <div>
                      <span className="text-xs text-gray-500">Assigned Agents:</span>
                      <div className="mt-1">
                        {isEditing ? (
                          userData.role === 'developer' || userData.role === 'sales' ? (
                            <div className="text-sm text-gray-600 font-medium">
                              All agents are assigned
                            </div>
                          ) : (userData.role === 'visitor' || userData.role === 'viewer') ? (
                            <div className="text-sm text-gray-500 italic">
                              View-only access
                            </div>
                          ) : (
                            <div className="relative" ref={setDropdownRef(`mobile-${userData.userId || userData.email}`)}>
                              <button
                                type="button"
                                onClick={() => {
                                  const userKey = `mobile-${userData.userId || userData.email}`;
                                  setOpenAgentDropdown(openAgentDropdown === userKey ? null : userKey);
                                }}
                                className="w-full px-3 py-2 text-left border border-gray-300 rounded-md text-sm bg-white hover:bg-gray-50 focus:ring-2 focus:ring-gray-500 focus:border-transparent flex items-center justify-between"
                              >
                                <span className="text-gray-700">
                                  {userData.assignedAgents && userData.assignedAgents.length > 0
                                    ? `${userData.assignedAgents.length} agent${userData.assignedAgents.length > 1 ? 's' : ''} selected`
                                    : 'Select agents'}
                                </span>
                                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${openAgentDropdown === `mobile-${userData.userId || userData.email}` ? 'rotate-180' : ''}`} />
                              </button>
                              {openAgentDropdown === `mobile-${userData.userId || userData.email}` && (
                                <div 
                                  className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-xl"
                                  onMouseDown={(e) => e.stopPropagation()}
                                >
                                  <div className="py-1" style={{ maxHeight: '320px', overflowY: 'auto' }}>
                                    {agents.map((agent) => {
                                      const isChecked = userData.assignedAgents && userData.assignedAgents.includes(agent.agentId);
                                      return (
                                        <label
                                          key={agent.agentId}
                                          className="flex items-center px-3 py-2 hover:bg-gray-50 cursor-pointer select-none"
                                          onMouseDown={(e) => e.stopPropagation()}
                                        >
                                          <input
                                            type="checkbox"
                                            value={agent.agentId}
                                            checked={isChecked || false}
                                            onChange={(e) => {
                                              const currentAgents = userData.assignedAgents || [];
                                              if (e.target.checked) {
                                                if (!currentAgents.includes(agent.agentId)) {
                                                  setEditingUser({ ...userData, assignedAgents: [...currentAgents, agent.agentId] });
                                                }
                                              } else {
                                                setEditingUser({ ...userData, assignedAgents: currentAgents.filter(id => id !== agent.agentId) });
                                              }
                                            }}
                                            className="mr-2 h-4 w-4 text-gray-600 focus:ring-gray-500 rounded border-gray-300 cursor-pointer"
                                          />
                                          <span className="text-sm text-gray-700">{agent.name}</span>
                                        </label>
                                      );
                                    })}
                                    {agents.length === 0 && (
                                      <div className="px-3 py-2 text-sm text-gray-500">
                                        No agents available
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        ) : (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {userData.role === 'developer' || userData.role === 'sales' ? (
                              <span className="text-sm text-gray-600 font-medium">All Agents Assigned</span>
                            ) : (userData.role === 'visitor' || userData.role === 'viewer') ? (
                              <span className="text-sm text-gray-500 italic">View-only access</span>
                            ) : userData.assignedAgents && userData.assignedAgents.length > 0 ? (
                              userData.assignedAgents.map((agentId) => {
                                const agent = agents.find((a) => a.agentId === agentId);
                                return (
                                  <span
                                    key={agentId}
                                    className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-700"
                                  >
                                    {agent?.name || agentId}
                                  </span>
                                );
                              })
                            ) : (
                              <span className="text-sm text-gray-400">No agents assigned</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

          {/* Add User Modal */}
          {showAddUserModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-lg p-4 sm:p-6 max-w-md w-full max-h-[95vh] sm:max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base sm:text-lg font-bold text-gray-900">Add New User</h3>
              <button
                onClick={() => {
                  setShowAddUserModal(false);
                  setNewUser({
                    email: '',
                    role: 'user',
                  });
                  setError(null);
                }}
                className="text-gray-400 hover:text-gray-600 flex-shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                  placeholder="Enter user email"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Role <span className="text-red-500">*</span>
                </label>
                <select
                  value={newUser.role}
                  onChange={(e) =>
                    setNewUser({
                      ...newUser,
                      role: e.target.value as 'developer' | 'sales' | 'user',
                    })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                >
                  <option value="user">User</option>
                  {currentUser?.role === 'developer' && (
                    <>
                      <option value="sales">Sales Team</option>
                      <option value="developer">Developer</option>
                    </>
                  )}
                </select>
              </div>
            </div>
            {error && (
              <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-3 flex items-center justify-between">
                <p className="text-red-600 text-sm">{error}</p>
                <button onClick={() => setError(null)}>
                  <XCircle className="w-4 h-4 text-red-600" />
                </button>
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-3 justify-end mt-6">
              <button
                onClick={() => {
                  setShowAddUserModal(false);
                  setNewUser({
                    email: '',
                    role: 'user',
                  });
                  setError(null);
                }}
                disabled={creating}
                className="w-full sm:w-auto px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 text-sm sm:text-base"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateUser}
                disabled={creating}
                className="w-full sm:w-auto px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 disabled:opacity-50 text-sm sm:text-base"
              >
                {creating ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </div>
        </div>
      )}

          {/* Delete Confirmation Modal */}
          {showDeleteModal && deletingUser && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2 sm:p-4">
              <div className="bg-white rounded-lg p-4 sm:p-6 max-w-md w-full">
                <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-3 sm:mb-4">Delete User</h3>
                <p className="text-sm sm:text-base text-gray-600 mb-4 sm:mb-6">
                  Are you sure you want to delete <strong>{deletingUser.name}</strong>? This action cannot be undone.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-end">
                  <button
                    onClick={() => {
                      setShowDeleteModal(false);
                      setDeletingUser(null);
                    }}
                    disabled={deleting}
                    className="w-full sm:w-auto px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 text-sm sm:text-base"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    className="w-full sm:w-auto px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 text-sm sm:text-base"
                  >
                    {deleting ? 'Deleting...' : 'Delete'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
    </div>
  );
}

