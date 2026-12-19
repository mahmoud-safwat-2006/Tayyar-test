// Core
import { Dispatch, SetStateAction, useEffect, useState } from "react";
import {
  Alert,
  I18nManager,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";

// Components
import { CustomContinueButton } from "@/lib/ui/useable-components";
import FormHeader from "../form-header";

// Expo
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";

// Icons
import { UploadIcon } from "@/lib/assets/svg";
import { Ionicons } from "@expo/vector-icons";

// Skeletons
import { MotiView } from "moti";
import { Skeleton } from "moti/skeleton";

// Flash Message
import { showMessage } from "react-native-flash-message";

// GraphQL
import {
  UPDATE_VEHICLE,
  UPLOAD_IMAGE_TO_S3,
} from "@/lib/apollo/mutations/rider.mutation";
import { RIDER_PROFILE } from "@/lib/apollo/queries";

// Types
import { TRiderProfileBottomBarBit } from "@/lib/utils/types/rider";

// Hooks
import { useApptheme } from "@/lib/context/global/theme.context";
import { useUserContext } from "@/lib/context/global/user.context";
import { useMutation } from "@apollo/client";
import { useTranslation } from "react-i18next";

export default function VehiclePlateForm({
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
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    image: "",
    number: "",
  });

  // Mutations
  const [uploadImageToS3] = useMutation(UPLOAD_IMAGE_TO_S3);

  const [mutateVehicle] = useMutation(UPDATE_VEHICLE, {
    onError: (mutationError) => {
      if (__DEV__) {
        console.warn("Failed to update vehicle details:", mutationError);
      }
      showMessage({
        message:
          mutationError.graphQLErrors?.[0]?.message ||
          t("Failed to update vehicle details"),
        type: "danger",
      });
    },
    onCompleted: () => {
      setIsLoading({
        isSubmitting: false,
        isUploading: false,
      });
      showMessage({
        message: t("Vehicle details updated successfully"),
        type: "success",
      });
      setIsFormOpened(null);
    },
    refetchQueries: userId
      ? [{ query: RIDER_PROFILE, variables: { id: userId } }]
      : [],
  });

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
        } else {
          throw new Error(t("Failed to upload image"));
        }
      }
    } catch (uploadError) {
      if (__DEV__) {
        console.warn("Vehicle image upload error:", uploadError);
      }
      showMessage({
        message: t("Failed to upload image"),
        type: "danger",
      });
    } finally {
      setIsLoading((prev) => ({
        ...prev,
        isUploading: false,
      }));
    }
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

  const handleInputChange = (name: "number", value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async () => {
    const plateNumber = formData.number.trim();

    if (!plateNumber) {
      showMessage({
        message: t("Please enter a plate number"),
        type: "danger",
      });
      return;
    }
    if (!formData.image) {
      showMessage({
        message: t("Please upload an image"),
        type: "danger",
      });
      return;
    }
    if (!userId) {
      showMessage({
        message: t("Please try again later"),
        type: "danger",
      });
      return;
    }

    try {
      setIsLoading((prev) => ({
        ...prev,
        isSubmitting: true,
      }));
      await mutateVehicle({
        variables: {
          updateRiderVehicleDetailsId: userId,
          vehicleDetails: {
            ...formData,
            number: plateNumber,
          },
        },
      });
    } catch (submitError) {
      if (__DEV__) {
        console.warn("Vehicle submit error:", submitError);
      }
    } finally {
      setIsLoading((prev) => ({
        ...prev,
        isSubmitting: false,
      }));
    }
  };

  useEffect(() => {
    const existingImage = dataProfile?.vehicleDetails?.image ?? "";
    setUploadedImageUrl(existingImage || null);
    setFormData({
      number: dataProfile?.vehicleDetails?.number ?? "",
      image: existingImage,
    });
  }, [dataProfile?.vehicleDetails]);

  const activeImageUrl = uploadedImageUrl || formData.image;

  return (
    <View className="w-full">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View className="flex flex-col justify-between w-full p-2 mt-0">
            <FormHeader title={t("Vehicle Plate")} />
            <View>
              <View className="flex flex-col w-full my-2">
                <Text style={{ color: appTheme.fontMainColor }}>
                  {t("Plate No")}
                </Text>
                <TextInput
                  value={formData.number}
                  onChangeText={(plateNo) =>
                    handleInputChange("number", plateNo)
                  }
                  placeholder={t("Plate No")}
                  placeholderTextColor={appTheme.fontSecondColor}
                  style={{
                    borderColor: appTheme.borderLineColor,
                    color: appTheme.fontMainColor,
                    backgroundColor: appTheme.themeBackground,
                    textAlign: I18nManager.isRTL ? "right" : "left",
                  }}
                  className="w-full rounded-md border p-3 my-2"
                />
              </View>

              <View className="flex flex-col w-full my-2">
                <Text style={{ color: appTheme.fontMainColor }}>
                  {t("Add Registration Document")}
                </Text>
                {!activeImageUrl ? (
                  <TouchableOpacity
                    accessibilityRole="button"
                    disabled={isLoading.isUploading}
                    className="w-full rounded-md border border-dashed p-3 h-28 items-center justify-center my-2"
                    style={{
                      borderColor: appTheme.borderLineColor,
                      backgroundColor: appTheme.themeBackground,
                    }}
                    onPress={pickImage}
                  >
                    {isLoading.isUploading ? (
                      <MotiView>
                        <Skeleton
                          width={50}
                          height={50}
                          colorMode={currentTheme === "dark" ? "dark" : "light"}
                        />
                      </MotiView>
                    ) : (
                      <UploadIcon />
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
                        {t("Registration Document")}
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
      </KeyboardAvoidingView>
    </View>
  );
}