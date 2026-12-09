import { memo } from 'react';
import { faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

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

function parseTimestamp(timestamp: string): Date | null {
  const trimmed = timestamp?.trim();
  if (!trimmed) return null;

  const parsedDate = /^\d+$/.test(trimmed)
    ? new Date(Number(trimmed))
    : new Date(trimmed);

  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

// Using memo to prevent unnecessary re-renders
function UserTicketCard({
  user,
  latestTicket,
  isSelected,
  onClick,
  formatDate,
}: IUserTicketCardProps) {
  const formatTimeAgo = (timestamp: string) => {
    try {
      const date = parseTimestamp(timestamp);
      if (!date) return 'unknown time';

      const diffMs = Math.max(0, Date.now() - date.getTime());

      if (diffMs < 60000) {
        return 'just now';
      }

      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 60) {
        return `${diffMins} ${diffMins === 1 ? 'min' : 'mins'} ago`;
      }

      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) {
        return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
      }

      const diffDays = Math.floor(diffHours / 24);
      if (diffDays < 7) {
        return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
      }

      return formatDate(timestamp);
    } catch {
      return 'unknown time';
    }
  };

  const initial = user?.name?.trim()?.charAt(0).toUpperCase();
  const statusLabel = latestTicket
    ? latestTicket.status === 'inProgress'
      ? 'In Progress'
      : latestTicket.status.charAt(0).toUpperCase() +
        latestTicket.status.slice(1)
    : '';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={`flex items-center border-b border-gray-200 dark:border-dark-600 p-3 cursor-pointer transition-colors ${
        isSelected
          ? 'bg-black text-white dark:bg-dark-900 dark:text-white'
          : 'bg-white text-black hover:bg-gray-50 dark:bg-dark-950 dark:text-white dark:hover:bg-dark-900'
      }`}
    >
      {/* User avatar */}
      <div className="relative me-3 flex-shrink-0">
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-full font-semibold ${
            isSelected
              ? 'bg-gray-700 text-white'
              : 'bg-gray-200 text-gray-700 dark:bg-dark-600 dark:text-white'
          }`}
          aria-label="User avatar"
        >
          {initial || <FontAwesomeIcon icon={faUser} className="h-4 w-4" />}
        </span>
      </div>

      {/* User name and ticket info */}
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center gap-2">
          <h3
            className={`font-medium text-base truncate ${
              isSelected ? 'text-white' : 'text-black dark:text-white'
            }`}
          >
            {user?.name}
          </h3>
          {latestTicket && (
            <span
              className={`text-xs shrink-0 ${
                isSelected ? 'text-gray-300' : 'text-gray-500 dark:text-gray-300'
              }`}
            >
              {formatTimeAgo(
                latestTicket.lastMessageAt || latestTicket.updatedAt
              )}
            </span>
          )}
        </div>

        {/* Preview of latest ticket/message */}
        {latestTicket && (
          <p
            className={`text-sm truncate ${
              isSelected ? 'text-gray-300' : 'text-gray-500 dark:text-gray-300'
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
              {statusLabel}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// Use React.memo to prevent unnecessary re-renders
export default memo(UserTicketCard);