'use client';

import React, { memo } from 'react';
import { Card } from 'primereact/card';
import { Avatar } from 'primereact/avatar';
import { IUserResponse } from '@/lib/utils/interfaces/users.interface';

interface UserCardProps {
  user: IUserResponse;
}

const UserCard: React.FC<UserCardProps> = ({ user }) => {
  const initial = user.name?.trim().charAt(0).toUpperCase();

  const header = (
    <div className="flex items-center p-4">
      <Avatar
        label={initial || undefined}
        icon={!initial ? 'pi pi-user' : undefined}
        size="xlarge"
        shape="circle"
        className="border shadow-md bg-gray-200 text-gray-700 dark:bg-dark-600 dark:border-dark-500 dark:text-white"
      />
      <div className="ms-4">
        <h1 className="text-xl font-bold dark:text-white">{user.name}</h1>
        <p className="text-gray-600 dark:text-white">{user.email}</p>
        <p className="text-gray-600 dark:text-white" dir="ltr">
          {user.phone}
        </p>
      </div>
    </div>
  );

  return (
    <Card
      header={header}
      className="shadow-sm border dark:border-dark-600 rounded-xl"
    />
  );
};

export default memo(UserCard);