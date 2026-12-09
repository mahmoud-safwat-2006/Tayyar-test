'use client';

import React, { memo } from 'react';
import { Card } from 'primereact/card';
import { Avatar } from 'primereact/avatar';
import { IUserResponse } from '@/lib/utils/interfaces/users.interface';

interface UserCardProps {
  user: IUserResponse;
}

const UserCard: React.FC<UserCardProps> = ({ user }) => {
  const initial = user?.name?.trim()?.charAt(0).toUpperCase();

  const header = (
    <div className="flex items-center p-4">
      <Avatar
        label={initial || undefined}
        icon={!initial ? 'pi pi-user' : undefined}
        size="xlarge"
        shape="circle"
        className="border shadow-md bg-primary-color text-white dark:border-dark-600"
      />
      <div className="ms-4 min-w-0">
        <h1 className="text-xl font-bold truncate dark:text-white">
          {user?.name}
        </h1>
        <p className="text-gray-600 truncate dark:text-gray-300">
          {user?.email}
        </p>
        <p className="text-gray-600 truncate dark:text-gray-300">
          {user?.phone}
        </p>
      </div>
    </div>
  );

  return (
    <Card
      header={header}
      className="shadow-sm border rounded-xl dark:bg-dark-950 dark:border-dark-600"
    />
  );
};

export default memo(UserCard);