import { FontAwesome, Ionicons } from "@expo/vector-icons";
import { ComponentProps, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  I18nManager,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Actions,
  Bubble,
  Composer,
  GiftedChat,
  InputToolbar,
} from "react-native-gifted-chat";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useApptheme } from "@/lib/context/global/theme.context";
import { useChatScreen } from "@/lib/hooks/useChat";

type GiftedChatComponentProps = ComponentProps<typeof GiftedChat>;
type ActionsComponentProps = ComponentProps<typeof Actions>;
type InputToolbarComponentProps = ComponentProps<typeof InputToolbar>;
type BubbleComponentProps = ComponentProps<typeof Bubble>;
type MessageImageRenderProps = Parameters<
  NonNullable<GiftedChatComponentProps["renderMessageImage"]>
>[0];

interface ScrollableMessageContainer {
  scrollToOffset?: (params: { offset: number; animated?: boolean }) => void;
}

export default function ChatMain() {
  const { appTheme, currentTheme } = useApptheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const messageContainerRef = useRef<ScrollableMessageContainer | null>(null);
  const isAndroid = Platform.OS === "android";
  const isIOS = Platform.OS === "ios";

  const {
    messages,
    onSend,
    pickImage,
    supportsImageMessages,
    uploading,
    inputMessage,
    setInputMessage,
    profile,
  } = useChatScreen();

  useEffect(() => {
    if (!messages?.length) return;

    requestAnimationFrame(() => {
      messageContainerRef.current?.scrollToOffset?.({
        offset: 0,
        animated: true,
      });
    });
  }, [messages]);

  useEffect(() => {
    if (!isAndroid) return;

    const scrollToLatestMessage = () => {
      requestAnimationFrame(() => {
        messageContainerRef.current?.scrollToOffset?.({
          offset: 0,
          animated: true,
        });
      });
    };

    const showSubscription = Keyboard.addListener(
      "keyboardDidShow",
      scrollToLatestMessage,
    );
    const hideSubscription = Keyboard.addListener(
      "keyboardDidHide",
      scrollToLatestMessage,
    );

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [isAndroid]);

  const renderSend = () => {
    const canSend = Boolean(inputMessage.trim());
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        disabled={!canSend}
        style={[
          styles.sendButtonWrap,
          {
            backgroundColor: appTheme.primary,
            opacity: canSend ? 1 : 0.6,
          },
        ]}
        onPress={onSend}
      >
        <Ionicons
          size={22}
          name="send"
          color="#111827"
          style={[
            styles.sendIcon,
            I18nManager.isRTL && { transform: [{ scaleX: -1 }] },
          ]}
        />
      </TouchableOpacity>
    );
  };

  const renderActions = (props: ActionsComponentProps) => (
    <Actions
      {...props}
      containerStyle={[
        styles.actionButton,
        {
          backgroundColor:
            currentTheme === "dark" ? "#1F2937" : appTheme.screenBackground,
          borderColor: appTheme.borderLineColor,
        },
      ]}
      icon={() => (
        <Ionicons name="image-outline" size={24} color={appTheme.primary} />
      )}
      onPressActionButton={pickImage}
    />
  );

  const renderMessageImage = (props: MessageImageRenderProps) => {
    const uri = props?.currentMessage?.image;
    if (!uri) return null;

    return (
      <Image source={{ uri }} resizeMode="cover" style={styles.messageImage} />
    );
  };

  const renderChatFooter = () => {
    if (!uploading) return null;

    return (
      <View style={styles.uploadingFooter}>
        <ActivityIndicator size="small" color={appTheme.primary} />
        <Text style={{ color: appTheme.fontMainColor }}>
          {t("Uploading image...")}
        </Text>
      </View>
    );
  };

  const renderInputToolbar = (props: InputToolbarComponentProps) => (
    <InputToolbar
      {...props}
      containerStyle={{
        backgroundColor: appTheme.themeBackground,
        borderTopColor: appTheme.borderLineColor,
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 10,
        paddingTop: 8,
        paddingBottom: isAndroid ? 4 : Math.max(insets.bottom, 6),
      }}
      primaryStyle={styles.inputPrimary}
      renderComposer={(composerProps) => (
        <Composer
          {...composerProps}
          placeholderTextColor={appTheme.secondaryTextColor}
          textInputStyle={{
            color: appTheme.fontMainColor,
            backgroundColor: appTheme.themeBackground,
            borderColor: appTheme.borderLineColor,
            borderWidth: StyleSheet.hairlineWidth,
            borderRadius: 24,
            paddingHorizontal: 16,
            paddingTop: 11,
            paddingBottom: 11,
            marginLeft: 0,
            marginTop: 0,
            marginBottom: 0,
            minHeight: 48,
            lineHeight: 20,
          }}
          textInputProps={{
            ...composerProps.textInputProps,
            textAlignVertical: "center",
          }}
        />
      )}
      wrapperStyle={styles.inputWrapper}
    />
  );

  const renderBubble = (props: BubbleComponentProps) => (
    <Bubble
      {...props}
      textStyle={{
        right: {
          color: appTheme.fontMainColor,
          paddingVertical: 2,
          paddingHorizontal: 8,
        },
        left: {
          color: "#111827",
          paddingVertical: 2,
          paddingHorizontal: 8,
        },
      }}
      wrapperStyle={{
        right: {
          ...styles.bubbleRight,
          backgroundColor: appTheme.themeBackground,
          borderWidth: currentTheme === "dark" ? 1 : 0,
          borderColor: appTheme.borderLineColor,
        },
        left: {
          ...styles.bubbleLeft,
          backgroundColor: appTheme.primary,
        },
      }}
      usernameStyle={{ color: appTheme.secondaryTextColor }}
    />
  );

  const scrollToBottomComponent = () => (
    <FontAwesome
      name="angle-double-down"
      size={22}
      color={appTheme.primary}
    />
  );

  const listViewProps = {
    keyboardDismissMode: isIOS ? "interactive" : "on-drag",
    maintainVisibleContentPosition: {
      minIndexForVisible: 0,
    },
    showsVerticalScrollIndicator: false,
  } as GiftedChatComponentProps["listViewProps"];

  return (
    <KeyboardAvoidingView
      style={[
        styles.chatContainer,
        { backgroundColor: appTheme.screenBackground },
      ]}
      behavior={isIOS ? "padding" : undefined}
      enabled={isIOS}
      keyboardVerticalOffset={0}
    >
      <GiftedChat
        messages={messages}
        messageContainerRef={
          messageContainerRef as GiftedChatComponentProps["messageContainerRef"]
        }
        user={{
          _id: profile?._id ?? "",
          name: profile?.name,
        }}
        alwaysShowSend
        renderBubble={renderBubble}
        renderInputToolbar={renderInputToolbar}
        renderActions={supportsImageMessages ? renderActions : undefined}
        renderMessageImage={renderMessageImage}
        renderChatFooter={renderChatFooter}
        renderSend={renderSend}
        isScrollToBottomEnabled
        scrollToBottomComponent={scrollToBottomComponent}
        renderAvatar={null}
        renderUsernameOnMessage
        inverted
        isKeyboardInternallyHandled={!isIOS}
        timeTextStyle={{
          left: { color: "#1F2937" },
          right: { color: appTheme.primary },
        }}
        placeholder={t("Chats Here")}
        keyboardShouldPersistTaps="handled"
        bottomOffset={0}
        minComposerHeight={44}
        maxComposerHeight={120}
        text={inputMessage ?? ""}
        onInputTextChanged={(text) => setInputMessage(String(text ?? ""))}
        textInputProps={{
          placeholderTextColor: appTheme.secondaryTextColor,
        }}
        messagesContainerStyle={{
          backgroundColor: appTheme.screenBackground,
          paddingBottom: 12,
        }}
        listViewProps={listViewProps}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    marginEnd: 10,
    marginBottom: 2,
  },
  chatContainer: {
    flex: 1,
    marginBottom: 0,
  },
  inputPrimary: {
    alignItems: "center",
    minHeight: 60,
  },
  inputWrapper: {
    alignItems: "center",
  },
  messageImage: {
    width: 160,
    height: 160,
    borderRadius: 12,
    margin: 3,
  },
  sendIcon: {
    margin: 0,
    transform: [{ translateX: 1 }],
  },
  sendButtonWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginStart: 10,
    marginEnd: 2,
    marginBottom: 1,
  },
  uploadingFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
  },
  bubbleRight: {
    padding: 5,
    marginBottom: 5,
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
    borderBottomLeftRadius: 15,
    borderBottomRightRadius: 0,
  },
  bubbleLeft: {
    padding: 5,
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 15,
  },
});