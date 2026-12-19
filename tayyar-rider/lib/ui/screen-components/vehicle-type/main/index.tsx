import { EDIT_RIDER } from "@/lib/apollo/mutations/rider.mutation";
import { RIDER_PROFILE } from "@/lib/apollo/queries";
import { useApptheme } from "@/lib/context/global/theme.context";
import { useUserContext } from "@/lib/context/global/user.context";
import { FlashMessageComponent } from "@/lib/ui/useable-components";
import SpinnerComponent from "@/lib/ui/useable-components/spinner";
import {
  BikeRidingIcon,
  CarIcon,
  MotorBikeIcon,
  TruckIcon,
} from "@/lib/ui/useable-components/svg";
import { VEHICLE_TYPE } from "@/lib/utils/constants";
import { IVehicleTypeItem } from "@/lib/utils/interfaces";
import { useMutation } from "@apollo/client";
import { ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

export default function VehicleTypeMainScreen() {
  // Context
  const { dataProfile } = useUserContext();

  // Hooks
  const { appTheme } = useApptheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();

  const vehicleMap: Record<string, ReactNode> = {
    bicycle: <BikeRidingIcon color={appTheme.fontMainColor} />,
    motorbike: <MotorBikeIcon color={appTheme.fontMainColor} />,
    car: <CarIcon color={appTheme.fontMainColor} />,
    pickup_truck: <TruckIcon color={appTheme.fontMainColor} />,
  };

  // State
  const [selectedCode, setSelectedCode] = useState<string>(
    VEHICLE_TYPE.find((vt) => vt.code === dataProfile?.vehicleType)?.code || "",
  );

  useEffect(() => {
    if (!selectedCode && dataProfile?.vehicleType) {
      const matched = VEHICLE_TYPE.find(
        (vt) => vt.code === dataProfile.vehicleType,
      );
      if (matched?.code) {
        setSelectedCode(matched.code);
      }
    }
  }, [dataProfile?.vehicleType, selectedCode]);

  // API Hook
  const [mutate, { loading: mutationLoading }] = useMutation(EDIT_RIDER, {
    refetchQueries: dataProfile?._id
      ? [{ query: RIDER_PROFILE, variables: { id: dataProfile._id } }]
      : [],
  });

  // Components
  const renderItem = ({ item }: { item: IVehicleTypeItem }) => {
    const isSelected = item.code === selectedCode;
    return (
      <TouchableOpacity
        accessibilityRole="radio"
        accessibilityState={{ selected: isSelected }}
        className="flex-row items-center gap-3 p-4 border-b my-1"
        style={{
          width: width * 0.95,
          borderColor: isSelected ? appTheme.primary : appTheme.gray,
        }}
        onPress={() => setSelectedCode(item.code)}
      >
        <View style={{ backgroundColor: appTheme.themeBackground }}>
          {vehicleMap[item.code] ?? null}
        </View>
        <Text
          className="flex-1 font-inter font-semibold leading-5 tracking-normal"
          style={{ color: appTheme.mainTextColor }}
        >
          {t(item.label)}
        </Text>
        <View
          className="w-5 h-5 rounded-full border-2 flex items-center justify-center"
          style={{ borderColor: isSelected ? appTheme.primary : appTheme.gray }}
        >
          {isSelected && (
            <View
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: appTheme.primary }}
            />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // Form Submission
  const onHandlerSubmit = () => {
    if (!dataProfile?._id || !selectedCode || mutationLoading) {
      FlashMessageComponent({
        message: t("Please try again later"),
      });
      return;
    }

    mutate({
      variables: {
        riderInput: {
          _id: dataProfile._id,
          name: dataProfile.name,
          username: dataProfile.username,
          phone: dataProfile.phone?.toString(),
          zone: dataProfile.zone?._id,
          vehicleType: selectedCode,
          available: dataProfile.available,
        },
      },
      onCompleted: () => {
        FlashMessageComponent({
          message: t("Vehicle Type has been updated successfully"),
        });
      },
      onError: (error) => {
        FlashMessageComponent({
          message:
            error.graphQLErrors?.[0]?.message ||
            error.message ||
            t("Please try again later"),
        });
      },
    });
  };

  const isSubmitDisabled = mutationLoading || !selectedCode;

  return (
    <View
      className="flex-1 items-center pt-5"
      style={{ backgroundColor: appTheme.themeBackground }}
    >
      <View className="h-[80%]">
        <FlatList
          data={VEHICLE_TYPE}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          extraData={selectedCode}
        />
      </View>

      <View className="h-[20%]">
        <TouchableOpacity
          accessibilityRole="button"
          disabled={isSubmitDisabled}
          className="h-12 rounded-3xl mt-2 items-center justify-center"
          style={{
            width: width * 0.9,
            backgroundColor: appTheme.primary,
            opacity: isSubmitDisabled ? 0.6 : 1,
          }}
          onPress={onHandlerSubmit}
        >
          {mutationLoading ? (
            <SpinnerComponent color="#111827" />
          ) : (
            <Text className="text-center text-lg font-semibold text-[#111827]">
              {t("Update")}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}