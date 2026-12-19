import { UPDATE_WORK_SCHEDULE } from "@/lib/apollo/mutations/work-schedule";
import { STORE_PROFILE } from "@/lib/apollo/queries";
import { useUserContext } from "@/lib/context/global/user.context";
import { useApptheme } from "@/lib/context/theme.context";
import { WorkSchedule } from "@/lib/utils/interfaces";
import { timeToMinutes } from "@/lib/utils/methods/helpers/work-schedule";
import { TWeekDays } from "@/lib/utils/types/restaurant";
import { useMutation } from "@apollo/client";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { showMessage } from "react-native-flash-message";
import UpdateTimeBtn from "../../update-time-btn";
import UpdateScheduleBtn from "../../updates-schedule-btn";
import WorkScheduleStack from "../work-schedule";

const daysOfWeek: TWeekDays[] = [
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
  "SUN",
];

// Generate 24-hour time slots (every 15 minutes)
const generateTimeSlots = () => {
  const times: string[] = [];
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m += 15) {
      const formattedTime = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      times.push(formattedTime);
    }
  }
  return times;
};
const timeOptions = generateTimeSlots();

const normalizeSlotTime = (value: string | string[] | undefined): string =>
  Array.isArray(value)
    ? `${value[0] || "00"}:${value[1] || "00"}`
    : value || "00:00";

