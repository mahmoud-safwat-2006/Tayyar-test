"use client";

import useToast from "@/lib/hooks/useToast";
import { useTranslations } from "next-intl";
import {
  createContext,
  Dispatch,
  ReactNode,
  SetStateAction,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ApolloError, useLazyQuery, useMutation } from "@apollo/client";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { useRouter } from "next/navigation";

import { useConfig } from "../configuration/configuration.context";
import {
  CREATE_USER,
  EMAIL_EXISTS,
  FORGOT_PASSWORD,
  GET_USER_PROFILE,
  LOGIN,
  PHONE_EXISTS,
  RESET_PASSWORD,
  RESET_PASSWORD_WITH_TOKEN,
  SENT_OTP_TO_EMAIL,
  SENT_OTP_TO_PHONE,
} from "@/lib/api/graphql";
import {
  SINGLE_VENDOR_EMAIL_EXISTS,
  SINGLE_VENDOR_LOGIN,
  SINGLE_VENDOR_PHONE_EXISTS,
  SINGLE_VENDOR_PROFILE,
} from "@/lib/api/graphql/single-vendor";
import {
  IAuthContextProps,
  IAuthFormData,
  ICreateUserArguments,
  ICreateUserData,
  ICreateUserResponse,
  IEmailExistsResponse,
  ILoginProfile,
  ILoginProfileResponse,
  IPhoneExistsResponse,
  ISendOtpToEmailResponse,
  ISendOtpToPhoneResponse,
  IUserLoginArguments,
} from "@/lib/utils/interfaces";
import { onUseLocalStorage } from "@/lib/utils/methods/local-storage";
import {
  getAccessToken,
  hasValidAuthToken,
  invalidateClientSession,
  setAuthTokens,
} from "@/lib/utils/methods/auth";
import { useAppMode } from "@/lib/mode";

const AuthContext = createContext({} as IAuthContextProps);

const SOCIAL_AUTH_MESSAGES = {
  missingToken:
    "Your social sign-in did not return a valid token. Please try again.",
  invalidToken:
    "Your social sign-in token is invalid or expired. Please sign in again.",
  notConfigured:
    "Social login is not configured right now. Please use email and password.",
};

