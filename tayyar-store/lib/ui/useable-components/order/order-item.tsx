import { Ionicons } from "@expo/vector-icons";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useApptheme } from "@/lib/context/theme.context";
import { Item } from "@/lib/utils/interfaces/order.interface";
import { formatAmount } from "@/lib/utils/methods";
import { InstructionCard, styles } from "./order-card-presentation";

interface OrderItemProps {
  currencySymbol?: string;
  hasDivider: boolean;
  item: Item;
  onToggleDetails: (itemId: string) => void;
  showDetails: boolean;
}

const OrderItem = ({
  currencySymbol,
  hasDivider,
  item,
  onToggleDetails,
  showDetails,
}: OrderItemProps) => {
  const { appTheme, currentTheme } = useApptheme();
  const { i18n, t } = useTranslation();
  const isRTL = i18n.dir() === "rtl" || i18n.language?.startsWith("ar");
  const accentTextColor =
    currentTheme === "dark" ? appTheme.primary : appTheme.orderComplete;
  const displayCurrency = currencySymbol || t("EGP");

  const variation = item.variation || {};
  const itemTotal = (variation.price ?? 0) * (item.quantity ?? 1);
  const hasDetails = Boolean(
    variation.title || item.addons?.some((addon) => addon?.options?.length),
  );

  return (
    <View
      style={[
        styles.itemRow,
        hasDivider && {
          borderBottomColor: `${appTheme.fontMainColor}14`,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      <View
        style={[
          styles.itemImage,
          { backgroundColor: appTheme.lowOpacityPrimaryColor },
        ]}
      >
        <Ionicons
          color={accentTextColor}
          name="restaurant-outline"
          size={24}
          style={styles.itemImagePlaceholder}
        />
        {Boolean(item.image) && (
          <Image
            accessibilityLabel={item.title}
            source={{ uri: item.image }}
            style={styles.itemImage}
          />
        )}
      </View>

      <View style={styles.itemContent}>
        <View style={styles.itemHeadingRow}>
          <Text
            style={{
              color: appTheme.fontMainColor,
              flex: 1,
              fontSize: 15,
              fontWeight: "600",
              lineHeight: 20,
              textAlign: isRTL ? "right" : "left",
            }}
          >
            <Text style={{ color: accentTextColor, fontWeight: "700" }}>
              {`${item.quantity ?? 1}× `}
            </Text>
            {item.title}
          </Text>
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            numberOfLines={1}
            style={{
              color: appTheme.fontMainColor,
              fontSize: 15,
              fontVariant: ["tabular-nums"],
              fontWeight: "700",
              marginStart: 12,
            }}
          >
            {`${displayCurrency} ${formatAmount(itemTotal)}`}
          </Text>
        </View>

        {Boolean(item.description) && (
          <Text
            style={{
              color: appTheme.fontSecondColor,
              fontSize: 13,
              lineHeight: 18,
              marginTop: 3,
              textAlign: isRTL ? "right" : "left",
            }}
          >
            {item.description}
          </Text>
        )}
        <InstructionCard instructions={item.specialInstructions} compact />

        {hasDetails && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ expanded: showDetails }}
            onPress={() => onToggleDetails(item._id)}
            style={styles.detailsButton}
          >
            <Text
              style={{
                color: accentTextColor,
                fontSize: 13,
                fontWeight: "600",
              }}
            >
              {showDetails ? t("Hide Details") : t("Show Details")}
            </Text>
            <Ionicons
              color={accentTextColor}
              name={showDetails ? "chevron-up" : "chevron-down"}
              size={16}
            />
          </TouchableOpacity>
        )}

        {showDetails && (
          <View style={styles.detailsContent}>
            {Boolean(variation.title) && (
              <View style={styles.detailLine}>
                <Text
                  style={{
                    color: appTheme.fontSecondColor,
                    flex: 1,
                    fontSize: 12,
                    textAlign: isRTL ? "right" : "left",
                  }}
                >
                  {variation.title}
                </Text>
                <Text
                  style={{
                    color: appTheme.fontMainColor,
                    fontSize: 12,
                    fontWeight: "600",
                  }}
                >
                  {`${displayCurrency} ${formatAmount(variation.price)}`}
                </Text>
              </View>
            )}

            {item.addons?.flatMap((addon, addonIndex) =>
              (addon?.options ?? []).map((option, optionIndex) => (
                <View
                  key={`${addon._id ?? addonIndex}-${option._id ?? optionIndex}`}
                  style={styles.detailLine}
                >
                  <Text
                    style={{
                      color: appTheme.fontSecondColor,
                      flex: 1,
                      fontSize: 12,
                      textAlign: isRTL ? "right" : "left",
                    }}
                  >
                    {option.title}
                  </Text>
                  <Text style={{ color: appTheme.fontMainColor, fontSize: 12 }}>
                    {`+${displayCurrency} ${formatAmount(option.price)}`}
                  </Text>
                </View>
              )),
            )}
          </View>
        )}
      </View>
    </View>
  );
};

export default OrderItem;
