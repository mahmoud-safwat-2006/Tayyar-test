'use client';

// Interfaces
import { IPhoneTextFieldProps } from '@/lib/utils/interfaces';
import { PhoneInput } from 'react-international-phone';
import 'react-international-phone/style.css';

// Components & Skeletons
import InputSkeleton from '../custom-skeletons/inputfield.skeleton';

export default function CustomPhoneTextField({
  className = '',
  style,
  showLabel,
  placeholder = '',
  isLoading = false,
  value,
  onChange,
}: IPhoneTextFieldProps) {
  const handlePhoneInputChange = (phone: string) => {
    onChange?.(phone);
  };

  return !isLoading ? (
    <div className="relative flex w-full flex-col justify-center gap-y-1">
      {showLabel && (
        <label
          htmlFor="phone"
          className="text-sm font-[500] text-[#09090B] dark:text-white"
        >
          {placeholder}
        </label>
      )}
      <div
        dir="ltr"
        style={style}
        className={`flex items-center ${className} ${
          style?.borderColor === 'red' ? 'phone-error' : ''
        }`}
      >
        <PhoneInput
          defaultCountry="eg"
          value={value ?? ''}
          onChange={handlePhoneInputChange}
          style={{ width: '100%' }}
          inputStyle={{
            width: '100%',
            borderRadius: '0 5px 5px 0',
            height: '40px',
            borderColor: style?.borderColor || '',
          }}
        />
      </div>
    </div>
  ) : (
    <InputSkeleton />
  );
}