// Utils
import { useApptheme } from "@/lib/context/global/theme.context";
import { CustomContinueButton } from "@/lib/ui/useable-components";

// Interfaces
import {
  IEarningDetailsMainProps,
  IEarningsDateFilterProps,
} from "@/lib/utils/interfaces/rider-earnings.interface";

// Icons
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";

// Core
import { Text, TouchableOpacity, View } from "react-native";

// React Native Calendars
import { Calendar, DateData } from "react-native-calendars";
import { MarkedDates } from "react-native-calendars/src/types";

const MAX_RANGE_DAYS = 3660;

export default function EarningDetailsDateFilter({
  dateFilter,
  setDateFilter,
  handleFilterSubmit,
  isFiltering,
  isDateFilterVisible,
  setIsDateFilterVisible,
  refetchDeafult,
}: IEarningDetailsMainProps & IEarningsDateFilterProps) {
  // Hooks
  const { appTheme } = useApptheme();
  const { t } = useTranslation();

  // Handlers
  const handleDayPress = (day: DateData) => {
    const { dateString } = day;

    // If the user clicks on the already selected start date, reset selection
    if (dateFilter.startDate === dateString && !dateFilter.endDate) {
      setDateFilter({ startDate: "", endDate: "" });
      return;
    }

    // If no startDate or both startDate and endDate exist, reset the selection
    if (!dateFilter.startDate || (dateFilter.startDate && dateFilter.endDate)) {
      setDateFilter({ startDate: dateString, endDate: "" });
    } else {
      // If startDate exists but no endDate, set endDate only if it's after or equal to startDate
      if (dateString >= dateFilter.startDate) {
        setDateFilter((prev) => ({ ...prev, endDate: dateString }));
      } else {
        // Swap if the user selects an earlier date for the endDate
        setDateFilter({ startDate: dateString, endDate: "" });
      }
    }
  };

  // Generate the marked dates
  const getMarkedDates = (): MarkedDates => {
    const markedDates: MarkedDates = {};
    const selectedTextColor = "#111827";

    if (dateFilter.startDate) {
      markedDates[dateFilter.startDate] = {
        startingDay: true,
        endingDay: dateFilter.endDate === dateFilter.startDate,
        selected: true,
        marked: true,
        color: appTheme.primary,
        dotColor: selectedTextColor,
        selectedColor: appTheme.primary,
        selectedTextColor,
        textColor: selectedTextColor,
      };
    }

    if (dateFilter.startDate && dateFilter.endDate) {
      markedDates[dateFilter.endDate] = {
        startingDay: dateFilter.endDate === dateFilter.startDate,
        endingDay: true,
        selected: true,
        marked: true,
        color: appTheme.primary,
        dotColor: selectedTextColor,
        selectedColor: appTheme.primary,
        selectedTextColor,
        textColor: selectedTextColor,
      };

      // Mark the dates in between using UTC to prevent timezone/DST shifts
      const currentDate = new Date(`${dateFilter.startDate}T00:00:00Z`);
      const endDate = new Date(`${dateFilter.endDate}T00:00:00Z`);

      if (
        Number.isFinite(currentDate.getTime()) &&
        Number.isFinite(endDate.getTime())
      ) {
        let iterations = 0;
        while (currentDate < endDate && iterations < MAX_RANGE_DAYS) {
          iterations += 1;
          currentDate.setUTCDate(currentDate.getUTCDate() + 1);
          const dateString = currentDate.toISOString().split("T")[0];
          if (dateString !== dateFilter.endDate) {
            markedDates[dateString] = {
              color: `${appTheme.primary}33`,
              textColor: appTheme.fontMainColor,
            };
          }
        }
      }
    }

    return markedDates;
  };

  const markedDates = getMarkedDates();

  return (
    <View className="p-4" style={{ backgroundColor: appTheme.themeBackground }}>
      <View className="flex flex-row items-center justify-between w-full px-2">
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => setIsDateFilterVisible((prev) => !prev)}
          className="flex flex-row gap-2 items-center"
        >
          <View className="flex flex-row items-center gap-2">
            <Ionicons name="filter" color={appTheme.primary} size={25} />
            <Text style={{ color: appTheme.fontMainColor }}>
              {t("Date Filter")}
            </Text>
          </View>
        </TouchableOpacity>
        {(dateFilter.startDate || dateFilter.endDate) && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => {
              setDateFilter({ endDate: "", startDate: "" });
              refetchDeafult({
                startDate: "",
                endDate: "",
              });
            }}
          >
            <View className="flex flex-row items-center gap-2">
              <Ionicons name="remove-sharp" color="#EF4444" size={25} />
              <Text style={{ color: appTheme.fontSecondColor }}>
                {t("Clear Filters")}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      </View>
      {isDateFilterVisible && (
        <View style={{ backgroundColor: appTheme.themeBackground }}>
          <Calendar
            key={`calendar-${appTheme.themeBackground}`}
            enableSwipeMonths={true}
            initialDate={dateFilter.startDate || undefined}
            markingType="period"
            style={{
              backgroundColor: appTheme.themeBackground,
            }}
            headerStyle={{
              backgroundColor: appTheme.themeBackground,
            }}
            theme={{
              backgroundColor: appTheme.themeBackground,
              calendarBackground: appTheme.themeBackground,
              textSectionTitleColor: appTheme.fontSecondColor,
              selectedDayBackgroundColor: appTheme.primary,
              selectedDayTextColor: "#111827",
              todayTextColor: appTheme.primary,
              dayTextColor: appTheme.fontMainColor,
              textDisabledColor: appTheme.fontSecondColor,
              monthTextColor: appTheme.fontMainColor,
              arrowColor: appTheme.primary,
            }}
            onDayPress={handleDayPress}
            markedDates={markedDates}
          />
          <CustomContinueButton
            onPress={() => handleFilterSubmit()}
            style={{ marginTop: 12 }}
            title={isFiltering ? t("Please Wait") : t("Apply Filter")}
            disabled={isFiltering}
          />
        </View>
      )}
    </View>
  );
}