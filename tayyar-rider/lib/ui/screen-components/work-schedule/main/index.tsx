import { useMutation } from "@apollo/client";
import { Fragment, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { Switch } from "react-native-switch";

import { UPDATE_WORK_SCHEDULE } from "@/lib/apollo/mutations/rider.mutation";
import { useApptheme } from "@/lib/context/global/theme.context";
import { useUserContext } from "@/lib/context/global/user.context";
import { FlashMessageComponent } from "@/lib/ui/useable-components";
import SpinnerComponent from "@/lib/ui/useable-components/spinner";
import { TimeSlot, WorkSchedule } from "@/lib/utils/interfaces";

const DAYS_OF_WEEK = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
const DEFAULT_TIMEZONE = "Africa/Cairo";
const DEFAULT_SLOT: TimeSlot = { startTime: "09:00", endTime: "17:00" };

const TIME_OPTIONS = Array.from({ length: 96 }, (_, idx) => {
  const h = String(Math.floor(idx / 4)).padStart(2, "0");
  const m = String((idx % 4) * 15).padStart(2, "0");
  return `${h}:${m}`;
});

const timeToMinutes = (time: string): number => {
  const [hStr, mStr] = time.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : NaN;
};

const normalizeSchedule = (raw?: WorkSchedule[] | null): WorkSchedule[] => {
  if (!raw?.length) {
    return DAYS_OF_WEEK.map((day) => ({
      day,
      enabled: false,
      slots: [{ ...DEFAULT_SLOT }],
    }));
  }
  return raw.map((item) => ({
    day: item.day,
    enabled: Boolean(item.enabled),
    slots: item.slots?.length
      ? item.slots.map((s) => ({ startTime: s.startTime, endTime: s.endTime }))
      : [{ ...DEFAULT_SLOT }],
  }));
};

const hasOverlappingSlots = (schedule: WorkSchedule[]): string => {
  for (const daySchedule of schedule) {
    if (!daySchedule.enabled) continue;
    const sorted = [...daySchedule.slots].sort(
      (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime),
    );
    for (let i = 0; i < sorted.length; i++) {
      const start = timeToMinutes(sorted[i].startTime);
      const end = timeToMinutes(sorted[i].endTime);
      if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) {
        return daySchedule.day;
      }
      if (i < sorted.length - 1 && timeToMinutes(sorted[i + 1].startTime) < end) {
        return daySchedule.day;
      }
    }
  }
  return "";
};

const buildNextSlot = (existingSlots: TimeSlot[]): TimeSlot | null => {
  const maxEnd = existingSlots.reduce((latest, slot) => {
    const mins = timeToMinutes(slot.endTime);
    return Number.isFinite(mins) && mins > latest ? mins : latest;
  }, 0);

  if (maxEnd >= 23 * 60 + 45) return null;
  if (maxEnd > 0) {
    const h = String(Math.floor(maxEnd / 60)).padStart(2, "0");
    const m = String(maxEnd % 60).padStart(2, "0");
    return { startTime: `${h}:${m}`, endTime: "23:45" };
  }
  return { startTime: "09:00", endTime: "23:45" };
};

