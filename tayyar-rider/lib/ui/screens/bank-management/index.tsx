import { useApptheme } from "@/lib/context/global/theme.context";
import { SafeAreaView } from "react-native";
import BankManagementMain from "../../screen-components/home/bank-management/view/main";

export default function BankManagementScreen() {
  // Hooks
  const { appTheme } = useApptheme();

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: appTheme.screenBackground }}
    >
      <BankManagementMain />
    </SafeAreaView>
  );
}