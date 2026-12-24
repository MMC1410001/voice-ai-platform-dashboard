import { Clock } from 'lucide-react';
import { useVisitorSession } from '../hooks/useVisitorSession';

interface VisitorTimerProps {
  inline?: boolean;
}

export default function VisitorTimer({ inline = false }: VisitorTimerProps) {
  const { timeRemaining } = useVisitorSession();

  if (timeRemaining === null) return null;

  const isLowTime = timeRemaining < 5 * 60 * 1000; // Less than 5 minutes

  const formatTime = (ms: number) => {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const formattedTime = formatTime(timeRemaining);

  if (inline) {
    // Inline version for header
    return (
      <div className={`px-4 py-2 rounded-lg border flex items-center gap-2 ${
        isLowTime ? 'bg-red-50 border-red-200' : 'bg-blue-50 border-blue-200'
      }`}>
        <Clock className={`w-4 h-4 ${isLowTime ? 'text-red-600' : 'text-blue-600'}`} />
        <span className={`text-sm font-medium ${isLowTime ? 'text-red-700' : 'text-blue-700'}`}>
          {formattedTime}
        </span>
      </div>
    );
  }

  // Fixed position version (legacy, not used)
  return (
    <div className={`fixed top-20 right-4 z-50 px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 ${
      isLowTime ? 'bg-red-100 border border-red-300' : 'bg-blue-100 border border-blue-300'
    }`}>
      <Clock className={`w-4 h-4 ${isLowTime ? 'text-red-600' : 'text-blue-600'}`} />
      <span className={`text-sm font-medium ${isLowTime ? 'text-red-700' : 'text-blue-700'}`}>
        Session: {formattedTime}
      </span>
    </div>
  );
}
