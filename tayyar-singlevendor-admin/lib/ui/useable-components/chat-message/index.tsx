import { memo } from 'react';
import Image from 'next/image';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUser } from '@fortawesome/free-solid-svg-icons';

// Interface
export interface IMessage {
  id: number;
  text: string;
  time: string;
  sender: 'user' | 'admin';
  avatar?: string;
  isRead?: boolean;
  ticketId: number;
}

export interface IChatMessageProps {
  message: IMessage;
  isAdmin?: boolean;
}

function ChatMessage({ message, isAdmin = false }: IChatMessageProps) {
  return (
    <div className={`flex ${isAdmin ? 'justify-end' : 'justify-start'} mb-4`}>
      {!isAdmin && (
        <div className="me-2 flex-shrink-0">
          {message.avatar ? (
            <Image
              width={36}
              height={36}
              src={message.avatar}
              alt="User avatar"
              className="h-9 w-9 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-200 text-gray-600 dark:bg-dark-600 dark:text-white">
              <FontAwesomeIcon icon={faUser} className="h-4 w-4" />
            </span>
          )}
        </div>
      )}

      <div
        className={`max-w-[70%] px-4 py-2 rounded-lg ${
          isAdmin
            ? 'bg-primary-dark text-white rounded-tr-none'
            : 'bg-gray-100 text-gray-800 dark:bg-dark-600 dark:text-white rounded-tl-none'
        }`}
      >
        <p className="text-sm">{message.text}</p>
        <div className="text-xs mt-1 text-end">{message.time}</div>
      </div>

      {isAdmin && (
        <div className="ms-2 flex-shrink-0">
          <Image
            width={36}
            height={36}
            src="/favicon.png"
            alt="Support avatar"
            className="h-9 w-9 rounded-full bg-primary-dark p-1 object-cover"
          />
        </div>
      )}
    </div>
  );
}

export default memo(ChatMessage);