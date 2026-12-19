import { useApptheme } from "@/lib/context/theme.context";
import { IOrder } from "@/lib/utils/interfaces/order.interface";
import { linkToMapsApp } from "@/lib/utils/methods";
import { parseTimestamp } from "@/lib/utils/methods/date-time";
import {
  I18nManager,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

interface IOrderFactProps {
  label: string;
  value: string;
  isRTL: boolean;
}

const OrderFact = ({ label, value, isRTL }: IOrderFactProps) => {
  const { appTheme } = useApptheme();

  return (
    <View style={{ flex: 1, minWidth: "45%" }}>
      <Text
        style={{
          color: appTheme.fontSecondColor,
          fontSize: 12,
          textAlign: isRTL ? "right" : "left",
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          color: appTheme.fontMainColor,
          fontSize: 14,
          fontWeight: "600",
          marginTop: 2,
          textAlign: isRTL ? "right" : "left",
        }}
      >
        {value}
      </Text>
    </View>
  );
};

const formatDateTime = (value: unknown, locale: string) =>
  parseTimestamp(value)?.toLocaleString(locale, {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
  }) ?? "—";

const NewOrderOverview = ({ order }: { order: IOrder }) => {
  const { appTheme, currentTheme } = useApptheme();
  const { i18n, t } = useTranslation();
  const isRTL = i18n.dir() === "rtl" || i18n.language?.startsWith("ar");
  const locale = isRTL ? "ar-EG" : "en-US";
  const rowDirection =
    isRTL !== I18nManager.isRTL ? "row-reverse" : ("row" as const);
  const accentTextColor =
    currentTheme === "dark" ? appTheme.primary : appTheme.orderComplete;

  const createdAt = parseTimestamp(order.createdAt);
  const orderDate = parseTimestamp(order.orderDate);
  const isScheduled = Boolean(
    createdAt &&
      orderDate &&
      orderDate.getTime() > createdAt.getTime() + 5 * 60 * 1000,
  );
  const timing = isScheduled
    ? `${t("Scheduled")} · ${formatDateTime(order.orderDate, locale)}`
    : t("ASAP");
  const totalItems = (order.items ?? []).reduce(
    (total, item) => total + (item?.quantity ?? 0),
    0,
  );
  const address =
    order.deliveryAddress?.deliveryAddress ||
    order.deliveryAddress?.label ||
    "—";
  const deliveryInstructions = order.deliveryAddress?.details?.trim();
  const [rawLongitude, rawLatitude] =
    order.deliveryAddress?.location?.coordinates ?? [];
  const latitude =
    rawLatitude !== undefined && rawLatitude !== null
      ? Number(rawLatitude)
      : Number.NaN;
  const longitude =
    rawLongitude !== undefined && rawLongitude !== null
      ? Number(rawLongitude)
      : Number.NaN;
  const canOpenMap =
    !order.isPickedUp &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    !(latitude === 0 && longitude === 0);

  const openMap = () => {
    if (!canOpenMap) return;
    linkToMapsApp({ latitude, longitude }, address);
  };

  return (
    <View
      style={{
        borderColor: appTheme.borderLineColor,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderTopWidth: StyleSheet.hairlineWidth,
        gap: 12,
        marginTop: 16,
        paddingVertical: 16,
      }}
    >
      <View
        style={{
          flexDirection: rowDirection,
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <OrderFact
          label={t("Order received")}
          value={formatDateTime(order.createdAt, locale)}
          isRTL={isRTL}
        />
        <OrderFact label={t("Order timing")} value={timing} isRTL={isRTL} />
        <OrderFact
          label={t("Order type")}
          value={t(order.isPickedUp ? "Pickup Order" : "Delivery Order")}
          isRTL={isRTL}
        />
        <OrderFact
          label={t("Total Items")}
          value={String(totalItems)}
          isRTL={isRTL}
        />
        <OrderFact
          label={t("Customer")}
          value={order.user?.name || "—"}
          isRTL={isRTL}
        />
        <OrderFact
          label={t("Payment Method")}
          value={order.paymentMethod ? t(order.paymentMethod) : "—"}
          isRTL={isRTL}
        />
        <OrderFact
          label={t("Payment status")}
          value={
            order.paymentStatus ? t(order.paymentStatus) : t("(Not paid yet)")
          }
          isRTL={isRTL}
        />
      </View>

      {!order.isPickedUp && (
        <View
          style={{
            borderColor: appTheme.borderLineColor,
            borderTopWidth: 1,
            paddingTop: 10,
          }}
        >
          <Text
            style={{
              color: appTheme.fontSecondColor,
              fontSize: 12,
              textAlign: isRTL ? "right" : "left",
            }}
          >
            {t("Address")}
          </Text>
          <View
            style={{
              alignItems: "center",
              flexDirection: rowDirection,
              gap: 12,
              justifyContent: "space-between",
              marginTop: 3,
            }}
          >
            <Text
              style={{
                color: appTheme.fontMainColor,
                flex: 1,
                fontSize: 14,
                lineHeight: 20,
                textAlign: isRTL ? "right" : "left",
              }}
            >
              {address}
            </Text>
            {canOpenMap && (
              <TouchableOpacity
                accessibilityRole="link"
                onPress={openMap}
                style={{ paddingHorizontal: 6, paddingVertical: 8 }}
              >
                <Text
                  style={{
                    color: accentTextColor,
                    fontSize: 13,
                    fontWeight: "600",
                  }}
                >
                  {t("View Map")}
                </Text>
              </TouchableOpacity>
            )}
          </View>
          {Boolean(deliveryInstructions) &&
            deliveryInstructions !== address && (
              <View style={{ marginTop: 8 }}>
                <Text
                  style={{
                    color: appTheme.fontSecondColor,
                    fontSize: 12,
                    textAlign: isRTL ? "right" : "left",
                  }}
                >
                  {t("Delivery instructions")}
                </Text>
                <Text
                  style={{
                    color: appTheme.fontMainColor,
                    fontSize: 14,
                    lineHeight: 20,
                    marginTop: 2,
                    textAlign: isRTL ? "right" : "left",
                  }}
                >
                  {deliveryInstructions}
                </Text>
              </View>
            )}
        </View>
      )}
    </View>
  );
};

export default NewOrderOverview;
