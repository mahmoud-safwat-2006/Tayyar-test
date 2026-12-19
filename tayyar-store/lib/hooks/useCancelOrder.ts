import { useMutation } from "@apollo/client";
import { useTranslation } from "react-i18next";
import { CANCEL_ORDER } from "../apollo/mutations/order.mutation";
import { FlashMessageComponent } from "../ui/useable-components";

export default function useCancelOrder() {
  const { t } = useTranslation();
  const [mutateCancel, { loading, error }] = useMutation(CANCEL_ORDER);

  const cancelOrderFunc = async (_id: string, reason: string) => {
    try {
      await mutateCancel({
        variables: { _id, reason },
        update: (cache) => {
          const cacheId = cache.identify({ __typename: "Order", _id });
          if (!cacheId) return;

          cache.modify({
            id: cacheId,
            fields: {
              orderStatus: () => "CANCELLED",
              isRinged: () => false,
            },
          });
        },
      });
    } catch {
      FlashMessageComponent({ message: t("Failed to cancel order") });
    }
  };

  return { loading, error, cancelOrder: cancelOrderFunc };
}
