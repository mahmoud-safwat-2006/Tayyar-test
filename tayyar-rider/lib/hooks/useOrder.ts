import { ApolloError, useMutation } from "@apollo/client";
import { useNavigation } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { ASSIGN_ORDER } from "../apollo/mutations/order.mutation";
import UserContext from "../context/global/user.context";
import { FlashMessageComponent } from "../ui/useable-components";
import { IOrder } from "../utils/interfaces/order.interface";
import { getRemainingAcceptingTime } from "../utils/methods";

const formatCountdown = (totalSeconds: number): string => {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const useOrder = (order: IOrder) => {
  const { t } = useTranslation();
  const { refetchAssigned } = useContext(UserContext);
  const navigation = useNavigation();
  const router = useRouter();

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const remainingRef = useRef(0);
  const [time, setTime] = useState("00:00");

  useEffect(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (!order?.acceptedAt) {
      remainingRef.current = 0;
      setTime("00:00");
      return;
    }

    const remainingSeconds = getRemainingAcceptingTime(order.acceptedAt);
    if (remainingSeconds <= 0) {
      remainingRef.current = 0;
      setTime("00:00");
      return;
    }

    remainingRef.current = remainingSeconds;
    setTime(formatCountdown(remainingSeconds));

    timerRef.current = setInterval(() => {
      remainingRef.current = Math.max(0, remainingRef.current - 1);
      setTime(formatCountdown(remainingRef.current));

      if (remainingRef.current <= 0) {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        refetchAssigned();
      }
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [order?.acceptedAt, refetchAssigned]);

  function onCompleted(result: { assignOrder?: unknown } | null | undefined) {
    if (result?.assignOrder) {
      refetchAssigned();
      FlashMessageComponent({
        message: t("Order has been assigned to you."),
      });
      router.replace("/(tabs)/home/orders/processing");
    }
  }

  function onError({ graphQLErrors, networkError }: ApolloError) {
    let message = t("Unknown error occurred");
    if (graphQLErrors?.length) {
      message = graphQLErrors.map((err) => err.message).join(", ");
    } else if (networkError) {
      message = t("Internal Server Error");
    }

    FlashMessageComponent({ message });
  }

  const [mutateAssignOrder, { loading: loadingAssignOrder }] = useMutation(
    ASSIGN_ORDER,
    {
      onCompleted,
      onError,
    }
  );

  return {
    navigation,
    time,
    mutateAssignOrder,
    loadingAssignOrder,
  };
};

export default useOrder;