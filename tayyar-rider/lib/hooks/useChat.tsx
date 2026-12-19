import { useMutation, useQuery } from "@apollo/client";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useContext, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";

import {
  SEND_CHAT_MESSAGE,
  SINGLE_VENDOR_SEND_CHAT_MESSAGE,
} from "@/lib/apollo/mutations/chat.mutation";
import { UPLOAD_IMAGE_TO_S3 } from "@/lib/apollo/mutations/rider.mutation";
import { CHAT, SINGLE_VENDOR_CHAT } from "@/lib/apollo/queries/chat.query";
import {
  SINGLE_VENDOR_SUBSCRIPTION_NEW_MESSAGE,
  SUBSCRIPTION_NEW_MESSAGE,
} from "@/lib/apollo/subscriptions";
import { useChatNotifications } from "@/lib/context/global/chat-notification.context";
import { useRiderMode } from "@/lib/context/global/rider-mode.context";
import { RIDER_SERVER_MODES } from "@/lib/mode/rider-mode";
import { parseTimestamp } from "@/lib/utils/methods/date-time";
import UserContext from "../context/global/user.context";

export interface IChatUser {
  _id: string;
  name: string;
}

export interface IChatMessage {
  _id: string;
  text: string;
  image?: string;
  createdAt: Date;
  user: IChatUser;
}

interface IRawChatMessage {
  id?: string | null;
  _id?: string | null;
  message?: string | null;
  text?: string | null;
  image?: string | null;
  createdAt?: string | number | Date | null;
  user?: {
    id?: string | null;
    _id?: string | null;
    name?: string | null;
  } | null;
}

interface ChatQueryData {
  chat?: IRawChatMessage[];
}

interface SendChatMutationResult {
  sendChatMessage?: {
    success?: boolean;
    message?: string | null;
  } | null;
}

interface NewMessageSubscriptionData {
  subscriptionNewMessage?: IRawChatMessage | null;
}