export default function AuthProvider({ children }: { children: ReactNode }) {
  const { isSingleVendor } = useAppMode();
  const [activePanel, setActivePanel] = useState(0);
  const [authToken, setAuthToken] = useState("");
  const [user, setUser] = useState<ILoginProfile | null>(null);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);
  const [otp, setOtp] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [refetchProfileData, setRefetchProfileData] = useState(false);

  const {
    GOOGLE_CLIENT_ID,
    SKIP_EMAIL_VERIFICATION,
    SKIP_MOBILE_VERIFICATION,
    TEST_OTP,
  } = useConfig();
  const { showToast } = useToast();
  const t = useTranslations();
  const router = useRouter();

  const getLoginErrorMessage = useCallback(
    (error: ApolloError, loginType?: string) => {
      const rawMessage =
        error.graphQLErrors?.[0]?.message ||
        error.networkError?.message ||
        error.message ||
        "";
      const normalizedMessage = rawMessage.toLowerCase();

      if (
        normalizedMessage.includes("not configured") ||
        normalizedMessage.includes("not supported") ||
        normalizedMessage.includes("social login is not configured")
      ) {
        return SOCIAL_AUTH_MESSAGES.notConfigured;
      }

      if (
        normalizedMessage.includes("idtoken") ||
        normalizedMessage.includes("identity token") ||
        normalizedMessage.includes("missing token")
      ) {
        return SOCIAL_AUTH_MESSAGES.missingToken;
      }

      if (
        (loginType === "google" || loginType === "apple") &&
        (normalizedMessage.includes("invalid token") ||
          normalizedMessage.includes("expired token") ||
          normalizedMessage.includes("jwt") ||
          normalizedMessage.includes("token"))
      ) {
        return SOCIAL_AUTH_MESSAGES.invalidToken;
      }

      if (
        normalizedMessage.includes("invalid token") ||
        normalizedMessage.includes("expired token")
      ) {
        return SOCIAL_AUTH_MESSAGES.invalidToken;
      }

      return rawMessage || t("invalid_credentials");
    },
    [t]
  );

  const [fetchProfile] = useLazyQuery(
    isSingleVendor ? SINGLE_VENDOR_PROFILE : GET_USER_PROFILE,
    {
      fetchPolicy: "cache-and-network",
    }
  );

  async function onLoginCompleted(data: ILoginProfileResponse) {
    try {
      if (!data?.login?.token) {
        showToast({
          type: "error",
          title: t("login_error"),
          message: t("invalid_credentials"),
        });
        return;
      }

      setUser(data.login);
      setAuthTokens({
        userId: data.login.userId,
        token: data.login.token,
        tokenExpiration: data.login.tokenExpiration,
        userType: "USER",
      });
      setAuthToken(data.login.token);
      await fetchProfile();

      if (!data.login.emailIsVerified) {
        setActivePanel(5);
      } else if (!data.login.phoneIsVerified) {
        setActivePanel(4);
      } else {
        setActivePanel(0);
        setIsAuthModalVisible(false);
        showToast({
          type: "success",
          title: t("login_success"),
          message: t("login_success_message"),
        });
        router.push("/");
      }
    } catch {
      showToast({
        type: "error",
        title: t("login_error"),
        message: t("invalid_credentials"),
      });
    }
  }

  function onLoginError(error: ApolloError) {
    showToast({
      type: "error",
      title: t("login_error"),
      message: getLoginErrorMessage(error),
    });
  }

  const [checkEmailExistsMutation] = useMutation<
    IEmailExistsResponse,
    undefined | { email: string }
  >(isSingleVendor ? SINGLE_VENDOR_EMAIL_EXISTS : EMAIL_EXISTS);

  const [checkPhoneExistsMutation] = useMutation<
    IPhoneExistsResponse,
    undefined | { phone: string }
  >(isSingleVendor ? SINGLE_VENDOR_PHONE_EXISTS : PHONE_EXISTS);

  const [mutateLogin] = useMutation<
    ILoginProfileResponse,
    undefined | IUserLoginArguments
  >(isSingleVendor ? SINGLE_VENDOR_LOGIN : LOGIN, {
    onCompleted: onLoginCompleted,
    onError: onLoginError,
  });

  const [sendOtpToPhone] =
    useMutation<ISendOtpToPhoneResponse>(SENT_OTP_TO_PHONE);
  const [sendOtpToEmail] =
    useMutation<ISendOtpToEmailResponse>(SENT_OTP_TO_EMAIL);
  const [createUser] = useMutation<
    ICreateUserResponse,
    undefined | ICreateUserArguments
  >(CREATE_USER);
  const [mutateForgotPassword] = useMutation<
    { forgotPassword: { result: boolean } },
    undefined | { email: string }
  >(FORGOT_PASSWORD);
  const [mutateResetPassword] = useMutation<
    { resetPassword: { result: boolean } },
    undefined | { password: string; email: string }
  >(RESET_PASSWORD);
  const [mutateResetPasswordWithToken] = useMutation<
    { resetPassword: { result: boolean } },
    undefined | { password: string; email: string; token: string }
  >(RESET_PASSWORD_WITH_TOKEN);

  const checkEmailExists = useCallback(
    async (email: string): Promise<boolean> => {
      try {
        setIsLoading(true);
        const normalizedEmail = email.trim().toLowerCase();
        const emailResponse = await checkEmailExistsMutation({
          variables: { email: normalizedEmail },
        });
        return Boolean(emailResponse.data?.emailExist);
      } catch (err) {
        const error = err as ApolloError;
        showToast({
          type: "error",
          title: t("email_check_error"),
          message: error.cause?.message || t("error_checking_email"),
          duration: 3000,
        });
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [checkEmailExistsMutation, showToast, t]
  );

  const checkPhoneExists = useCallback(
    async (phone: string): Promise<boolean> => {
      try {
        setIsLoading(true);
        const resp = await checkPhoneExistsMutation({
          variables: { phone: phone.trim() },
        });
        return Boolean(resp.data?.phoneExist);
      } catch (err) {
        const error = err as ApolloError;
        showToast({
          type: "error",
          title: t("phone_check_error"),
          message: error.cause?.message || t("error_checking_phone"),
          duration: 3000,
        });
        return true;
      } finally {
        setIsLoading(false);
      }
    },
    [checkPhoneExistsMutation, showToast, t]
  );

  const handlePasswordReset = useCallback(
    async (
      password: string,
      email: string,
      token?: string,
      setFormData?: Dispatch<SetStateAction<IAuthFormData>>
    ) => {
      try {
        setIsLoading(true);
        const normalizedEmail = email.trim().toLowerCase();
        const resetPasswordResponse = token
          ? await mutateResetPasswordWithToken({
              variables: { password, email: normalizedEmail, token },
            })
          : await mutateResetPassword({
              variables: { password, email: normalizedEmail },
            });

        if (resetPasswordResponse?.data?.resetPassword?.result === true) {
          showToast({
            type: "success",
            title: t("password_reset"),
            message: t("password_reset_success"),
          });
          setFormData?.({} as IAuthFormData);
          setActivePanel(0);
        }
      } catch (err) {
        const error = err as ApolloError;
        showToast({
          type: "error",
          title: t("password_reset_error"),
          message: error.cause?.message || t("error_resetting_password"),
          duration: 3000,
        });
      } finally {
        setIsLoading(false);
      }
    },
    [mutateResetPassword, mutateResetPasswordWithToken, showToast, t]
  );

  const handleForgotPassword = useCallback(
    async (email: string) => {
      try {
        setIsLoading(true);
        await mutateForgotPassword({
          variables: { email: email.trim().toLowerCase() },
        });
        showToast({
          type: "success",
          title: t("please_check_your_inbox_message"),
          message: t("reset_password_email_sent_generic_message"),
        });
      } catch (err) {
        const error = err as ApolloError;
        showToast({
          type: "error",
          title: t("password_reset_error"),
          message: error.cause?.message || t("error_resetting_password"),
          duration: 3000,
        });
      } finally {
        setIsLoading(false);
      }
    },
    [mutateForgotPassword, showToast, t]
  );

  const handleUserLogin = useCallback(
    async (userArgs: IUserLoginArguments) => {
      try {
        setIsLoading(true);
        if (
          (userArgs.type === "google" || userArgs.type === "apple") &&
          !userArgs.idToken
        ) {
          showToast({
            type: "error",
            title: t("login_error"),
            message: SOCIAL_AUTH_MESSAGES.missingToken,
          });
          return;
        }

        const userResponse = await mutateLogin({
          variables: { ...userArgs },
        });

        const { data } = userResponse;
        if (data?.login?.token) {
          setAuthTokens({
            userId: data.login.userId,
            token: data.login.token,
            tokenExpiration: data.login.tokenExpiration,
            userType: "USER",
          });
          setAuthToken(data.login.token);
        }

        return data;
      } catch (err) {
        const error = err as ApolloError;
        showToast({
          type: "error",
          title: t("login_error"),
          message: getLoginErrorMessage(error, userArgs.type),
        });
      } finally {
        setIsLoading(false);
        setRefetchProfileData(true);
      }
    },
    [getLoginErrorMessage, mutateLogin, showToast, t]
  );

  const handleCreateUser = useCallback(
    async (userArgs: ICreateUserArguments): Promise<ICreateUserData> => {
      try {
        setIsLoading(true);
        const userData = await createUser({
          variables: {
            ...userArgs,
            email: userArgs.email?.trim().toLowerCase(),
            isPhoneExists: userArgs.isPhoneExists,
          },
        });

        if (userData.data?.createUser && userData.data.createUser.userId) {
          const created = userData.data.createUser;
          setAuthTokens({
            userId: created.userId,
            token: created.token,
            tokenExpiration: created.tokenExpiration,
            userType: "USER",
          });
          setAuthToken(created.token ?? "");
          setUser({
            userId: created.userId,
            email: created.email,
            emailIsVerified: created.emailIsVerified,
            phoneIsVerified: created.phoneIsVerified,
            name: created.name,
            phone: created.phone,
            token: created.token,
            isNewUser: created.isNewUser,
            picture: created.picture,
            userTypeId: created.userTypeId,
          });
          showToast({
            type: "success",
            title: t("create_user_label"),
            message: t("registration_success"),
          });
          return created as ICreateUserData;
        }
        return {} as ICreateUserData;
      } catch {
        showToast({
          type: "error",
          title: t("create_user_label"),
          message: t("phone_number_already_associated_with_different_account"),
          duration: 3000,
        });
        return {} as ICreateUserData;
      } finally {
        setIsLoading(false);
        setRefetchProfileData(true);
      }
    },
    [createUser, showToast, t]
  );

  const sendOtpToEmailAddress = useCallback(
    async (email: string, type?: string) => {
      try {
        setIsLoading(true);
        if (SKIP_EMAIL_VERIFICATION) {
          if (process.env.NODE_ENV !== "production" && TEST_OTP) {
            setOtp(TEST_OTP);
          }
          if (type && type !== "password-recovery") {
            setActivePanel(5);
          }
          return;
        }

        const otpResponse = await sendOtpToEmail({
          variables: { email: email.trim().toLowerCase() },
        });
        if (otpResponse.data?.sendOtpToEmail?.result) {
          if (type && type !== "password-recovery") {
            setActivePanel(3);
          }
          showToast({
            type: "info",
            title: t("email_verification_label"),
            message: t("please_enter_valid_otp_code_message"),
          });
        } else {
          showToast({
            type: "error",
            title: t("error_sending_otp"),
            message: t("error_sending_otp_message"),
            duration: 3000,
          });
        }
      } catch (err) {
        const error = err as ApolloError;
        showToast({
          type: "error",
          title: t("email_otp_error"),
          message: error.cause?.message || t("error_sending_otp_to_email"),
          duration: 3000,
        });
      } finally {
        setIsLoading(false);
      }
    },
    [SKIP_EMAIL_VERIFICATION, TEST_OTP, sendOtpToEmail, showToast, t]
  );

  const sendOtpToPhoneNumber = useCallback(
    async (phone: string) => {
      try {
        setIsLoading(true);
        if (SKIP_MOBILE_VERIFICATION) {
          if (process.env.NODE_ENV !== "production" && TEST_OTP) {
            setOtp(TEST_OTP);
          }
          setActivePanel(6);
          return;
        }

        const normalizedPhone = phone.trim();
        const otpResponse = await sendOtpToPhone({
          variables: { phone: normalizedPhone },
        });

        if (!otpResponse.data?.sendOtpToPhoneNumber?.result) {
          showToast({
            type: "error",
            title: t("error_sending_otp"),
            message: t("error_sending_otp_message"),
            duration: 3000,
          });
          return;
        }

        showToast({
          type: "info",
          title: t("phone_verification_label"),
          message: `${t("otp_sent_phone_verify_number", {
            phone: normalizedPhone,
          })} ${t("please_verify_your_phone_number")}`,
        });
        setActivePanel(6);
      } catch (err) {
        const error = err as ApolloError;
        showToast({
          type: "error",
          title: t("phone_otp_error"),
          message: error.cause?.message || t("error_sending_otp_to_phone"),
          duration: 3000,
        });
      } finally {
        setIsLoading(false);
      }
    },
    [SKIP_MOBILE_VERIFICATION, TEST_OTP, sendOtpToPhone, showToast, t]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (hasValidAuthToken()) {
      const token = getAccessToken();
      if (token) {
        setAuthToken(token);
      }
      return;
    }

    invalidateClientSession();
    setAuthToken("");
  }, []);

  useEffect(() => {
    if (user?.token) {
      onUseLocalStorage("save", "userToken", user.token);
    }
    if (user?.addresses) {
      onUseLocalStorage("save", "userAddress", JSON.stringify(user.addresses));
    }
  }, [user]);

  const contextValue = useMemo(
    () => ({
      authToken,
      setAuthToken,
      user,
      setUser,
      checkEmailExists,
      checkPhoneExists,
      handleUserLogin,
      activePanel,
      setActivePanel,
      isAuthModalVisible,
      setIsAuthModalVisible,
      otp,
      setOtp,
      sendOtpToEmailAddress,
      sendOtpToPhoneNumber,
      handleForgotPassword,
      handleCreateUser,
      setIsLoading,
      isLoading,
      isRegistering,
      setIsRegistering,
      refetchProfileData,
      setRefetchProfileData,
      handlePasswordReset,
    }),
    [
      authToken,
      user,
      checkEmailExists,
      checkPhoneExists,
      handleUserLogin,
      activePanel,
      isAuthModalVisible,
      otp,
      sendOtpToEmailAddress,
      sendOtpToPhoneNumber,
      handleForgotPassword,
      handleCreateUser,
      isLoading,
      isRegistering,
      refetchProfileData,
      handlePasswordReset,
    ]
  );

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID ?? "not_found"}>
      <AuthContext.Provider value={contextValue}>
        {children}
      </AuthContext.Provider>
    </GoogleOAuthProvider>
  );
}

export const useAuth = () => useContext(AuthContext);