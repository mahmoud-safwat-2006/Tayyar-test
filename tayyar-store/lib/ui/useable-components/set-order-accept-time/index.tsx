import { useState } from "react";
import {
  I18nManager,
  Platform,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

// Hooks
import useAcceptOrder from "@/lib/hooks/useAcceptOrder";
import useOrderRing from "@/lib/hooks/useOrderRing";
import usePrintOrder from "@/lib/hooks/usePrintOrder";

// Constants
import { TIMES } from "@/lib/utils/constants";

// Interface
import { ISetOrderTimeComponentProps } from "@/lib/utils/interfaces";

// Context & Icons
import { useApptheme } from "@/lib/context/theme.context";
import { useSoundContext } from "@/lib/context/global/sound.context";
import { useTranslation } from "react-i18next";
import CustomContinueButton from "../custom-continue-button";
import FlashMessageComponent from "../flash-message";
import { CircleCrossIcon } from "../svg";

const SetTimeScreenAndAcceptOrder = ({
  id,
  orderId,
  handleDismissModal,
  onOrderAccepted,
}: ISetOrderTimeComponentProps) => {
  // Hooks
  const { appTheme } = useApptheme();
  const { silenceRing } = useSoundContext();
  const { i18n, t } = useTranslation();
  const isRTL = i18n.dir() === "rtl" || i18n.language?.startsWith("ar");
  const rowDirection =
    isRTL !== I18nManager.isRTL ? "row-reverse" : ("row" as const);

  // States
  const [selectedTime, setSelectedTime] = useState(TIMES[0]);
  const [isAcceptingOrder, setIsAcceptingOrder] = useState(false);

  const { muteRing, loading: loadingRing } = useOrderRing();
  const { acceptOrder, loading: loadingAcceptOrder } = useAcceptOrder();
  const { printOrder } = usePrintOrder();
  const isSubmitting = loadingAcceptOrder || loadingRing || isAcceptingOrder;

  const onAcceptOrderHandler = async () => {
    if (isSubmitting) return;

    try {
      setIsAcceptingOrder(true);
      await silenceRing();
      await acceptOrder(id, selectedTime?.toString() || "0");
      muteRing(orderId).catch(() => {});
      FlashMessageComponent({
        message: t("Order accepted. Opening Processing."),
      });
      onOrderAccepted();
    } catch {
      // Error feedback is handled by useAcceptOrder.
    } finally {
      setIsAcceptingOrder(false);
    }
  };

  const onAcceptAndPrintOrderHandler = async () => {
    if (isSubmitting) return;

    try {
      setIsAcceptingOrder(true);
      const printed = await printOrder(id);

      if (printed) {
        await silenceRing();
        await acceptOrder(id, selectedTime?.toString() || "0");
        muteRing(orderId).catch(() => {});
        FlashMessageComponent({
          message: t("Order accepted. Opening Processing."),
        });
        onOrderAccepted();
      }
    } catch {
      // Error feedback is handled by useAcceptOrder / usePrintOrder.
    } finally {
      setIsAcceptingOrder(false);
    }
  };

  return (
    <View className="flex-1 w-full items-center justify-center px-4 pb-12">
      <View
        className="mt-4 mb-4 w-full justify-between items-center"
        style={{ flexDirection: rowDirection }}
      >
        <View style={{ width: 24 }} />
        <Text
          className="flex-1 text-center text-[16px] font-[600]"
          style={{ color: appTheme.fontMainColor }}
        >
          {t("Set Preparation Time")}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t("Cancel")}
          hitSlop={8}
          onPress={handleDismissModal}
        >
          <CircleCrossIcon width={24} height={24} />
        </TouchableOpacity>
      </View>

      <View className="mb-6 w-full">
        <View className="flex-row flex-wrap gap-2 justify-center">
          {TIMES.map((time) => {
            const isSelected = selectedTime === time;
            return (
              <Pressable
                key={time}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => setSelectedTime(time)}
                className="justify-center items-center px-4 py-3 rounded-[8px]"
                style={{
                  backgroundColor: isSelected
                    ? appTheme.primary
                    : appTheme.cartContainer,
                  borderWidth: 1,
                  borderColor: isSelected
                    ? appTheme.primary
                    : appTheme.borderLineColor,
                }}
              >
                <Text
                  className="font-[Inter] text-center text-[14px] font-medium"
                  style={{
                    color: isSelected
                      ? appTheme.buttonText
                      : appTheme.fontMainColor,
                  }}
                >
                  {`${time} ${t("mins")}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="w-full gap-3">
        <CustomContinueButton
          disabled={isSubmitting}
          isLoading={isSubmitting}
          style={{ backgroundColor: appTheme.primary }}
          onPress={onAcceptOrderHandler}
          title={t("Done")}
        />
        {Platform.OS === "android" && (
          <CustomContinueButton
            disabled={isSubmitting}
            isLoading={isSubmitting}
            style={{ backgroundColor: appTheme.primary }}
            onPress={onAcceptAndPrintOrderHandler}
            title={t("AcceptAndPrint")}
          />
        )}
      </View>
    </View>
  );
};

export default SetTimeScreenAndAcceptOrder;
