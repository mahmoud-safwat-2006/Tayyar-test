"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApolloError, useMutation } from "@apollo/client";
import { useTranslations } from "next-intl";

import { UPDATE_USER } from "@/lib/api/graphql";
import { useAuth } from "@/lib/context/auth/auth.context";
import { useConfig } from "@/lib/context/configuration/configuration.context";
import useToast from "@/lib/hooks/useToast";
import useVerifyOtp from "@/lib/hooks/useVerifyOtp";
import CustomButton from "@/lib/ui/useable-components/button";
import PhoneIcon from "@/lib/utils/assets/svg/phone";
import type {
  IPhoneVerificationProps,
  IUpdateUserPhoneArguments,
  IUpdateUserResponse,
} from "@/lib/utils/interfaces";

export default function PhoneVerification({
  formData,
  phoneOtp,
  setPhoneOtp,
  handleChangePanel,
}: IPhoneVerificationProps) {
  const [userOtp, setUserOtp] = useState<string[]>(Array(6).fill(""));
  const [isResendingOtp, setIsResendingOtp] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const autoSubmittedRef = useRef(false);

  const { SKIP_MOBILE_VERIFICATION, TEST_OTP } = useConfig();
  const isDevAutoFill =
    process.env.NODE_ENV !== "production" &&
    Boolean(SKIP_MOBILE_VERIFICATION) &&
    Boolean(TEST_OTP);

  const t = useTranslations();
  const {
    user,
    setOtp,
    sendOtpToPhoneNumber,
    setIsAuthModalVisible,
    isRegistering,
    setIsRegistering,
    isLoading,
    setIsLoading,
    handleCreateUser,
  } = useAuth();
  const { showToast } = useToast();
  const { verifyOTP, error } = useVerifyOtp();

  const [updateUser] = useMutation<
    IUpdateUserResponse,
    undefined | IUpdateUserPhoneArguments
  >(UPDATE_USER, {
    onError: (mutationError: ApolloError) => {
      showToast({
        type: "error",
        title: t("update_phone_name_update_error_title"),
        message:
          mutationError.cause?.message || t("update_phone_name_update_error_msg"),
      });
    },
  });

  const completePhoneVerification = useCallback(async () => {
    if (isRegistering) {
      const userData = await handleCreateUser({
        email: formData?.email,
        phone: formData?.phone,
        name: formData?.name,
        password: formData?.password,
        isPhoneExists: formData?.isPhoneExists,
      });

      if (!userData?.phoneIsVerified) {
        await updateUser({
          variables: {
            name: userData?.name ?? "",
            phone: userData?.phone,
            phoneIsVerified: true,
          },
        });
      }

      setOtp("");
      setPhoneOtp("");

      showToast({
        type: "success",
        title: t("phone_verification_label"),
        message: t("your_phone_number_verified_successfully_message"),
      });
      showToast({
        type: "success",
        title: t("register_label"),
        message: t("successfully_registered_your_account_message"),
      });

      setIsRegistering(false);
      handleChangePanel(0);
      setIsAuthModalVisible(false);
      return;
    }

    const userData = await updateUser({
      variables: {
        phone: user?.phone,
        name: user?.name ?? "",
        phoneIsVerified: true,
      },
    });

    setOtp("");
    setPhoneOtp("");

    if (!userData.data?.updateUser?.emailIsVerified && !user?.email) {
      handleChangePanel(5);
    } else if (!userData.data?.updateUser?.emailIsVerified && user?.email) {
      handleChangePanel(3);
    } else {
      handleChangePanel(0);
      setIsAuthModalVisible(false);
    }

    showToast({
      type: "success",
      title: t("update_phone_name_verification_success_title"),
      message: t("update_phone_name_verification_success_msg"),
    });
  }, [
    formData?.email,
    formData?.isPhoneExists,
    formData?.name,
    formData?.password,
    formData?.phone,
    handleChangePanel,
    handleCreateUser,
    isRegistering,
    setIsAuthModalVisible,
    setIsRegistering,
    setOtp,
    setPhoneOtp,
    showToast,
    t,
    updateUser,
    user?.email,
    user?.name,
    user?.phone,
  ]);

  const handleSubmit = useCallback(async () => {
    if (isLoading) return;

    const targetPhone = formData?.phone || user?.phone || "";
    try {
      setIsLoading(true);

      if (SKIP_MOBILE_VERIFICATION) {
        if (isDevAutoFill && TEST_OTP) {
          setOtp(TEST_OTP);
        }
        await completePhoneVerification();
        return;
      }

      if (!/^\d{6}$/.test(phoneOtp) || !targetPhone) {
        showToast({
          type: "error",
          title: t("update_phone_name_otp_error_title"),
          message: t("update_phone_name_otp_error_msg"),
        });
        return;
      }

      const otpResponse = await verifyOTP({
        variables: {
          otp: phoneOtp,
          phone: targetPhone,
        },
      });

      if (otpResponse.data?.verifyOtp?.result) {
        await completePhoneVerification();
      } else {
        showToast({
          type: "error",
          title: t("update_phone_name_otp_error_title"),
          message: t("update_phone_name_otp_error_msg"),
        });
      }
    } catch {
      showToast({
        type: "error",
        title: t("otp_error_label"),
        message: t("invalid_otp"),
      });
    } finally {
      setIsLoading(false);
    }
  }, [
    SKIP_MOBILE_VERIFICATION,
    TEST_OTP,
    completePhoneVerification,
    formData?.phone,
    isDevAutoFill,
    isLoading,
    phoneOtp,
    setIsLoading,
    setOtp,
    showToast,
    t,
    user?.phone,
    verifyOTP,
  ]);

  const handleResendPhoneOtp = async () => {
    if (isResendingOtp) return;
    const targetPhone = user?.phone || formData?.phone;
    if (!targetPhone) {
      showToast({
        type: "error",
        title: t("update_phone_name_resend_error_title"),
        message: t("update_phone_name_resend_error_msg"),
      });
      handleChangePanel(4);
      return;
    }

    try {
      setIsResendingOtp(true);
      await sendOtpToPhoneNumber(targetPhone);
      showToast({
        type: "success",
        title: t("otp_resent_label"),
        message: t("resent_otp_code_to_your_phone_message"),
      });
    } finally {
      setIsResendingOtp(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    const updatedOtp = Array(6).fill("");
    pasted.split("").forEach((digit, idx) => {
      updatedOtp[idx] = digit;
    });
    setUserOtp(updatedOtp);
    setPhoneOtp(updatedOtp.join(""));
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  useEffect(() => {
    inputRefs.current = inputRefs.current.slice(0, 6);
    if (phoneOtp) {
      const otpArray = phoneOtp.replace(/\D/g, "").split("").slice(0, 6);
      setUserOtp(otpArray.concat(Array(6 - otpArray.length).fill("")));
    }
  }, []);

  useEffect(() => {
    if (!SKIP_MOBILE_VERIFICATION || autoSubmittedRef.current) return;

    autoSubmittedRef.current = true;
    if (isDevAutoFill && TEST_OTP) {
      const otpDigits = TEST_OTP.slice(0, 6).split("");
      const filledOtp = otpDigits.concat(
        Array(Math.max(0, 6 - otpDigits.length)).fill("")
      );
      setUserOtp(filledOtp);
      setPhoneOtp(TEST_OTP);
      setOtp(TEST_OTP);
    }

    const timer = window.setTimeout(() => {
      void handleSubmit();
    }, 150);

    return () => window.clearTimeout(timer);
  }, [
    SKIP_MOBILE_VERIFICATION,
    TEST_OTP,
    handleSubmit,
    isDevAutoFill,
    setOtp,
    setPhoneOtp,
  ]);

  useEffect(() => {
    if (error) {
      showToast({
        type: "error",
        title: t("otp_error_label"),
        message: t("invalid_otp"),
      });
    }
  }, [error, showToast, t]);

  return (
    <div className="flex flex-col items-start justify-start w-full h-full px-4 py-6 md:px-8 dark:bg-gray-900 dark:text-white">
      <div className="flex flex-col justify-items-start justify-start text-left">
        <div className="mb-4">
          <PhoneIcon />
        </div>

        <h2 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-white mb-2">
          {t("OTP_Code_Sent")}
        </h2>

        <p className="text-md sm:text-xl font-semibold text-gray-800 dark:text-white mb-3 break-words">
          {formData?.phone || user?.phone || ""}
        </p>

        <p className="text-base text-gray-600 dark:text-gray-400 mb-6">
          {t("please_check_your_inbox_message_1")}
        </p>
      </div>

      <div className="w-full mb-6">
        <div dir="ltr" className="flex justify-center flex-wrap gap-2">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <input
              key={index}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              maxLength={1}
              aria-label={`OTP digit ${index + 1}`}
              value={userOtp[index]}
              readOnly={SKIP_MOBILE_VERIFICATION}
              onPaste={index === 0 ? handlePaste : undefined}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, "");
                const updatedOtp = [...userOtp];
                updatedOtp[index] = value ? value.slice(-1) : "";
                setUserOtp(updatedOtp);
                setPhoneOtp(updatedOtp.join(""));

                if (value && index < 5) {
                  inputRefs.current[index + 1]?.focus();
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Backspace") {
                  const updatedOtp = [...userOtp];
                  updatedOtp[index] = "";
                  setUserOtp(updatedOtp);
                  setPhoneOtp(updatedOtp.join(""));

                  if (index > 0 && !userOtp[index]) {
                    inputRefs.current[index - 1]?.focus();
                  }
                }
              }}
              className="w-9 h-10 sm:w-10 sm:h-12 md:w-14 md:h-16 text-xl text-center border dark:bg-gray-800 border-gray-300 rounded-lg focus:outline-none focus:border-primary-color focus:ring-2 focus:ring-primary-color focus:ring-opacity-20"
            />
          ))}
        </div>
      </div>

      <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 text-center w-full">
        {t("otp_valid_for_10_minutes_label")}
      </p>

      <CustomButton
        label={t("continue_label")}
        loading={isLoading}
        className="bg-primary-color text-white flex items-center justify-center rounded-full p-3 w-full mb-4 h-12 sm:h-14 text-lg sm:text-md font-medium"
        onClick={handleSubmit}
      />

      <CustomButton
        label={t("resend_otp_label")}
        loading={isResendingOtp}
        className="bg-white text-black flex items-center justify-center rounded-full border border-gray-300 p-3 w-full h-12 sm:h-14 text-lg sm:text-md font-medium"
        onClick={handleResendPhoneOtp}
      />
    </div>
  );
}