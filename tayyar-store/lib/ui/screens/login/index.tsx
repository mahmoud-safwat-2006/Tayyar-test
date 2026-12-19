// Core
import { Formik } from "formik";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  I18nManager,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Icon from "react-native-vector-icons/FontAwesome6";

// Context & Hooks
import { useStoreMode } from "@/lib/context/global/store-mode.context";
import { useApptheme } from "@/lib/context/theme.context";
import useLogin from "@/lib/hooks/useLogin";

// Mode, Schemas, Interfaces & Components
import { STORE_SERVER_MODES, StoreServerMode } from "@/lib/mode/store-mode";
import { ILoginInitialValues } from "@/lib/utils/interfaces";
import { SignInSchema } from "@/lib/utils/schema";
import { CustomContinueButton } from "../../useable-components";

const getInitialCredentials = (mode: StoreServerMode): ILoginInitialValues => {
  if (!__DEV__) {
    return { username: "", password: "" };
  }

  return mode === STORE_SERVER_MODES.MULTI
    ? {
        username:
          process.env.EXPO_PUBLIC_MULTI_VENDOR_STORE_DEMO_USERNAME ?? "",
        password:
          process.env.EXPO_PUBLIC_MULTI_VENDOR_STORE_DEMO_PASSWORD ?? "",
      }
    : {
        username:
          process.env.EXPO_PUBLIC_SINGLE_VENDOR_STORE_DEMO_USERNAME ?? "",
        password:
          process.env.EXPO_PUBLIC_SINGLE_VENDOR_STORE_DEMO_PASSWORD ?? "",
      };
};

