import { useEffect, useState } from 'react';
import { Clock, Settings as SettingsIcon, TrendingUp } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useAppSelector } from '../../store/hooks';
import { getGroupedSessions } from '../../services/api';

export default function Settings() {
  const { user } = useAuth();
  const { filteredData: { totalUsageMinutes }, loading } = useAppSelector((state) => state.callData);
  const [systemUsageMinutes, setSystemUsageMinutes] = useState<number | null>(null);
  const [systemUsageLoading, setSystemUsageLoading] = useState(false);

  // Fetch system-wide usage for developers/sales
  useEffect(() => {
    const fetchSystemUsage = async () => {
      if (user && (user.role === 'developer' || user.role === 'sales')) {
        try {
          setSystemUsageLoading(true);
          const token = localStorage.getItem('firebaseToken');
          if (token) {
            const data = await getGroupedSessions(token, 1); // Only need metadata
            if (data.total_usage_minutes !== undefined) {
              setSystemUsageMinutes(data.total_usage_minutes);
            }
          }
        } catch (err) {
          console.error('Error fetching system usage:', err);
        } finally {
          setSystemUsageLoading(false);
        }
      }
    };

    fetchSystemUsage();
  }, [user]);

  // Calculate usage based on real data
  const monthlyLimit = user?.monthlyLimit || 2000;
  // For developers/sales, use system-wide usage; for others, use their own usage
  const minutesUsed = (user?.role === 'developer' || user?.role === 'sales') && systemUsageMinutes !== null
    ? systemUsageMinutes
    : totalUsageMinutes;
  const minutesRemaining = Math.max(0, monthlyLimit - minutesUsed);
  const usagePercentage = monthlyLimit > 0 ? (minutesUsed / monthlyLimit) * 100 : 0;

  if (loading || (systemUsageLoading && (user?.role === 'developer' || user?.role === 'sales'))) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading usage data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl w-full space-y-4 sm:space-y-6">
      {/* Usage Summary */}
      <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
        <div className="flex items-center space-x-3 mb-4 sm:mb-6">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Usage Summary</h3>
            <p className="text-xs sm:text-sm text-gray-600">Track your current usage and plan details</p>
          </div>
        </div>

        {(user?.role === 'developer' || user?.role === 'sales') ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mb-4 sm:mb-6">
            <div className="bg-gray-50 p-3 sm:p-4 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm text-gray-600 font-medium">Total System Usage</p>
                  <p className="text-xl sm:text-2xl font-bold text-gray-800">
                    {systemUsageMinutes !== null ? `${systemUsageMinutes.toLocaleString()} mins used` : 'Loading...'}
                  </p>
                </div>
                <Clock className="w-6 h-6 sm:w-8 sm:h-8 text-gray-600 flex-shrink-0 ml-2" />
              </div>
            </div>

            <div className="bg-gray-50 p-3 sm:p-4 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm text-gray-600 font-medium">Current Plan</p>
                  <p className="text-xl sm:text-2xl font-bold text-gray-800 capitalize">
                    {user?.plan || 'N/A'}
                  </p>
                </div>
                <SettingsIcon className="w-6 h-6 sm:w-8 sm:h-8 text-gray-600 flex-shrink-0 ml-2" />
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-4 sm:mb-6">
              <div className="bg-gray-50 p-3 sm:p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm text-gray-600 font-medium">Minutes Remaining</p>
                    <p className="text-xl sm:text-2xl font-bold text-gray-800">
                      {minutesRemaining.toLocaleString()}
                    </p>
                  </div>
                  <Clock className="w-6 h-6 sm:w-8 sm:h-8 text-gray-600 flex-shrink-0 ml-2" />
                </div>
              </div>

              <div className="bg-gray-50 p-3 sm:p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm text-gray-600 font-medium">Monthly Limit</p>
                    <p className="text-xl sm:text-2xl font-bold text-gray-800">
                      {monthlyLimit.toLocaleString()}
                    </p>
                  </div>
                  <TrendingUp className="w-6 h-6 sm:w-8 sm:h-8 text-gray-600 flex-shrink-0 ml-2" />
                </div>
              </div>

              <div className="bg-gray-50 p-3 sm:p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm text-gray-600 font-medium">Current Plan</p>
                    <p className="text-xl sm:text-2xl font-bold text-gray-800 capitalize">
                      {user?.plan || 'N/A'}
                    </p>
                  </div>
                  <SettingsIcon className="w-6 h-6 sm:w-8 sm:h-8 text-gray-600 flex-shrink-0 ml-2" />
                </div>
              </div>

              <div className="bg-gray-50 p-3 sm:p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm text-gray-600 font-medium">Minutes Used</p>
                    <p className="text-xl sm:text-2xl font-bold text-gray-800">
                      {minutesUsed.toLocaleString()}
                    </p>
                  </div>
                  <SettingsIcon className="w-6 h-6 sm:w-8 sm:h-8 text-gray-600 flex-shrink-0 ml-2" />
                </div>
              </div>
            </div>

            {/* Usage Progress Bar */}
            <div className="mb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-0 mb-2">
                <span className="text-xs sm:text-sm font-medium text-gray-700">Monthly Usage</span>
                <span className="text-xs sm:text-sm text-gray-600">
                  {minutesUsed} / {monthlyLimit} minutes used
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-gray-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(usagePercentage, 100)}%` }}
                />
              </div>
            </div>

            <div className="text-xs sm:text-sm text-gray-600">
              {usagePercentage > 80 && (
                <span className="text-gray-800 font-medium">
                  You're running low on minutes!
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}