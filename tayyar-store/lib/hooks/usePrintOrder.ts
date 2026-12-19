import AsyncStorage from "@react-native-async-storage/async-storage";
import { useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { PermissionsAndroid, Platform } from "react-native";
import ThermalPrinterModule from "react-native-thermal-printer";

// Hooks
import useOrders from "./useOrders";

// Interface
import { IOrder } from "../utils/interfaces/order.interface";

// Methods
import { formatReceipt } from "../utils/methods/format-receipt";
import { selectPrinterAsync } from "../utils/methods/print";

// Context
import { ConfigurationContext } from "../context/global/configuration.context";
import Restaurant from "../context/global/restaurant";
import { FlashMessageComponent } from "../ui/useable-components";

export type PrintableOrder = IOrder & { currencySymbol?: string };

export default function usePrintOrder() {
  const configuration = useContext(ConfigurationContext);
  const { printer, setPrinter } = useContext(Restaurant.Context);
  const { loading, error, data } = useOrders();
  const { t } = useTranslation();

  const ordersById = useMemo(
    () =>
      Object.fromEntries(
        (data?.restaurantOrders ?? []).map((order: IOrder) => [
          order._id,
          order,
        ]),
      ) as Record<string, IOrder>,
    [data?.restaurantOrders],
  );

  const requestBluetoothPermissions = async (): Promise<boolean> => {
    if (Platform.OS === "android") {
      const permissions = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);

      const granted =
        permissions["android.permission.BLUETOOTH_CONNECT"] === "granted" &&
        permissions["android.permission.BLUETOOTH_SCAN"] === "granted" &&
        permissions["android.permission.ACCESS_FINE_LOCATION"] === "granted";

      if (!granted) {
        FlashMessageComponent({
          message: t("Bluetooth permissions not granted"),
        });
      }

      return granted;
    }

    if (Platform.OS === "ios") {
      return true;
    }

    return false;
  };

  const printReceipt = async (order: PrintableOrder): Promise<void> => {
    const text = formatReceipt(order);
    await ThermalPrinterModule.printBluetooth({
      payload: text,
    });
  };

  const printOrder = async (id: string): Promise<boolean> => {
    try {
      if (Platform.OS === "ios") {
        FlashMessageComponent({
          message: t("No printer available. iOS not supported"),
        });
        return false;
      }

      if (!loading && !error) {
        const hasBluetoothPermission = await requestBluetoothPermissions();
        if (!hasBluetoothPermission) {
          FlashMessageComponent({
            message: t("Please grant Bluetooth permission."),
          });
          return false;
        }

        const devices = await ThermalPrinterModule.getBluetoothDeviceList();

        if (devices?.length === 0) {
          FlashMessageComponent({
            message: t(
              "No printer found. Please connect to the thermal printer by pairing using Bluetooth.",
            ),
          });
          return false;
        }

        const order = ordersById[id];
        if (!order) {
          FlashMessageComponent({
            message: t("Order not found for printing."),
          });
          return false;
        }

        await printReceipt({
          ...order,
          currencySymbol: configuration?.currencySymbol?.trim() || "EGP",
        });
        return true;
      }

      return false;
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : t("Something went wrong while printing the receipt.");
      FlashMessageComponent({ message });
      return false;
    }
  };

  const selectPrinter = async () => {
    const result = await selectPrinterAsync();
    if (result) {
      setPrinter(result);
      await AsyncStorage.setItem("printer", JSON.stringify(result));
    }
  };

  return { printOrder, printer, selectPrinter };
}
