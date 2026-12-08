"use client";

// Components
import CustomPhoneTextField from "@/lib/ui/useable-components/phone-input-field";
import CustomButton from "@/lib/ui/useable-components/button";

// Icons
import PhoneIcon from "@/lib/utils/assets/svg/phone";

// Hooks
import { useAuth } from "@/lib/context/auth/auth.context";
import useToast from "@/lib/hooks/useToast";
import useUser from "@/lib/hooks/useUser";
import { useTranslations } from "next-intl";

const PHONE_E164_REGEX = /^\+?[1-9]\d{9,14}$/;

export default function SavePhoneNumber() {
  // Hooks
  const t = useTranslations();
  const { sendOtpToPhoneNumber, setUser, user, isLoading } = useAuth();
  const { profile } = useUser();
  const { showToast } = useToast();

  // Handlers
  const handleChange = (val: string) => {
    setUser((prev) => ({
      ...prev,
      phone: val,
    }));
  };

  const handleSubmit = async () => {
    const cleanedPhone = (user?.phone || "").replace(/[\s()-]/g, "").trim();

    if (!cleanedPhone || !PHONE_E164_REGEX.test(cleanedPhone)) {
      showToast({
        type: "error",
        title: t("error"),
        message: t("please_enter_valid_phone_number_message"),
      });
      return;
    }

    if (profile?.phoneIsVerified) {
      showToast({
        type: "info",
        title: t("phone_verification"),
        message: t("your_phone_number_already_verified_message"),
      });
      return;
    }

    try {
      await sendOtpToPhoneNumber(cleanedPhone);
    } catch {
      showToast({
        type: "error",
        title: t("error"),
        message: t("error_occurred_while_saving_phone_number_message"),
      });
    }
  };

  return (
    <div className="flex flex-col justify-center items-center p-6 w-full text-center dark:bg-gray-900 dark:text-white">
      {/* Icon */}
      <div className="my-2">
        <PhoneIcon />
      </div>

      {/* Heading */}
      <h2 className="font-bold text-2xl my-2">
        {t("whats_your_mobile_number_label")}
      </h2>

      {/* Subheading */}
      <p className="text-gray-600 dark:text-gray-400 my-2 max-w-md">
        {t("we_need_this_to_verify_and_secure_your_account_message")}
      </p>

      {/* Input field */}
      <div className="w-full flex justify-center my-3">
        <CustomPhoneTextField
          mask="999 999 999 999"
          name="phone"
          showLabel={false}
          type="text"
          value={user?.phone || ""}
          onChange={handleChange}
        />
      </div>

      {/* Continue button */}
      <CustomButton
        className="bg-primary-color flex items-center justify-center gap-x-4 px-4 py-3 rounded-full w-72 my-3 text-white font-medium shadow-sm"
        onClick={handleSubmit}
        loading={isLoading}
        label={t("continue_label")}
      />
    </div>
  );
}