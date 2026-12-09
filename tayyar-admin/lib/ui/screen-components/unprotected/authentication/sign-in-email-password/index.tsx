'use client';

// Core
import { useContext } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Form, Formik } from 'formik';
import { ApolloError, useMutation } from '@apollo/client';

// PrimeReact
import { Card } from 'primereact/card';

// Icons
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowUpRightFromSquare,
  faEnvelope,
} from '@fortawesome/free-solid-svg-icons';

// Interface
import { ISignInForm } from '@/lib/utils/interfaces/forms';

// Components
import CustomButton from '@/lib/ui/useable-components/button';
import CustomIconTextField from '@/lib/ui/useable-components/input-icon-field';
import CustomPasswordTextField from '@/lib/ui/useable-components/password-input-field';

// Constants & Schema
import { APP_NAME, SignInErrors } from '@/lib/utils/constants';
import { DEFAULT_ROUTES } from '@/lib/utils/constants/routes';
import { SignInSchema } from '@/lib/utils/schema';

// Methods & Hooks
import { onErrorMessageMatcher } from '@/lib/utils/methods/error';
import { onUseLocalStorage } from '@/lib/utils/methods';
import { setAuthTokens } from '@/lib/utils/methods/auth';
import { useUserContext } from '@/lib/hooks/useUser';

// GraphQL & Context
import { OWNER_LOGIN } from '@/lib/api/graphql';
import { ToastContext } from '@/lib/context/global/toast.context';

const initialValues: ISignInForm = {
  email: '',
  password: '',
};

function getSafeExternalUrl(rawUrl: string | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return null;
}

const singleVendorAdminUrl = getSafeExternalUrl(
  process.env.NEXT_PUBLIC_SINGLE_VENDOR_ADMIN_URL
);

export default function LoginEmailPasswordMain() {
  // Context
  const { showToast } = useContext(ToastContext);

  // Hooks
  const t = useTranslations();
  const currentLocale = useLocale();
  const isArabic = currentLocale === 'ar';
  const router = useRouter();
  const { refreshUserSession } = useUserContext();

  // API
  const [onLogin, { loading }] = useMutation(OWNER_LOGIN);

  // Handler
  const onSubmitHandler = async (data: ISignInForm) => {
    const loginTitle = t('Login');
    try {
      const response = await onLogin({
        variables: {
          email: data.email.trim(),
          password: data.password,
        },
      });

      const ownerLogin = response.data?.ownerLogin;
      if (!ownerLogin) {
        showToast({
          type: 'error',
          title: loginTitle,
          message: isArabic
            ? 'تعذر تحميل بيانات الجلسة. حاول مرة أخرى.'
            : 'Unable to load session. Please try again.',
        });
        return;
      }

      onUseLocalStorage('save', `user-${APP_NAME}`, JSON.stringify(ownerLogin));
      setAuthTokens({
        userId: ownerLogin.userId,
        token: ownerLogin.token,
        tokenExpiration: ownerLogin.tokenExpiration,
        refreshToken: ownerLogin.refreshToken,
        refreshTokenExpiration: ownerLogin.refreshTokenExpiration,
        userType: ownerLogin.userType,
      });

      const verifiedUser = await refreshUserSession(ownerLogin);
      if (!verifiedUser) {
        showToast({
          type: 'error',
          title: loginTitle,
          message: isArabic
            ? 'تعذر التحقق من الجلسة. حاول مرة أخرى.'
            : 'Unable to verify your session. Please try again.',
        });
        return;
      }

      const targetRoute = DEFAULT_ROUTES[verifiedUser.userType] ?? '/home';
      router.replace(targetRoute);

      showToast({
        type: 'success',
        title: loginTitle,
        message: isArabic
          ? 'تم تسجيل الدخول بنجاح.'
          : 'User has been logged in successfully.',
      });
    } catch (err) {
      const apolloError = err as ApolloError;
      const errorMessage =
        apolloError?.graphQLErrors?.[0]?.message ||
        apolloError?.networkError?.message ||
        (isArabic
          ? 'فشل تسجيل الدخول. تأكد من تشغيل السيرفر وصحة البيانات.'
          : 'Login failed. Please check your credentials and server connection.');

      showToast({
        type: 'error',
        title: loginTitle,
        message: errorMessage,
      });
    }
  };

  const singleVendorLabel = isArabic
    ? 'لوحة التاجر الواحد'
    : 'Single Vendor Admin';

  return (
    <div className="flex h-full w-screen items-center justify-center bg-white px-4 dark:bg-dark-950">
      <div className="w-full max-w-md">
        <Card className="border dark:border-dark-600 dark:bg-dark-900">
          <div className="flex flex-col gap-2">
            <div className="mb-2 flex flex-col items-center gap-y-2 p-2">
              <span className="font-inter text-center text-3xl font-semibold dark:text-white">
                {isArabic ? 'تسجيل الدخول إلى حسابك' : 'Login to your account'}
              </span>
              <span className="font-inter text-center text-base font-normal text-[#667085] dark:bg-dark-900 dark:text-gray-300">
                {t('Welcome back! Please enter your details')}
              </span>
            </div>

            {singleVendorAdminUrl && (
              <a
                href={singleVendorAdminUrl}
                target={
                  singleVendorAdminUrl.startsWith('http') ? '_blank' : undefined
                }
                rel={
                  singleVendorAdminUrl.startsWith('http')
                    ? 'noopener noreferrer'
                    : undefined
                }
                className="mb-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-gray-200 px-3 text-sm font-medium text-gray-700 transition-colors hover:border-primary-color hover:bg-secondary-color hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-color focus-visible:ring-offset-2 dark:border-dark-600 dark:text-white dark:hover:border-primary-color dark:hover:bg-dark-600"
                aria-label={singleVendorLabel}
                title={singleVendorLabel}
              >
                <FontAwesomeIcon
                  icon={faArrowUpRightFromSquare}
                  className="h-3.5 w-3.5"
                />
                <span>{singleVendorLabel}</span>
              </a>
            )}

            <div>
              <Formik
                initialValues={initialValues}
                validationSchema={SignInSchema}
                onSubmit={onSubmitHandler}
                validateOnChange={false}
              >
                {({ values, errors, handleChange }) => (
                  <Form>
                    <div className="mb-2">
                      <CustomIconTextField
                        placeholder={t('Email')}
                        name="email"
                        type="email"
                        maxLength={100}
                        value={values.email}
                        iconProperties={{
                          icon: faEnvelope,
                          position: 'right',
                          style: {
                            marginTop: '-10px',
                          },
                        }}
                        showLabel={false}
                        onChange={handleChange}
                        style={{
                          borderColor: onErrorMessageMatcher(
                            'email',
                            errors?.email,
                            SignInErrors
                          )
                            ? 'red'
                            : '',
                        }}
                      />
                    </div>

                    <div className="mb-3">
                      <CustomPasswordTextField
                        className="h-[2.4rem] w-full"
                        placeholder={t('Password')}
                        name="password"
                        maxLength={64}
                        showLabel={false}
                        value={values.password}
                        onChange={handleChange}
                        feedback={false}
                        style={{
                          borderColor: onErrorMessageMatcher(
                            'password',
                            errors?.password,
                            SignInErrors
                          )
                            ? 'red'
                            : '',
                        }}
                      />
                    </div>

                    <CustomButton
                      className="hover-border-black h-10 w-full border border-black dark:border-dark-600 bg-[#18181B] px-6 text-white hover:bg-white hover:text-black"
                      label={t('Login')}
                      type="submit"
                      loading={loading}
                    />
                  </Form>
                )}
              </Formik>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}