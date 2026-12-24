import { Eye } from 'lucide-react';

export default function VisitorBanner() {
  return (
    <div className="bg-orange-50 border-l-4 border-orange-400 p-3 mb-4">
      <div className="flex items-center">
        <Eye className="w-5 h-5 text-orange-600 mr-3" />
        <div>
          <p className="text-sm font-medium text-orange-800">
            You are in view-only mode
          </p>
          <p className="text-xs text-orange-700 mt-0.5">
            You can browse and view content, but cannot make any changes. Contact user@example.com for full access.
          </p>
        </div>
      </div>
    </div>
  );
}
