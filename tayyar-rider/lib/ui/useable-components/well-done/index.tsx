// Core
import { Image, InteractionManager, Text, View } from "react-native";
import Modal from "react-native-modal";

// Interface
import { IWellDoneComponentProps } from "@/lib/utils/interfaces";

// Hooks
import { useApptheme } from "@/lib/context/global/theme.context";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

const DELIVERED_REDIRECT_DELAY_MS = 4500;

export default function WelldoneComponent({
  orderId = "",
  status = "Delivered",
  setOrderId,
}: IWellDoneComponentProps) {
  const router = useRouter();
  const { appTheme } = useApptheme();
  const { t } = useTranslation();

  useEffect(() => {
    if (!orderId) return;
    let interactionTask: ReturnType<
      typeof InteractionManager.runAfterInteractions
    > | null = null;

    const timeoutId = setTimeout(() => {
      setOrderId("");
      interactionTask = InteractionManager.runAfterInteractions(() => {
        router.replace("/(tabs)/home/orders");
      });
    }, DELIVERED_REDIRECT_DELAY_MS);

    return () => {
      clearTimeout(timeoutId);
      interactionTask?.cancel();
    };
  }, [orderId, router, setOrderId]);

  return (
    <Modal isVisible={!!orderId} backdropOpacity={0.5} coverScreen={false}>
      <View className="h-fit w-full bg-transparent items-center">
        <View
          className="min-h-[128px] w-[95%] p-4 items-center justify-around rounded-[16px]"
          style={{
            backgroundColor: appTheme.themeBackground,
            borderColor: appTheme.borderLineColor,
            borderWidth: 1,
          }}
        >
          <Image
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            source={require("../../../assets/images/welldone.png")}
            className="h-[40px] w-[40px]"
            resizeMode="contain"
          />

          <View className="items-center mt-2">
            <Text
              className="font-inter text-lg font-bold text-center"
              style={{ color: appTheme.fontMainColor }}
            >
              {t("Well Done Rider")}
            </Text>
            <Text
              className="font-inter text-sm font-normal leading-[22px] text-center mt-1"
              style={{ color: appTheme.fontSecondColor }}
            >
              {t("Order Number")} #{String(orderId).substring(0, 5)} {t(status)}
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}