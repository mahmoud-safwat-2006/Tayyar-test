import { useMutation } from "@apollo/client";
import { useTranslation } from "react-i18next";
import { PICK_UP_ORDER } from "../apollo/mutations/order.mutation";
import { FlashMessageComponent } from "../ui/useable-components";

export default function useOrderPickedUp() {
  const { t } = useTranslation();
  const [mutatePickedUp, { loading, error }] = useMutation(PICK_UP_ORDER);

  const pickedUpOrderFunc = async (_id: string) => {
    try {
      await mutatePickedUp({ variables: { _id } });
    } catch {
      FlashMessageComponent({ message: t("Failed to update order status") });
    }
  };

  return { loading, error, pickedUp: pickedUpOrderFunc };
}
