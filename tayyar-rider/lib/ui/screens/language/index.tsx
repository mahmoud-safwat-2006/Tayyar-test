import { useApptheme } from "@/lib/context/global/theme.context";
import { SafeAreaView } from "react-native-safe-area-context";
import LanguageMain from "../../screen-components/home/language/view/main";

export default function LanguageScreen() {
  // Hooks
  const { appTheme } = useApptheme();

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: appTheme.screenBackground }}
      className="h-full w-full"
    >
      <LanguageMain />
    </SafeAreaView>
  );
}