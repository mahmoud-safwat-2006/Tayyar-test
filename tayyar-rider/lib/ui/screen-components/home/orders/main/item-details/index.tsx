import { ConfigurationContext } from "@/lib/context/global/configuration.context";
import { useApptheme } from "@/lib/context/global/theme.context";
import { IOrder } from "@/lib/utils/interfaces/order.interface";
import { orderItemsTotal, orderItemTotal } from "@/lib/utils/methods";
import { useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Image, Text, View } from "react-native";

const formatAmount = (amount: number) => Number((amount ?? 0).toFixed(2));

const ItemDetails = ({
  orderData: order,
}: {
  orderData?: IOrder;
  tab?: string;
}) => {
  // Hooks
  const { appTheme } = useApptheme();
  const { t } = useTranslation();
  const configuration = useContext(ConfigurationContext);

  const itemAmount = useMemo(() => {
    return orderItemsTotal(order?.items);
  }, [order?.items]);

  if (!order) return null;

  const currencySymbol = configuration?.currencySymbol ?? "EGP";

  return (
    <View className="pb-4">
      <View className="flex-row justify-between items-center">
        <Text
          className="font-[Inter] text-[11px] font-medium"
          style={{ color: appTheme.fontSecondColor }}
        >
          {t("ITEMS AND QUANTITY")}
        </Text>
        <Text
          className="font-[Inter] text-[11px] font-medium"
          style={{ color: appTheme.fontSecondColor }}
        >
          {t("PRICE")}
        </Text>
      </View>

      <View className="mt-2 gap-y-3">
        {order.items?.map((item, itemIndex) => {
          return (
            <View
              key={`${item.title ?? "item"}-${item.variation?.title ?? ""}-${itemIndex}`}
              className="flex-row justify-between items-start gap-x-2"
            >
              <View
                className="h-[3.8rem] w-[3.8rem] overflow-hidden rounded-md justify-center items-center"
                style={{
                  backgroundColor: appTheme.themeBackground,
                }}
              >
                {item?.image ? (
                  <Image
                    source={{ uri: item.image }}
                    style={{ width: "100%", height: "100%" }}
                    resizeMode="cover"
                  />
                ) : null}
              </View>

              <View className="flex-1">
                <Text
                  className="font-[Inter] text-[14px] font-semibold"
                  style={{ color: appTheme.fontMainColor }}
                >
                  {item?.title ?? "-"}
                </Text>

                {item?.description ? (
                  <Text
                    className="font-[Inter] text-[12px] font-semibold"
                    style={{ color: appTheme.fontSecondColor }}
                  >
                    {item.description}
                  </Text>
                ) : null}

                <Text
                  className="font-[Inter] text-[12px] font-semibold"
                  style={{ color: appTheme.fontMainColor }}
                >
                  x{item?.quantity ?? 0}
                </Text>

                {/* Variation */}
                {item?.variation ? (
                  <View className="flex-row items-center gap-2">
                    <Text style={{ color: appTheme.fontMainColor }}>
                      {item.variation.title}
                    </Text>
                    <Text style={{ color: appTheme.fontMainColor }}>
                      {currencySymbol}
                      {formatAmount(item.variation.price ?? 0)}
                    </Text>
                  </View>
                ) : null}

                {/* Addons */}
                <View>
                  {item?.addons?.map((addon, addonIndex) => (
                    <View key={addon._id ?? `addon-${addonIndex}`}>
                      {addon?.options?.map((option, optionIndex) => (
                        <View
                          key={option._id ?? `option-${optionIndex}`}
                          className="flex-row items-center gap-2"
                        >
                          <Text style={{ color: appTheme.fontMainColor }}>
                            {option.title}
                          </Text>
                          <Text style={{ color: appTheme.fontMainColor }}>
                            ({formatAmount(option?.price ?? 0)}
                            {currencySymbol})
                          </Text>
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
              </View>

              <View>
                <Text
                  className="font-[Inter] text-[14px] font-semibold"
                  style={{ color: appTheme.fontMainColor }}
                >
                  {currencySymbol}
                  {formatAmount(orderItemTotal(item))}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Divider */}
      <View
        className="w-full h-[1px] my-4"
        style={{ backgroundColor: appTheme.horizontalLine }}
      />

      {/* Order Amount */}
      <View className="flex-row justify-between mb-4">
        <Text
          className="font-[Inter] text-[16px] font-medium"
          style={{ color: appTheme.fontSecondColor }}
        >
          {t("Total")}
        </Text>
        <View className="flex-row gap-x-1">
          <Text
            className="font-[Inter] font-semibold"
            style={{ color: appTheme.fontMainColor }}
          >
            {currencySymbol}
            {formatAmount(itemAmount)}
          </Text>
        </View>
      </View>
    </View>
  );
};

export default ItemDetails;