const LoginScreen = () => {
  // States
  const [passwordVisible, setPasswordVisible] = useState(false);

  // Hooks
  const { appTheme } = useApptheme();
  const { t } = useTranslation();
  const { isLogging, onLogin } = useLogin();
  const { isModeToggleEnabled, isSwitchingMode, mode, selectMode } =
    useStoreMode();
  const loginInitialValues = useMemo(() => getInitialCredentials(mode), [mode]);

  // Handlers
  const onLoginHandler = async (creds: ILoginInitialValues) => {
    await onLogin(creds.username.trim(), creds.password);
  };

  const onSelectMode = async (nextMode: StoreServerMode) => {
    if (isLogging || isSwitchingMode) return;
    await selectMode(nextMode);
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 justify-center h-full w-full"
      style={{ backgroundColor: appTheme.themeBackground }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: appTheme.themeBackground,
        }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          <Formik
            initialValues={loginInitialValues}
            enableReinitialize
            validationSchema={SignInSchema}
            onSubmit={onLoginHandler}
          >
            {({
              handleChange,
              handleBlur,
              handleSubmit,
              values,
              errors,
              touched,
            }) => (
              <View className="flex-1 items-center">
                {isModeToggleEnabled && (
                  <View
                    className="flex-row self-stretch"
                    style={{
                      minHeight: 56,
                      borderBottomColor: appTheme.borderLineColor,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                    }}
                  >
                    {[
                      {
                        label: t("Multi Vendor"),
                        value: STORE_SERVER_MODES.MULTI,
                      },
                      {
                        label: t("Single Vendor"),
                        value: STORE_SERVER_MODES.SINGLE,
                      },
                    ].map((option) => {
                      const selected = mode === option.value;
                      return (
                        <TouchableOpacity
                          key={option.value}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          disabled={isLogging || isSwitchingMode}
                          onPress={() => void onSelectMode(option.value)}
                          className="flex-1 flex-row items-center justify-center gap-2 px-2"
                          style={{
                            backgroundColor: selected
                              ? `${appTheme.primary}12`
                              : "transparent",
                            borderBottomColor: selected
                              ? appTheme.primary
                              : "transparent",
                            borderBottomWidth: 2,
                            opacity: isLogging || isSwitchingMode ? 0.65 : 1,
                          }}
                        >
                          <Icon
                            name={
                              option.value === STORE_SERVER_MODES.MULTI
                                ? "grip"
                                : "store"
                            }
                            size={16}
                            color={
                              selected
                                ? appTheme.primary
                                : appTheme.fontSecondColor
                            }
                          />
                          <Text
                            className="text-center text-sm font-semibold"
                            style={{
                              color: selected
                                ? appTheme.primary
                                : appTheme.fontSecondColor,
                            }}
                          >
                            {option.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                <View className="flex-1 w-full p-5 items-center justify-center gap-y-2">
                  <Image
                    accessibilityLabel={t("Store app logo")}
                    accessibilityRole="image"
                    // eslint-disable-next-line @typescript-eslint/no-require-imports
                    source={require("@/lib/assets/images/icon.png")}
                    resizeMode="contain"
                    style={{
                      width: 128,
                      height: 128,
                      borderRadius: 28,
                      marginBottom: 16,
                    }}
                  />

                  <Icon name="envelope" size={30} color={appTheme.primary} />

                  <Text
                    className="text-center text-xl font-semibold"
                    style={{ color: appTheme.fontMainColor }}
                  >
                    {t("Enter Your Credentials to login")}
                  </Text>
                  <Text
                    className="text-center text-sm mb-5"
                    style={{ color: appTheme.fontSecondColor }}
                  >
                    {t("We'll check if you have an account")}
                  </Text>

                  <View
                    className="flex-row items-center border rounded-lg px-3 mb-[-4]"
                    style={{
                      backgroundColor: appTheme.themeBackground,
                      borderColor: appTheme.borderLineColor,
                    }}
                  >
                    <TextInput
                      className="flex-1 h-12 text-base"
                      style={{
                        color: appTheme.fontMainColor,
                        textAlign: I18nManager.isRTL ? "right" : "left",
                      }}
                      placeholder={t("Username or Email")}
                      placeholderTextColor={appTheme.fontSecondColor}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      value={values.username}
                      onChangeText={handleChange("username")}
                      onBlur={handleBlur("username")}
                    />
                  </View>
                  {touched.username && errors.username && (
                    <Text
                      style={{
                        color: appTheme.textErrorColor,
                        marginBottom: 8,
                        fontSize: 14,
                      }}
                    >
                      {t(errors.username)}
                    </Text>
                  )}

                  <View
                    className="flex-row items-center border rounded-lg px-3 mb-[-4]"
                    style={{
                      backgroundColor: appTheme.themeBackground,
                      borderColor: appTheme.borderLineColor,
                    }}
                  >
                    <TextInput
                      className="flex-1 h-12 text-base"
                      style={{
                        color: appTheme.fontMainColor,
                        textAlign: I18nManager.isRTL ? "right" : "left",
                      }}
                      placeholder={t("Password")}
                      placeholderTextColor={appTheme.fontSecondColor}
                      autoCapitalize="none"
                      autoCorrect={false}
                      secureTextEntry={!passwordVisible}
                      value={values.password}
                      onChangeText={handleChange("password")}
                      onBlur={handleBlur("password")}
                    />
                    <TouchableOpacity
                      onPress={() => setPasswordVisible(!passwordVisible)}
                      className="ms-2"
                    >
                      <Icon
                        name={passwordVisible ? "eye-slash" : "eye"}
                        size={14}
                        color={appTheme.fontMainColor}
                      />
                    </TouchableOpacity>
                  </View>

                  {touched.password && errors.password && (
                    <Text
                      style={{
                        color: appTheme.textErrorColor,
                        marginBottom: 8,
                        fontSize: 14,
                      }}
                    >
                      {t(errors.password)}
                    </Text>
                  )}

                  <CustomContinueButton
                    title={t("Login")}
                    disabled={isLogging || isSwitchingMode}
                    isLoading={isLogging}
                    onPress={() => handleSubmit()}
                  />
                </View>
              </View>
            )}
          </Formik>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
};

export default LoginScreen;
