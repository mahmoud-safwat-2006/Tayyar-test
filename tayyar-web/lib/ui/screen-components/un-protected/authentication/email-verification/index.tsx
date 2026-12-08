"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/context/auth/auth.context";
import { useConfig } from "@/lib/context/configuration/configuration.context";
import useVerifyOtp from "@/lib/hooks/useVerifyOtp";
import useToast from "@/lib/hooks/useToast";
import useUser from "@/lib/hooks/useUser";
import CustomButton from "@/lib/ui/useable-components/button";
import type { IEmailVerificationProps } from "@/lib/utils/interfaces";

export default function EmailVerification({
  handleChangePanel,
  emailOtp,
  setEmailOtp,
  formData,
  setFormData,
}: IEmailVerificationProps) {
  const [otp, setOtp] = useState<string[]>(Array(6).fill(""));
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const autoSubmittedRef = useRef(false);
  const [isResendingOtp, setIsResendingOtp] = useState(false);

  const t = useTranslations();
  const { SKIP_EMAIL_VERIFICATION, TEST_OTP } = useConfig();
  const isDevAutoFill =
    process.env.NODE_ENV !== "production" &&
    Boolean(SKIP_EMAIL_VERIFICATION) &&
    Boolean(TEST_OTP);

  const { verifyOTP, error } = useVerifyOtp();
  const {
    setIsAuthModalVisible,
    setOtp: setStoredOtp,
    sendOtpToEmailAddress,
    sendOtpToPhoneNumber,
    isLoading,
    handleCreateUser,
    setIsRegistering,
  } = useAuth();
  const { showToast } = useToast();
  const { profile } = useUser();

  useEffect(() => {
    setEmailOtp(otp.join(""));
  }, [otp, setEmailOtp]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    index: number
  ) => {
    const value = e.target.value;
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number
  ) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    const newOtp = Array(6).fill("");
    pasted.split("").forEach((digit, i) => {
      newOtp[i] = digit;
    });
    setOtp(newOtp);
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const completeEmailVerification = useCallback(async () => {
    const userData = await handleCreateUser({
      email: formData?.email,
      phone: formData?.phone,
      name: formData?.name,
      password: formData?.password,
      emailIsVerified: true,
      isPhoneExists: formData?.isPhoneExists || false,
    });

    setStoredOtp("");
    setEmailOtp("");

    if (userData?.phone && !userData?.phoneIsVerified) {
      setIsRegistering(false);
      await sendOtpToPhoneNumber(userData.phone);
      handleChangePanel(6);
      return;
    }

    showToast({
      type: "success",
      title: t("email_verification_label"),
      message: t("your_email_verified_successfully_message"),
    });

    if (profile?.phoneIsVerified) {
      showToast({
        type: "success",
        title: t("login"),
        message: t("login_success_message"),
      });
    }

    handleChangePanel(0);
    setIsAuthModalVisible(false);
    setFormData({
      name: "",
      email: "",
      phone: "",
      password: "",
    });
  }, [
    formData,
    handleChangePanel,
    handleCreateUser,
    profile?.phoneIsVerified,
    sendOtpToPhoneNumber,
    setEmailOtp,
    setFormData,
    setIsAuthModalVisible,
    setIsRegistering,
    setStoredOtp,
    showToast,
    t,
  ]);

  const handleSubmit = useCallback(async () => {
    if (isLoading) return;

    if (SKIP_EMAIL_VERIFICATION) {
      if (isDevAutoFill && TEST_OTP) {
        setStoredOtp(TEST_OTP);
      }
      await completeEmailVerification();
      return;
    }

    if (!/^\d{6}$/.test(emailOtp) || !formData?.email) {
      showToast({
        type: "error",
        title: t("otp_error_label"),
        message: t("please_enter_valid_otp_code_message"),
      });
      return;
    }

    try {
      const otpResponse = await verifyOTP({
        variables: {
          otp: emailOtp,
          email: formData.email,
        },
      });

      if (otpResponse.data?.verifyOtp?.result) {
        await completeEmailVerification();
      } else {
        showToast({
          type: "error",
          title: t("otp_error_label"),
          message: t("please_enter_valid_otp_code_message"),
        });
      }
    } catch {
      showToast({
        type: "error",
        title: t("otp_error_label"),
        message: t("invalid_otp"),
      });
    }
  }, [
    SKIP_EMAIL_VERIFICATION,
    TEST_OTP,
    completeEmailVerification,
    emailOtp,
    formData?.email,
    isDevAutoFill,
    isLoading,
    setStoredOtp,
    showToast,
    t,
    verifyOTP,
  ]);

  const handleOtpResend = async () => {
    if (isResendingOtp) return;
    if (!formData?.email) {
      showToast({
        type: "error",
        title: t("error"),
        message: t("please_enter_valid_email_address_message"),
      });
      return;
    }
    try {
      setIsResendingOtp(true);
      await sendOtpToEmailAddress(formData.email);
    } finally {
      setIsResendingOtp(false);
    }
  };

  useEffect(() => {
    if (error) {
      showToast({
        type: "error",
        title: t("otp_error_label"),
        message: t("invalid_otp"),
      });
    }
  }, [error, showToast, t]);

  useEffect(() => {
    if (!SKIP_EMAIL_VERIFICATION || autoSubmittedRef.current) return;

    autoSubmittedRef.current = true;
    if (isDevAutoFill && TEST_OTP) {
      const otpDigits = TEST_OTP.slice(0, 6).split("");
      const filledOtp = otpDigits.concat(
        Array(Math.max(0, 6 - otpDigits.length)).fill("")
      );
      setOtp(filledOtp);
      setEmailOtp(TEST_OTP);
    }

    const timer = window.setTimeout(() => {
      void handleSubmit();
    }, 150);

    return () => window.clearTimeout(timer);
  }, [
    SKIP_EMAIL_VERIFICATION,
    TEST_OTP,
    handleSubmit,
    isDevAutoFill,
    setEmailOtp,
  ]);

  return (
    <div className="flex flex-col items-start justify-start w-full h-full px-4 py-6 md:px-8 dark:bg-gray-900 dark:text-gray-100">
      <div className="flex flex-col justify-start text-left w-full">
        <h2 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-white mb-2">
          {t("OTP_Code_Sent")}
        </h2>
        <p className="text-md sm:text-xl font-semibold text-gray-800 dark:text-white mb-3 break-words">
          {formData?.email || t("your_email")}
        </p>
        <p className="text-base text-gray-600 dark:text-gray-400 mb-6">
          {t("verify_your_email_label")}
        </p>
      </div>

      <div className="w-full mb-6">
        <div dir="ltr" className="flex justify-center flex-wrap gap-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <input
              key={i}
              ref={(el) => {
                inputRefs.current[i] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              aria-label={`OTP digit ${i + 1}`}
              maxLength={1}
              value={otp[i]}
              onChange={(e) => handleChange(e, i)}
              onKeyDown={(e) => handleKeyDown(e, i)}
              onPaste={i === 0 ? handlePaste : undefined}
              readOnly={SKIP_EMAIL_VERIFICATION}
              className="w-9 h-10 sm:w-10 sm:h-12 md:w-14 md:h-16 text-xl text-center border border-gray-300 dark:bg-gray-800 rounded-lg focus:outline-none focus:border-primary-color focus:ring-2 focus:ring-primary-color focus:ring-opacity-20"
              autoFocus={i === 0}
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
        onClick={handleOtpResend}
      />
    </div>
  );
}