export const useChatScreen = () => {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const orderId = Array.isArray(params.id) ? params.id[0] : params.id;

  const { dataProfile } = useContext(UserContext);
  const { mode } = useRiderMode();
  const { markChatRead } = useChatNotifications();
  const isSingleVendor = mode === RIDER_SERVER_MODES.SINGLE;
  const supportsImageMessages = !isSingleVendor;

  const [messages, setMessages] = useState<IChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [image, setImage] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const normalizeMessages = useCallback(
    (incomingMessages: Array<IRawChatMessage | IChatMessage> = []): IChatMessage[] => {
      const uniqueMessages = new Map<string, IChatMessage>();

      incomingMessages.forEach((rawMessage, index) => {
        if (!rawMessage) return;
        const raw = rawMessage as IRawChatMessage;
        const parsedDate = parseTimestamp(raw.createdAt) ?? new Date();
        const normalizedMessage: IChatMessage = {
          _id: String(
            raw.id ??
              raw._id ??
              `${parsedDate.getTime()}-${index}`
          ),
          text: raw.message ?? raw.text ?? "",
          image: raw.image || undefined,
          createdAt: parsedDate,
          user: {
            _id: String(raw.user?.id ?? raw.user?._id ?? ""),
            name: raw.user?.name ?? "",
          },
        };

        uniqueMessages.set(normalizedMessage._id, normalizedMessage);
      });

      return Array.from(uniqueMessages.values()).sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
      );
    },
    []
  );

  const { subscribeToMore: subscribeToMessages, data: chatData } =
    useQuery<ChatQueryData>(isSingleVendor ? SINGLE_VENDOR_CHAT : CHAT, {
      variables: { order: orderId },
      skip: !orderId,
      fetchPolicy: "network-only",
    });

  const [send] = useMutation<SendChatMutationResult>(
    isSingleVendor ? SINGLE_VENDOR_SEND_CHAT_MESSAGE : SEND_CHAT_MESSAGE,
    {
      onCompleted: (data) => {
        const messageResult = data?.sendChatMessage;
        if (messageResult && messageResult.success === false) {
          Alert.alert(
            t("Error"),
            messageResult.message || t("Something went wrong")
          );
        }
      },
      onError: (error) => {
        Alert.alert(t("Error"), error?.message || t("Something went wrong"));
      },
    }
  );

  const [uploadImage] = useMutation<{
    uploadImageToS3?: { imageUrl?: string | null } | null;
  }>(UPLOAD_IMAGE_TO_S3);

  const onSend = () => {
    const trimmed = inputMessage.trim();
    if (!trimmed || !orderId || !dataProfile?._id) return;

    const newMessage: IChatMessage = {
      _id: `local-${Date.now()}`,
      text: trimmed,
      createdAt: new Date(),
      user: {
        _id: dataProfile._id,
        name: dataProfile.name ?? "",
      },
    };

    setMessages((previousMessages) =>
      normalizeMessages([newMessage, ...previousMessages])
    );

    void send({
      variables: {
        orderId: String(orderId),
        messageInput: {
          message: trimmed,
          user: {
            id: String(dataProfile._id),
            name: String(dataProfile.name ?? ""),
          },
        },
      },
    });
    setInputMessage("");
    setImage([]);
  };

  const sendImageMessage = (imageUrl: string) => {
    if (!orderId || !dataProfile?._id) return;

    const newMessage: IChatMessage = {
      _id: `local-${Date.now()}`,
      text: "",
      image: imageUrl,
      createdAt: new Date(),
      user: {
        _id: dataProfile._id,
        name: dataProfile.name ?? "",
      },
    };

    setMessages((previousMessages) =>
      normalizeMessages([newMessage, ...previousMessages])
    );

    void send({
      variables: {
        orderId: String(orderId),
        messageInput: {
          message: "",
          image: imageUrl,
          user: {
            id: String(dataProfile._id),
            name: String(dataProfile.name ?? ""),
          },
        },
      },
    });
  };

  const pickImage = async () => {
    if (!supportsImageMessages || uploading) return;

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        t("Permission Required"),
        t("Please allow photo library access to attach images.")
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.6,
      base64: true,
    });

    if (result.canceled) return;
    const asset = result.assets?.[0];
    if (!asset?.base64) return;

    const mimeType = asset.mimeType || "image/jpeg";

    try {
      setUploading(true);
      const { data } = await uploadImage({
        variables: { image: `data:${mimeType};base64,${asset.base64}` },
      });
      const imageUrl = data?.uploadImageToS3?.imageUrl;
      if (!imageUrl) {
        throw new Error(t("Image upload failed"));
      }
      sendImageMessage(imageUrl);
    } catch (error) {
      const errorMessage =
        error instanceof Error && error.message
          ? error.message
          : t("Image upload failed");
      Alert.alert(t("Error"), errorMessage);
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    if (orderId) {
      markChatRead(String(orderId));
    }
  }, [markChatRead, orderId]);

  useEffect(() => {
    if (!orderId) return;

    const unsubscribe = subscribeToMessages<NewMessageSubscriptionData>({
      document: isSingleVendor
        ? SINGLE_VENDOR_SUBSCRIPTION_NEW_MESSAGE
        : SUBSCRIPTION_NEW_MESSAGE,
      variables: { order: orderId },
      updateQuery: (prev, { subscriptionData }) => {
        const incoming = subscriptionData?.data?.subscriptionNewMessage;
        if (!incoming) return prev;
        return {
          chat: [incoming, ...(prev?.chat ?? [])],
        };
      },
    });

    return unsubscribe;
  }, [isSingleVendor, orderId, subscribeToMessages]);

  useEffect(() => {
    if (chatData) {
      setMessages(normalizeMessages(chatData.chat ?? []));
      if (orderId) {
        markChatRead(String(orderId));
      }
    }
  }, [chatData, markChatRead, normalizeMessages, orderId]);

  return {
    messages,
    onSend,
    pickImage,
    uploading,
    supportsImageMessages,
    image,
    setImage,
    inputMessage,
    setInputMessage,
    profile: dataProfile,
  };
};