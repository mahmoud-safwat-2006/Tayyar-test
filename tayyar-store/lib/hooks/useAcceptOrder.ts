import { useMutation } from "@apollo/client";
import { useTranslation } from "react-i18next";
import { ACCEPT_ORDER } from "../apollo/mutations/order.mutation";
import { FlashMessageComponent } from "../ui/useable-components";

export default function useAcceptOrder() {
  const { t } = useTranslation();
  const [mutateAccept, { loading, error }] = useMutation(ACCEPT_ORDER);

  const acceptOrderFunc = async (_id: string, time: string) => {
    const preparationTime = new Date(
      Date.now() + (parseInt(time, 10) || 0) * 60000,
    ).toISOString();

    try {
      await mutateAccept({
        variables: { _id, time },
        optimisticResponse: {
          acceptOrder: {
            __typename: "Order",
            _id,
            orderStatus: "ACCEPTED",
            preparationTime,
            eta: null,
          },
        },
        update: (cache) => {
          const cacheId = cache.identify({ __typename: "Order", _id });
          if (!cacheId) return;

          cache.modify({
            id: cacheId,
            fields: {
              orderStatus: () => "ACCEPTED",
              preparationTime: () => preparationTime,
              isRinged: () => false,
            },
          });
        },
      });
    } catch (err) {
      FlashMessageComponent({ message: t("Failed to accept order") });
      throw err;
    }
  };

  return { loading, error, acceptOrder: acceptOrderFunc };
}
