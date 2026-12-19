// Core
import { Dispatch, SetStateAction, useEffect, useState } from "react";
import {
  Alert,
  I18nManager,
  Keyboard,
  Linking,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import FormHeader from "../form-header";

// RNC Calendar
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";

// Flash Message
import { showMessage } from "react-native-flash-message";

// Icons
import { UploadIcon } from "@/lib/assets/svg";
import { Ionicons } from "@expo/vector-icons";

// Components
import { CustomContinueButton } from "@/lib/ui/useable-components";

// Expo
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";

// Skeleton
import { MotiView } from "moti";
import { Skeleton } from "moti/skeleton";

// Hooks
import { useApptheme } from "@/lib/context/global/theme.context";
import { useUserContext } from "@/lib/context/global/user.context";
import { parseTimestamp } from "@/lib/utils/methods/date-time";
import { useMutation } from "@apollo/client";
import { useTranslation } from "react-i18next";

// GraphQL
import {
  UPDATE_LICENSE,
  UPLOAD_IMAGE_TO_S3,
} from "@/lib/apollo/mutations/rider.mutation";
import { RIDER_PROFILE } from "@/lib/apollo/queries";

// Types
import { TRiderProfileBottomBarBit } from "@/lib/utils/types/rider";

type PickerMode = "date" | "time";

export default function DrivingLicenseForm({
  setIsFormOpened,
}: {
  setIsFormOpened: Dispatch<SetStateAction<TRiderProfileBottomBarBit>>;
}) {
  // Hooks
  const { t } = useTranslation();
  const { userId, dataProfile } = useUserContext();
  const { appTheme, currentTheme } = useApptheme();

  // States
  const [isLoading, setIsLoading] = useState({
    isUploading: false,
    isSubmitting: false,
  });
  const [mode, setMode] = useState<PickerMode>("date");
  const [show, setShow] = useState(false);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    expiryDate: new Date(),
    image: "",
    number: "",
  });
  const [error, setError] = useState<{
    field: "image" | "number" | "expiryDate" | null;
    message: string | null;
  }>({
    field: null,
    message: null,
  });

  // Mutations
  const [uploadImageToS3] = useMutation(UPLOAD_IMAGE_TO_S3);

  const [mutateLicense] = useMutation(UPDATE_LICENSE, {
    onError: (mutationError) => {
      if (__DEV__) {
        console.warn("Failed to update license:", mutationError);
      }
      showMessage({
        message:
          mutationError.graphQLErrors?.[0]?.message ||
          t("Failed to update license"),
        type: "danger",
      });
    },
    onCompleted: () => {
      setIsLoading({
        isSubmitting: false,
        isUploading: false,
      });
      showMessage({
        message: t("License details updated successfully"),
        type: "success",
      });
      setIsFormOpened(null);
    },
    refetchQueries: userId
      ? [{ query: RIDER_PROFILE, variables: { id: userId } }]
      : [],
  });

  // Handlers
  const pickImage = async () => {
    try {
      const { granted } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!granted) {
        Alert.alert(
          t("Permission Required"),
          t("Please allow photo library access to attach images."),
        );
        return;
      }

      setIsLoading((prev) => ({
        ...prev,
        isUploading: true,
      }));

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        const base64 = await FileSystem.readAsStringAsync(
          result.assets[0].uri,
          {
            encoding: FileSystem.EncodingType.Base64,
          },
        );

        const { data, errors } = await uploadImageToS3({
          variables: {
            image: `data:image/jpeg;base64,${base64}`,
          },
        });

        if (errors && errors.length > 0) {
          throw new Error(errors[0].message || t("Failed to upload image"));
        }

        if (data?.uploadImageToS3?.imageUrl) {
          setUploadedImageUrl(data.uploadImageToS3.imageUrl);
          setFormData((prev) => ({
            ...prev,
            image: data.uploadImageToS3.imageUrl,
          }));
          setError({ field: null, message: null });
        } else {
          throw new Error(t("Failed to upload image"));
        }
      }
    } catch (uploadError) {
      if (__DEV__) {
        console.warn("License image upload error:", uploadError);
      }
      setError({
        field: "image",
        message: t("Failed to upload image"),
      });
    } finally {
      setIsLoading((prev) => ({
        ...prev,
        isUploading: false,
      }));
    }
  };

  const onDateChange = (
    _: DateTimePickerEvent,
    selectedDate: Date | undefined,
  ) => {
    setShow(false);
    if (selectedDate) {
      setError({ field: null, message: null });
      setFormData((prev) => ({
        ...prev,
        expiryDate: selectedDate,
      }));
    }
  };

  const showMode = (currentMode: PickerMode) => {
    setShow(true);
    setMode(currentMode);
  };

  const showDatepicker = () => {
    showMode("date");
  };

  const handleInputChange = (name: "number", value: string) => {
    setError({ field: null, message: null });
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleOpenDocument = async (url: string) => {
    if (!url) return;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      }
    } catch {
      showMessage({
        message: t("Failed to open document"),
        type: "danger",
      });
    }
  };

  const handleSubmit = async () => {
    const licenseNumber = formData.number.trim();

    if (!formData.expiryDate) {
      const message = t("Please select an expiry date");
      setError({ field: "expiryDate", message });
      showMessage({ message, type: "danger" });
      return;
    }
    if (!licenseNumber) {
      const message = t("Please enter a license number");
      setError({ field: "number", message });
      showMessage({ message, type: "danger" });
      return;
    }
    if (!formData.image) {
      const message = t("Please upload an image");
      setError({ field: "image", message });
      showMessage({ message, type: "danger" });
      return;
    }
    if (!userId) {
      showMessage({ message: t("Please try again later"), type: "danger" });
      return;
    }

    try {
      setIsLoading((prev) => ({
        ...prev,
        isSubmitting: true,
      }));
      await mutateLicense({
        variables: {
          updateRiderLicenseDetailsId: userId,
          licenseDetails: {
            ...formData,
            number: licenseNumber,
          },
        },
      });
    } catch (submitError) {
      if (__DEV__) {
        console.warn("License submit error:", submitError);
      }
    } finally {
      setIsLoading((prev) => ({
        ...prev,
        isSubmitting: false,
      }));
    }
  };

  // Sync existing profile license details
  useEffect(() => {
    const existingImage = dataProfile?.licenseDetails?.image ?? "";
    setUploadedImageUrl(existingImage || null);
    setFormData({
      expiryDate:
        parseTimestamp(dataProfile?.licenseDetails?.expiryDate) ?? new Date(),
      image: existingImage,
      number: String(dataProfile?.licenseDetails?.number ?? ""),
    });
  }, [dataProfile]);

  const activeImageUrl = uploadedImageUrl || formData.image;

  return (
    <View className="w-full items-center justify-center">
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View className="flex flex-col justify-between w-full p-3 my-auto mt-0">
          <FormHeader title={t("Driving License")} />
          <View>
            <View className="flex flex-col w-full mb-2">
              <Text style={{ color: appTheme.fontMainColor }}>
                {t("License No")}
              </Text>
              <TextInput
                value={formData.number}
                onChangeText={(licenseNo) =>
                  handleInputChange("number", licenseNo)
                }
                placeholder={t("License No")}
                placeholderTextColor={appTheme.fontSecondColor}
                className="w-full rounded-md border p-3 my-2"
                style={{
                  color: appTheme.fontMainColor,
                  borderColor:
                    error.field === "number" && error.message
                      ? "#DC2626"
                      : appTheme.borderLineColor,
                  backgroundColor: appTheme.themeBackground,
                  textAlign: I18nManager.isRTL ? "right" : "left",
                }}
              />
              {error.field === "number" && error.message && (
                <Text className="text-red-600">{error.message}</Text>
              )}
            </View>

            <View className="flex flex-col w-full my-2">
              <Text style={{ color: appTheme.fontMainColor }}>
                {t("License Expiry Date")}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  showDatepicker();
                  Keyboard.dismiss();
                }}
                className="w-full rounded-md border p-3 my-2"
                style={{
                  borderColor:
                    error.field === "expiryDate" && error.message
                      ? "#DC2626"
                      : appTheme.borderLineColor,
                  backgroundColor: appTheme.themeBackground,
                }}
              >
                {!show && (
                  <Text style={{ color: appTheme.fontMainColor }}>
                    {formData.expiryDate.toDateString()}
                  </Text>
                )}
                {show && (
                  <DateTimePicker
                    testID="dateTimePicker"
                    value={formData.expiryDate}
                    style={{
                      borderColor: appTheme.borderLineColor,
                      backgroundColor: appTheme.themeBackground,
                    }}
                    mode={mode}
                    onChange={onDateChange}
                  />
                )}
              </TouchableOpacity>
              {error.field === "expiryDate" && error.message && (
                <Text className="text-red-600">{error.message}</Text>
              )}
            </View>

            <View className="flex flex-col w-full my-2">
              <Text style={{ color: appTheme.fontMainColor }}>
                {t("Add License Document")}
              </Text>
              {!activeImageUrl ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={isLoading.isUploading}
                  className="w-full rounded-md border border-dashed p-3 h-28 items-center justify-center my-2"
                  style={{
                    borderColor:
                      error.field === "image" && error.message
                        ? "#DC2626"
                        : appTheme.borderLineColor,
                    backgroundColor: appTheme.themeBackground,
                  }}
                  onPress={pickImage}
                >
                  {isLoading.isUploading ? (
                    <MotiView>
                      <Skeleton
                        width={90}
                        height={20}
                        colorMode={currentTheme === "dark" ? "dark" : "light"}
                      />
                    </MotiView>
                  ) : (
                    <UploadIcon />
                  )}
                  {error.field === "image" && error.message && (
                    <Text className="text-red-600 mt-1">{error.message}</Text>
                  )}
                </TouchableOpacity>
              ) : (
                <View
                  className="flex flex-row justify-between items-center border rounded-md p-4 my-2"
                  style={{
                    borderColor: appTheme.borderLineColor,
                    backgroundColor: appTheme.themeBackground,
                  }}
                >
                  <TouchableOpacity
                    accessibilityRole="link"
                    onPress={() => void handleOpenDocument(activeImageUrl)}
                    className="flex flex-row items-center gap-2 flex-1"
                  >
                    <Ionicons
                      name="image"
                      size={20}
                      color={appTheme.primary}
                    />
                    <Text
                      className="underline"
                      style={{ color: appTheme.fontMainColor }}
                      numberOfLines={1}
                    >
                      {t("License Document")}
                    </Text>
                  </TouchableOpacity>
                  <View className="flex flex-row items-center gap-3">
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={pickImage}
                    >
                      <Ionicons
                        size={18}
                        name="refresh"
                        color={appTheme.fontMainColor}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => {
                        setUploadedImageUrl(null);
                        setFormData((prev) => ({ ...prev, image: "" }));
                      }}
                    >
                      <Ionicons size={18} name="trash" color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>

            <View>
              <CustomContinueButton
                style={{ marginTop: 20 }}
                title={isLoading.isSubmitting ? t("Please wait") : t("Add")}
                disabled={isLoading.isSubmitting || isLoading.isUploading}
                onPress={() => void handleSubmit()}
              />
            </View>
          </View>
        </View>
      </TouchableWithoutFeedback>
    </View>
  );
}