import { memo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUser } from '@fortawesome/free-solid-svg-icons';

// Interfaces
export interface IUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
}

export interface ITicket {
  _id: string;
  title: string;
  description: string;
  status: string;
  category: string;
  orderId?: string;
  otherDetails?: string;
  createdAt: string;
  updatedAt: string;
  user: IUser;
  lastMessageAt?: string;
}

interface IUserTicketCardProps {
  user: IUser;
  latestTicket: ITicket | null;
  isSelected: boolean;
  onClick: () => void;
  formatDate: (dateString: string) => string;
}

// Using memo to prevent unnecessary re-renders
function UserTicketCard({
  user,
  latestTicket,
  isSelected,
  onClick,
  formatDate,
}: IUserTicketCardProps) {
  // Format time ago from timestamp
  const formatTimeAgo = (timestamp: string) => {
    try {
      const parsedDate = /^\d+$/.test(timestamp.trim())
        ? new Date(Number(timestamp))
        : new Date(timestamp);

      if (Number.isNaN(parsedDate.getTime())) {
        return 'unknown time';
      }

      const now = new Date();
      const diffMs = Math.max(0, now.getTime() - parsedDate.getTime());

      // Less than a minute
      if (diffMs < 60000) {
        return 'just now';
      }

      // Less than an hour
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 60) {
        return `${diffMins} ${diffMins === 1 ? 'min' : 'mins'} ago`;
      }

      // Less than a day
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) {
        return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
      }

      // Less than a week
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays < 7) {
        return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
      }

      // Use date format for older messages
      return formatDate(timestamp);
    } catch {
      return 'unknown time';
    }
  };

  return (
    <div
      onClick={onClick}
      className={`flex items-center border-b border-gray-200 dark:border-dark-600 p-3 cursor-pointer ${
        isSelected
          ? 'bg-black text-white dark:bg-dark-900 dark:text-white'
          : 'bg-white text-black dark:bg-dark-950 dark:text-white'
      }`}
    >
      {/* User avatar */}
      <div className="relative me-3 shrink-0">
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-full ${
            isSelected
              ? 'bg-gray-700 text-white'
              : 'bg-gray-200 text-gray-600 dark:bg-dark-600 dark:text-white'
          }`}
          aria-label="User avatar"
        >
          <FontAwesomeIcon icon={faUser} className="h-4 w-4" />
        </span>
      </div>

      {/* User name and ticket info */}
      <div className="min-w-0 flex-1">
        <div className="flex justify-between items-center gap-2">
          <h3
            className={`truncate font-medium text-base ${
              isSelected ? 'text-white' : 'text-black dark:text-white'
            }`}
          >
            {user.name}
          </h3>
          {latestTicket && (
            <span
              className={`shrink-0 text-xs ${
                isSelected ? 'text-gray-300' : 'text-gray-500 dark:text-white'
              }`}
            >
              {formatTimeAgo(latestTicket.lastMessageAt || latestTicket.updatedAt)}
            </span>
          )}
        </div>

        {/* Preview of latest ticket/message */}
        {latestTicket && (
          <p
            className={`text-sm truncate ${
              isSelected ? 'text-gray-300' : 'text-gray-500 dark:text-white'
            }`}
          >
            {latestTicket.title}
          </p>
        )}

        {/* Status badge for latest ticket */}
        {latestTicket && (
          <div className="mt-1">
            <span
              className={`text-xs px-2 py-0.5 rounded-full ${
                isSelected
                  ? 'bg-gray-700 text-white'
                  : latestTicket.status === 'open'
                    ? 'bg-blue-100 text-blue-800'
                    : latestTicket.status === 'inProgress'
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-primary-color text-white'
              }`}
            >
              {latestTicket.status === 'inProgress'
                ? 'In Progress'
                : latestTicket.status.charAt(0).toUpperCase() +
                  latestTicket.status.slice(1)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// Use React.memo to prevent unnecessary re-renders
export default memo(UserTicketCard);