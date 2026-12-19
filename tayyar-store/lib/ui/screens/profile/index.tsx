// Components
import { useApptheme } from "@/lib/context/theme.context";
import { View } from "react-native";
import ProfileHeader from "../../screen-components/profile/header";
import ProfileMain from "../../screen-components/profile/view/main";

export default function ProfileScreen() {
  const { appTheme } = useApptheme();
  return (
    <View
      className="flex-1 w-full"
      style={{
        backgroundColor: appTheme.themeBackground,
      }}
    >
      <ProfileHeader />
      <ProfileMain />
    </View>
  );
}