export default function ScheduleScreen() {
  const { appTheme } = useApptheme();
  const { t } = useTranslation();
  const { dataProfile, refetchProfile, loadingProfile } = useUserContext();

  const [schedule, setSchedule] = useState<WorkSchedule[]>([]);
  const [dropdown, setDropdown] = useState<{
    dayIndex: number;
    slotIndex: number;
    type: "start" | "end";
  } | null>(null);
  const [timeZone, setTimeZone] = useState(DEFAULT_TIMEZONE);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const translateYAnim = useRef(new Animated.Value(20)).current;

  const [updateSchedule, { loading: isUpdatingSchedule }] =
    useMutation(UPDATE_WORK_SCHEDULE);

  const onHandlerSubmit = async () => {
    if (!dataProfile?._id || isUpdatingSchedule) return;

    const overlappingDay = hasOverlappingSlots(schedule);
    if (overlappingDay) {
      FlashMessageComponent({
        message: `${t(overlappingDay)} ${t("has overlapping slots")}`,
      });
      return;
    }

    const cleanedWorkSchedule = schedule.map((day) => ({
      day: day.day,
      enabled: day.enabled,
      slots: day.slots.map((s) => ({ startTime: s.startTime, endTime: s.endTime })),
    }));

    try {
      await updateSchedule({
        variables: {
          riderId: dataProfile._id,
          workSchedule: cleanedWorkSchedule,
          timeZone: timeZone || DEFAULT_TIMEZONE,
        },
      });
      await refetchProfile();
      FlashMessageComponent({
        message: t("Work Schedule has been updated successfully"),
      });
    } catch (error) {
      const gqlMessage =
        (error as { graphQLErrors?: Array<{ message?: string }> })
          ?.graphQLErrors?.[0]?.message ||
        (error instanceof Error ? error.message : undefined);
      FlashMessageComponent({ message: gqlMessage || t("Something went wrong") });
    }
  };

  const toggleDay = (index: number) => {
    setSchedule((prev) =>
      prev.map((day, idx) => {
        if (idx !== index) return day;
        const nextEnabled = !day.enabled;
        return {
          ...day,
          enabled: nextEnabled,
          slots:
            nextEnabled && day.slots.length === 0
              ? [{ ...DEFAULT_SLOT }]
              : day.slots,
        };
      }),
    );
  };

  const closeDropdown = () => {
    if (!dropdown) return;
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.timing(translateYAnim, {
        toValue: 20,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => setDropdown(null));
  };

  const updateTime = (
    dayIndex: number,
    slotIndex: number,
    type: "startTime" | "endTime",
    value: string,
  ) => {
    const day = schedule[dayIndex];
    const currentSlot = day?.slots[slotIndex];
    if (!day || !currentSlot) return;

    const startMins = timeToMinutes(type === "startTime" ? value : currentSlot.startTime);
    const endMins = timeToMinutes(type === "endTime" ? value : currentSlot.endTime);

    if (!Number.isFinite(startMins) || !Number.isFinite(endMins) || startMins >= endMins) {
      FlashMessageComponent({
        message: t(
          type === "startTime"
            ? "Start time must be earlier than end time"
            : "End time must be greater than start time",
        ),
      });
      return;
    }

    const isOverlapping = day.slots.some(
      (otherSlot, idx) =>
        idx !== slotIndex &&
        startMins < timeToMinutes(otherSlot.endTime) &&
        endMins > timeToMinutes(otherSlot.startTime),
    );
    if (isOverlapping) {
      FlashMessageComponent({ message: t("Time slot overlaps with another existing slot") });
      return;
    }

    setSchedule((prev) =>
      prev.map((d, dIdx) =>
        dIdx !== dayIndex
          ? d
          : {
              ...d,
              slots: d.slots.map((s, sIdx) =>
                sIdx !== slotIndex ? s : { ...s, [type]: value },
              ),
            },
      ),
    );
    closeDropdown();
  };

  const addSlot = (dayIndex: number) => {
    const day = schedule[dayIndex];
    if (!day) return;
    const nextSlot = buildNextSlot(day.slots);
    if (!nextSlot) {
      FlashMessageComponent({ message: t("Time slot overlaps with another existing slot") });
      return;
    }
    setSchedule((prev) =>
      prev.map((item, idx) =>
        idx !== dayIndex ? item : { ...item, slots: [...item.slots, nextSlot] },
      ),
    );
  };

  const removeSlot = (dayIndex: number, slotIndex: number) => {
    setSchedule((prev) =>
      prev.map((day, idx) =>
        idx !== dayIndex || day.slots.length <= 1
          ? day
          : { ...day, slots: day.slots.filter((_, sIdx) => sIdx !== slotIndex) },
      ),
    );
  };

  useEffect(() => {
    if (!dropdown) return;
    fadeAnim.setValue(0);
    translateYAnim.setValue(20);
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.timing(translateYAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [dropdown, fadeAnim, translateYAnim]);

  useEffect(() => {
    return () => {
      fadeAnim.stopAnimation();
      translateYAnim.stopAnimation();
    };
  }, [fadeAnim, translateYAnim]);

  useEffect(() => {
    if (!dataProfile) return;
    setSchedule(normalizeSchedule(dataProfile.workSchedule));
    setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIMEZONE);
  }, [dataProfile]);

  const activeSlotValue = dropdown
    ? schedule[dropdown.dayIndex]?.slots[dropdown.slotIndex]?.[
        dropdown.type === "start" ? "startTime" : "endTime"
      ]
    : undefined;

  return (
    <View
      className="flex-1 items-center"
      style={{ backgroundColor: appTheme.screenBackground }}
    >
      <View className="flex-1 w-full p-3">
        {loadingProfile ? (
          <SpinnerComponent />
        ) : (
          <FlatList
            data={schedule}
            keyExtractor={(item) => item.day}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            renderItem={({ item, index }) => (
              <View
                className="border p-4 mb-3 rounded-lg"
                style={{
                  backgroundColor: appTheme.themeBackground,
                  borderColor: appTheme.borderLineColor,
                }}
              >
                <View className="flex-row justify-between items-center">
                  <Text className="text-lg font-bold" style={{ color: appTheme.fontMainColor }}>
                    {t(item.day)}
                  </Text>
                  <Switch
                    value={item.enabled}
                    onValueChange={() => toggleDay(index)}
                    activeText=""
                    inActiveText=""
                    circleSize={25}
                    barHeight={25}
                    backgroundActive={appTheme.primary}
                    backgroundInactive={appTheme.gray}
                    circleBorderWidth={0}
                  />
                </View>

                {item.enabled && (
                  <View className="mt-2">
                    {item.slots.map((slot, slotIndex) => (
                      <View
                        key={`${item.day}-${slotIndex}`}
                        className="flex-row items-center justify-between mt-2 gap-x-2"
                      >
                        {(["start", "end"] as const).map((edge, edgeIdx) => {
                          const isTapped =
                            dropdown?.dayIndex === index &&
                            dropdown?.slotIndex === slotIndex &&
                            dropdown?.type === edge;
                          return (
                            <Fragment key={edge}>
                              {edgeIdx === 1 && (
                                <Text style={{ color: appTheme.secondaryTextColor }}>-</Text>
                              )}
                              <TouchableOpacity
                                onPress={() =>
                                  setDropdown({ dayIndex: index, slotIndex, type: edge })
                                }
                                className="w-[40%] p-2 rounded-md"
                                style={[
                                  styles.slot,
                                  {
                                    backgroundColor: appTheme.screenBackground,
                                    borderColor: isTapped
                                      ? appTheme.primary
                                      : appTheme.borderLineColor,
                                  },
                                ]}
                              >
                                <Text
                                  className="text-center font-medium"
                                  style={{ color: appTheme.fontMainColor }}
                                >
                                  {edge === "start" ? slot.startTime : slot.endTime}
                                </Text>
                              </TouchableOpacity>
                            </Fragment>
                          );
                        })}

                        {item.slots.length > 1 && slotIndex !== 0 && (
                          <TouchableOpacity
                            onPress={() => removeSlot(index, slotIndex)}
                            className="w-8 h-8 justify-center items-center border border-red-600 rounded-full"
                          >
                            <Text className="text-red-600 font-bold">−</Text>
                          </TouchableOpacity>
                        )}

                        {slotIndex === 0 && (
                          <TouchableOpacity
                            onPress={() => addSlot(index)}
                            className="w-8 h-8 justify-center items-center border rounded-full"
                            style={{ borderColor: appTheme.primary }}
                          >
                            <Text className="font-bold text-center" style={{ color: appTheme.primary }}>
                              +
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          />
        )}
      </View>

      {!loadingProfile && (
        <View className="w-full px-5 pb-6 pt-2">
          <TouchableOpacity
            disabled={isUpdatingSchedule}
            className="h-12 w-full rounded-3xl justify-center items-center"
            style={{
              backgroundColor: appTheme.primary,
              opacity: isUpdatingSchedule ? 0.7 : 1,
            }}
            onPress={() => void onHandlerSubmit()}
          >
            {isUpdatingSchedule ? (
              <SpinnerComponent color="#111827" />
            ) : (
              <Text className="text-center text-lg font-semibold text-[#111827]">
                {t("Update Schedule")}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {dropdown && (
        <>
          <TouchableWithoutFeedback onPress={closeDropdown}>
            <View style={styles.backdrop} />
          </TouchableWithoutFeedback>

          <Animated.View
            style={[
              styles.dropdownContainer,
              {
                backgroundColor: appTheme.themeBackground,
                borderColor: appTheme.borderLineColor,
                opacity: fadeAnim,
                transform: [{ translateY: translateYAnim }],
              },
            ]}
          >
            <Text
              className="font-[Inter] text-lg font-bold mb-2 px-1"
              style={{ color: appTheme.fontMainColor }}
            >
              {t("Select Time Slot")}
            </Text>

            <ScrollView style={styles.dropdownScroll}>
              {TIME_OPTIONS.map((time) => {
                const isSelected = time === activeSlotValue;
                return (
                  <TouchableOpacity
                    key={time}
                    onPress={() =>
                      updateTime(
                        dropdown.dayIndex,
                        dropdown.slotIndex,
                        dropdown.type === "start" ? "startTime" : "endTime",
                        time,
                      )
                    }
                    className="p-2.5 border-b"
                    style={{
                      borderBottomColor: appTheme.borderLineColor,
                      backgroundColor: isSelected ? appTheme.screenBackground : "transparent",
                    }}
                  >
                    <Text
                      className="font-[Inter] text-center text-lg"
                      style={{
                        color: isSelected ? appTheme.primary : appTheme.fontMainColor,
                        fontWeight: isSelected ? "700" : "400",
                      }}
                    >
                      {time}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Animated.View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: 16 },
  slot: { borderWidth: 1 },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.35)",
  },
  dropdownContainer: {
    position: "absolute",
    bottom: 16,
    left: 12,
    right: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  dropdownScroll: { maxHeight: 280 },
});