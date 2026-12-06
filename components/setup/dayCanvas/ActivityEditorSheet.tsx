import React, { useMemo, useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../../context/ThemeContext";
import { themeTokens } from "../../../constants/themeTokens";
import * as Haptics from "../../../utils/haptics";
import { ModalSheet } from "../../ui/ModalSheet";
import { InteractiveTimeCard } from "../../SetupTimeSteps";
import {
    computeDurationBetween,
    computeEndTime,
    formatLongDuration,
} from "../dayCanvasUtils";

export interface ActivityEditorDraft {
    id: string | null;
    task: string;
    startTime: string;
    endTime: string;
    notes: string;
    isMajor: boolean;
    imageKey?: string;
}

interface ActivityEditorSheetProps {
    visible: boolean;
    initialDraft: ActivityEditorDraft | null;
    onClose: () => void;
    onSave: (draft: ActivityEditorDraft & { duration: number }) => void;
    onDelete?: (id: string) => void;
}

const QUICK_DURATION_PRESETS = [
    { label: "15m", minutes: 15 },
    { label: "30m", minutes: 30 },
    { label: "1h", minutes: 60 },
    { label: "2h", minutes: 120 },
    { label: "4h", minutes: 240 },
    { label: "8h", minutes: 480 },
];

export function ActivityEditorSheet({
    visible,
    initialDraft,
    onClose,
    onSave,
    onDelete,
}: ActivityEditorSheetProps) {
    const { theme } = useTheme();
    const [task, setTask] = useState(initialDraft?.task ?? "");
    const [startTime, setStartTime] = useState(initialDraft?.startTime ?? "09:00 AM");
    const [endTime, setEndTime] = useState(initialDraft?.endTime ?? "10:00 AM");
    const [notes, setNotes] = useState(initialDraft?.notes ?? "");
    const [activeTab, setActiveTab] = useState<"start" | "end">("start");
    const [syncedDraft, setSyncedDraft] = useState<{
        visible: boolean;
        initialDraft: ActivityEditorDraft | null;
    }>({ visible: false, initialDraft: null });

    if (
        visible &&
        initialDraft &&
        (!syncedDraft.visible || syncedDraft.initialDraft !== initialDraft)
    ) {
        setSyncedDraft({ visible, initialDraft });
        setTask(initialDraft.task);
        setStartTime(initialDraft.startTime);
        setEndTime(initialDraft.endTime);
        setNotes(initialDraft.notes);
        setActiveTab("start");
    } else if (!visible && syncedDraft.visible) {
        setSyncedDraft({ visible: false, initialDraft });
    }

    const duration = useMemo(
        () => computeDurationBetween(startTime, endTime),
        [startTime, endTime]
    );

    const handleStartTimeChange = (nextStart: string) => {
        // Preserve current duration when shifting start time for intuitive range editing
        const nextEnd = computeEndTime(nextStart, duration);
        setStartTime(nextStart);
        setEndTime(nextEnd);
    };

    const handleQuickDuration = (minutes: number) => {
        Haptics.selectionAsync();
        setEndTime(computeEndTime(startTime, minutes));
    };

    const handleSave = () => {
        if (!initialDraft) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onSave({
            ...initialDraft,
            task: task.trim() || "Activity",
            startTime,
            endTime,
            notes: notes.trim(),
            duration,
        });
    };

    const handleDelete = () => {
        if (!initialDraft?.id || !onDelete) return;
        Haptics.selectionAsync();
        onDelete(initialDraft.id);
    };

    const isEditing = Boolean(initialDraft?.id);

    return (
        <ModalSheet
            visible={visible}
            onClose={onClose}
            title={isEditing ? "Edit Activity" : "Add Activity"}
            subtitle={`Duration: ${formatLongDuration(duration)}`}
        >
            <ScrollView
                style={{ maxHeight: 470 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.content}
            >
                {/* Activity Name */}
                <View style={styles.fieldGroup}>
                    <Text
                        style={[
                            styles.fieldLabel,
                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        Activity Name
                    </Text>
                    <TextInput
                        style={[
                            styles.textInput,
                            {
                                color: theme.colors.text,
                                backgroundColor: theme.colors.surfaceMuted,
                                borderColor: theme.colors.border,
                                fontFamily: theme.fonts.medium,
                            },
                        ]}
                        placeholder="e.g. Work, Study, Gym, Dinner"
                        placeholderTextColor={theme.colors.textSecondary}
                        value={task}
                        onChangeText={setTask}
                        returnKeyType="done"
                    />
                </View>

                {/* Start / End Time Segmented Toggle */}
                <View style={styles.fieldGroup}>
                    <View style={styles.timeSummaryRow}>
                        <Pressable
                            onPress={() => {
                                Haptics.selectionAsync();
                                setActiveTab("start");
                            }}
                            style={[
                                styles.timeTab,
                                {
                                    backgroundColor:
                                        activeTab === "start"
                                            ? theme.colors.primarySoft
                                            : theme.colors.surfaceMuted,
                                    borderColor:
                                        activeTab === "start"
                                            ? theme.colors.primary
                                            : theme.colors.border,
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel={`Edit start time, currently ${startTime}`}
                        >
                            <Text
                                style={[
                                    styles.timeTabLabel,
                                    {
                                        color:
                                            activeTab === "start"
                                                ? theme.colors.primaryText
                                                : theme.colors.textSecondary,
                                        fontFamily: theme.fonts.medium,
                                    },
                                ]}
                            >
                                Starts
                            </Text>
                            <Text
                                style={[
                                    styles.timeTabValue,
                                    {
                                        color:
                                            activeTab === "start"
                                                ? theme.colors.primaryText
                                                : theme.colors.text,
                                        fontFamily: theme.fonts.bold,
                                    },
                                ]}
                            >
                                {startTime}
                            </Text>
                        </Pressable>

                        <Ionicons
                            name="arrow-forward"
                            size={16}
                            color={theme.colors.textSecondary}
                        />

                        <Pressable
                            onPress={() => {
                                Haptics.selectionAsync();
                                setActiveTab("end");
                            }}
                            style={[
                                styles.timeTab,
                                {
                                    backgroundColor:
                                        activeTab === "end"
                                            ? theme.colors.primarySoft
                                            : theme.colors.surfaceMuted,
                                    borderColor:
                                        activeTab === "end"
                                            ? theme.colors.primary
                                            : theme.colors.border,
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel={`Edit end time, currently ${endTime}`}
                        >
                            <Text
                                style={[
                                    styles.timeTabLabel,
                                    {
                                        color:
                                            activeTab === "end"
                                                ? theme.colors.primaryText
                                                : theme.colors.textSecondary,
                                        fontFamily: theme.fonts.medium,
                                    },
                                ]}
                            >
                                Ends
                            </Text>
                            <Text
                                style={[
                                    styles.timeTabValue,
                                    {
                                        color:
                                            activeTab === "end"
                                                ? theme.colors.primaryText
                                                : theme.colors.text,
                                        fontFamily: theme.fonts.bold,
                                    },
                                ]}
                            >
                                {endTime}
                            </Text>
                        </Pressable>
                    </View>

                    {/* Compact Single Time Picker */}
                    <View style={styles.pickerWrap}>
                        <InteractiveTimeCard
                            time={activeTab === "start" ? startTime : endTime}
                            onChange={
                                activeTab === "start" ? handleStartTimeChange : setEndTime
                            }
                            isSleepStep={false}
                            isEmbedded={true}
                        />
                    </View>

                    {/* Quick Duration Helpers */}
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.durationRow}
                    >
                        {QUICK_DURATION_PRESETS.map((preset) => {
                            const selected = duration === preset.minutes;
                            return (
                                <Pressable
                                    key={preset.label}
                                    onPress={() => handleQuickDuration(preset.minutes)}
                                    style={[
                                        styles.durationChip,
                                        {
                                            backgroundColor: selected
                                                ? theme.colors.primarySoft
                                                : theme.colors.surfaceMuted,
                                            borderColor: selected
                                                ? theme.colors.primary
                                                : theme.colors.border,
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.durationChipText,
                                            {
                                                color: selected
                                                    ? theme.colors.primaryText
                                                    : theme.colors.textSecondary,
                                                fontFamily: selected
                                                    ? theme.fonts.bold
                                                    : theme.fonts.medium,
                                            },
                                        ]}
                                    >
                                        {preset.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </View>

                {/* Optional Notes */}
                <View style={styles.fieldGroup}>
                    <Text
                        style={[
                            styles.fieldLabel,
                            { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
                        ]}
                    >
                        Notes (Optional)
                    </Text>
                    <TextInput
                        style={[
                            styles.textInput,
                            {
                                color: theme.colors.text,
                                backgroundColor: theme.colors.surfaceMuted,
                                borderColor: theme.colors.border,
                                fontFamily: theme.fonts.regular,
                            },
                        ]}
                        placeholder="Add context or focus details..."
                        placeholderTextColor={theme.colors.textSecondary}
                        value={notes}
                        onChangeText={setNotes}
                        returnKeyType="done"
                    />
                </View>

                {/* Actions */}
                <View style={styles.actionsRow}>
                    {isEditing && onDelete && (
                        <Pressable
                            onPress={handleDelete}
                            style={[
                                styles.deleteBtn,
                                {
                                    backgroundColor: theme.colors.dangerSoft,
                                    borderColor: theme.colors.danger,
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel="Remove activity"
                        >
                            <Ionicons
                                name="trash-outline"
                                size={18}
                                color={theme.colors.dangerText}
                            />
                        </Pressable>
                    )}

                    <Pressable
                        onPress={handleSave}
                        style={[
                            styles.saveBtn,
                            { backgroundColor: theme.colors.primary },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={isEditing ? "Save changes" : "Add to my day"}
                    >
                        <Text
                            style={[
                                styles.saveBtnText,
                                { color: theme.colors.onPrimary, fontFamily: theme.fonts.bold },
                            ]}
                        >
                            {isEditing ? "Save Changes" : "Add to My Day"}
                        </Text>
                    </Pressable>
                </View>
            </ScrollView>
        </ModalSheet>
    );
}

const styles = StyleSheet.create({
    content: {
        gap: 14,
        paddingBottom: 6,
    },
    fieldGroup: {
        gap: 6,
    },
    fieldLabel: {
        fontSize: 11,
        textTransform: "uppercase",
        letterSpacing: 0.6,
    },
    textInput: {
        height: 44,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        paddingHorizontal: 12,
        fontSize: 15,
    },
    timeSummaryRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    timeTab: {
        flex: 1,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
    },
    timeTabLabel: {
        fontSize: 11,
    },
    timeTabValue: {
        fontSize: 15,
        marginTop: 1,
    },
    pickerWrap: {
        alignItems: "center",
        paddingVertical: 4,
    },
    durationRow: {
        gap: 8,
        paddingVertical: 2,
    },
    durationChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: themeTokens.borderRadius.full,
        borderWidth: 1,
    },
    durationChipText: {
        fontSize: 12,
    },
    actionsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginTop: 4,
    },
    deleteBtn: {
        width: 48,
        height: 48,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    saveBtn: {
        flex: 1,
        height: 48,
        borderRadius: themeTokens.borderRadius.md,
        alignItems: "center",
        justifyContent: "center",
    },
    saveBtnText: {
        fontSize: 15,
    },
});