export default function WorkScheduleMain() {
  // Hooks
  const { appTheme } = useApptheme();
  const { i18n, t } = useTranslation();
  const tabBarHeight = useBottomTabBarHeight();
  const { width } = useWindowDimensions();
  const isRTL = i18n.dir() === "rtl" || i18n.language?.startsWith("ar");

  // States
  const [schedule, setSchedule] = useState<WorkSchedule[]>();
  const [dropdown, setDropdown] = useState<{
    dayIndex: number;
    slotIndex: number;
    type: "start" | "end";
  } | null>(null);
  const [isTogglingDay, setIsTogglingDay] = useState<number>(-1);

  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const translateYAnim = useRef(new Animated.Value(20)).current;
  const parallaxAnim = useRef(new Animated.Value(0)).current;

  // Context
  const { dataProfile, userId } = useUserContext();

  // API Hook
  const [updateSchedule, { loading: isUpatingSchedule }] = useMutation(
    UPDATE_WORK_SCHEDULE,
    {
      awaitRefetchQueries: true,
      refetchQueries: [
        {
          query: STORE_PROFILE,
          variables: { restaurantId: userId },
        },
      ],
    },
  );

  const hasOverlappingSlots = (days: WorkSchedule[]): string => {
    for (const daySchedule of days) {
      if (daySchedule.times.length === 0) continue;

      const sortedSlots = [...daySchedule.times].sort(
        (a, b) =>
          timeToMinutes(normalizeSlotTime(a.startTime)) -
          timeToMinutes(normalizeSlotTime(b.startTime)),
      );

      for (let i = 0; i < sortedSlots.length - 1; i++) {
        const currentEnd = timeToMinutes(
          normalizeSlotTime(sortedSlots[i].endTime),
        );
        const nextStart = timeToMinutes(
          normalizeSlotTime(sortedSlots[i + 1].startTime),
        );

        if (nextStart < currentEnd) {
          return daySchedule.day;
        }
      }
    }

    return "";
  };

  function transformSchedule(days: WorkSchedule[] | undefined) {
    if (!days) return { updateTimingsId: null, openingTimes: [] };

    return {
      updateTimingsId: dataProfile?._id || null,
      openingTimes: days.map((daySchedule) => ({
        day: daySchedule.day.toUpperCase().substring(0, 3) || null,
        times:
          daySchedule.times.length === 0
            ? []
            : daySchedule.times.map((slot) => {
                const startTimeStr = normalizeSlotTime(slot.startTime);
                const endTimeStr = normalizeSlotTime(slot.endTime);
                const [startHours = "00", startMinutes = "00"] =
                  startTimeStr.split(":");
                const [endHours = "00", endMinutes = "00"] =
                  endTimeStr.split(":");

                return {
                  startTime: [startHours, startMinutes],
                  endTime: [endHours, endMinutes],
                };
              }),
      })),
    };
  }

  const onHandlerSubmit = async () => {
    try {
      const overlappingDay = hasOverlappingSlots(schedule ?? []);
      if (overlappingDay) {
        return showMessage({
          message: `${t(overlappingDay)} ${t("has overlapping slots")}.`,
        });
      }

      const cleanedWorkSchedule =
        schedule?.map((day) => ({
          ...day,
          times: day.times
            .filter((time) => time.startTime && time.endTime)
            .map((cleanSlot) => ({ ...cleanSlot })),
        })) ?? [];

      if (
        !cleanedWorkSchedule.length ||
        cleanedWorkSchedule.every((day) => !day.times.length)
      ) {
        return showMessage({
          message: t("No valid slots to submit"),
        });
      }

      const scheduleInput = transformSchedule(cleanedWorkSchedule);
      await updateSchedule({
        variables: scheduleInput,
        onCompleted: () => {
          showMessage({
            message: t("Work Schedule has been updated successfully"),
            type: "success",
          });
        },
        onError: (error) => {
          showMessage({
            message:
              error.graphQLErrors?.[0]?.message ||
              error.message ||
              t("Something went wrong"),
            type: "danger",
          });
        },
      });
    } catch {
      return;
    }
  };

  const toggleDay = (index: number) => {
    setIsTogglingDay(index);
    setSchedule((prev) =>
      (prev ?? []).map((day, idx) => {
        if (idx !== index) return day;
        return {
          ...day,
          times:
            day.times.length === 0
              ? [{ startTime: ["09", "00"], endTime: ["17", "00"] }]
              : [],
        };
      }),
    );
    setIsTogglingDay(-1);
  };

  const closeDropdown = useCallback(() => {
    if (!dropdown) return;

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(translateYAnim, {
        toValue: 20,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setDropdown(null);
    });
  }, [dropdown, fadeAnim, translateYAnim]);

  const updateTime = (
    dayIndex: number,
    slotIndex: number,
    type: "startTime" | "endTime",
    value: string,
  ) => {
    if (!schedule?.length) return;

    const targetDay = schedule[dayIndex];
    const slot = targetDay?.times[slotIndex];
    if (!targetDay || !slot) return;

    const [hours = "00", minutes = "00"] = value.split(":");
    const newTime = timeToMinutes(value);

    if (type === "startTime") {
      const endTimeStr = normalizeSlotTime(slot.endTime);
      if (slot.endTime && newTime >= timeToMinutes(endTimeStr)) {
        return showMessage({
          message: t("Start time must be earlier than end time"),
        });
      }
    } else {
      const startTimeStr = normalizeSlotTime(slot.startTime);
      if (slot.startTime && newTime <= timeToMinutes(startTimeStr)) {
        return showMessage({
          message: t("End time must be greater than start time"),
        });
      }
    }

    const isOverlapping = targetDay.times.some((otherSlot, idx) => {
      if (idx === slotIndex) return false;
      const otherStart = timeToMinutes(normalizeSlotTime(otherSlot.startTime));
      const otherEnd = timeToMinutes(normalizeSlotTime(otherSlot.endTime));

      return type === "startTime"
        ? newTime < otherEnd && newTime >= otherStart
        : newTime > otherStart && newTime <= otherEnd;
    });

    if (isOverlapping) {
      return showMessage({
        message: t("Time slot overlaps with another existing slot"),
      });
    }

    setSchedule((prev) =>
      (prev ?? []).map((day, dIdx) => {
        if (dIdx !== dayIndex) return day;
        return {
          ...day,
          times: day.times.map((existingSlot, sIdx) => {
            if (sIdx !== slotIndex) return existingSlot;
            return type === "startTime"
              ? { ...existingSlot, startTime: [hours, minutes] }
              : { ...existingSlot, endTime: [hours, minutes] };
          }),
        };
      }),
    );
    closeDropdown();
  };

  const addSlot = (dayIndex: number) => {
    setSchedule((prev) =>
      (prev ?? []).map((day, idx) =>
        idx === dayIndex
          ? {
              ...day,
              times: [
                ...day.times,
                { startTime: ["09", "00"], endTime: ["17", "00"] },
              ],
            }
          : day,
      ),
    );
  };

  const removeSlot = (dayIndex: number, slotIndex: number) => {
    setSchedule((prev) =>
      (prev ?? []).map((day, idx) =>
        idx === dayIndex
          ? {
              ...day,
              times: day.times.filter((_, sIdx) => sIdx !== slotIndex),
            }
          : day,
      ),
    );
  };

  useEffect(() => {
    if (dropdown) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(translateYAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [dropdown, fadeAnim, translateYAnim]);

  useEffect(() => {
    if (dataProfile?.openingTimes) {
      const timings = dataProfile.openingTimes;

      setSchedule(
        timings.map((daySchedule) => ({
          day: daySchedule.day || null,
          times: daySchedule.times?.length
            ? daySchedule.times.map((slot) => {
                const [startHours = "09", startMinutes = "00"] =
                  slot.startTime || [];
                const [endHours = "17", endMinutes = "00"] = slot.endTime || [];

                return {
                  startTime: [startHours, startMinutes],
                  endTime: [endHours, endMinutes],
                };
              })
            : [],
          __typename: "OpeningTimes",
        })),
      );
    } else {
      setSchedule(
        daysOfWeek.map((day) => ({
          day,
          times: [],
          __typename: "OpeningTimes",
        })),
      );
    }
  }, [dataProfile?.openingTimes]);

  const renderScheduleItem = ({
    item,
    index,
  }: {
    item: WorkSchedule;
    index: number;
  }) => (
    <WorkScheduleStack
      item={item}
      isTogglingDay={isTogglingDay}
      index={index}
      toggleDay={toggleDay}
      removeSlot={removeSlot}
      addSlot={addSlot}
      dropdown={dropdown}
      setDropdown={setDropdown}
    />
  );

  return (
    <View
      className="flex-1 items-center"
      style={{ backgroundColor: appTheme.themeBackground }}
    >
      <View
        className="flex-1 p-2 w-full"
        style={{ backgroundColor: appTheme.themeBackground }}
      >
        <FlatList
          data={schedule}
          keyExtractor={(item, index) => `${item.day ?? "day"}-${index}`}
          scrollEnabled={true}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingBottom: 24 }}
          renderItem={renderScheduleItem}
        />
      </View>
      <View className="w-full px-2" style={{ marginBottom: tabBarHeight + 16 }}>
        <UpdateScheduleBtn
          isUpatingSchedule={isUpatingSchedule}
          onHandlerSubmit={onHandlerSubmit}
          width={width}
        />
      </View>

      {dropdown && (
        <>
          <Pressable
            onPress={closeDropdown}
            style={StyleSheet.absoluteFillObject}
          />
          <Animated.View
            style={{
              position: "absolute",
              bottom: tabBarHeight + 8,
              left: 8,
              right: 8,
              backgroundColor: appTheme.cartContainer,
              borderColor: appTheme.borderLineColor,
              borderWidth: 1,
              shadowColor: "#000",
              shadowOpacity: 0.2,
              shadowRadius: 8,
              elevation: 8,
              borderRadius: 12,
              padding: 12,
              opacity: fadeAnim,
              transform: [
                { translateY: translateYAnim },
                {
                  translateY: parallaxAnim.interpolate({
                    inputRange: [0, 300],
                    outputRange: [0, -30],
                    extrapolate: "clamp",
                  }),
                },
              ],
            }}
          >
            <Text
              className="font-[Inter] text-lg font-bold mb-2"
              style={{
                color: appTheme.fontMainColor,
                textAlign: isRTL ? "right" : "left",
              }}
            >
              {t("Select Time Slot")}
            </Text>
            <ScrollView
              style={{ maxHeight: 300 }}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { y: parallaxAnim } } }],
                { useNativeDriver: false },
              )}
              scrollEventThrottle={16}
            >
              {timeOptions.map((time, index) => (
                <UpdateTimeBtn
                  key={`${time}-${index}`}
                  updateTime={updateTime}
                  dropdown={dropdown}
                  time={time}
                />
              ))}
            </ScrollView>
          </Animated.View>
        </>
      )}
    </View>
  );
}
